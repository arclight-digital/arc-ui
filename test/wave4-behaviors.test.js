/**
 * Node-side regression tests for Wave 4 component logic, SSR outputs, and
 * hardened build/release scripts.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WC = path.join(root, 'packages/web-components');
const requireFromWC = createRequire(pathToFileURL(path.join(WC, 'package.json')));
const { renderDeclarativeShadowDOM } = await import(
  pathToFileURL(requireFromWC.resolve('@arclux/arc-ui/ssr')).href
);

const render = async (markup) =>
  (await renderDeclarativeShadowDOM(markup, { lift: false, inlineIcons: false })).html;
const stripStyles = (html) => html.replace(/<style>[\s\S]*?<\/style>/g, '');

test('arc-qr-code encodes UTF-8 non-ASCII strings distinctly and keeps part="base" unique under contrast', async () => {
  const a = await render('<arc-qr-code value="café 🚀" contrast></arc-qr-code>');
  const b = await render('<arc-qr-code value="café 🎉" contrast></arc-qr-code>');
  const dA = a.match(/class="qr-modules"[^>]*d="([^"]+)"/)?.[1];
  const dB = b.match(/class="qr-modules"[^>]*d="([^"]+)"/)?.[1];
  assert.ok(dA && dB, 'both UTF-8 QR codes rendered paths');
  assert.notEqual(dA, dB, 'distinct emoji encode distinct QR matrices');
  const baseMatches = a.match(/\bpart="[^"]*\bbase\b[^"]*"/g) || [];
  assert.equal(baseMatches.length, 1, 'contrast mode emits exactly one part="base"');
});

test('arc-number-format and arc-time-ago survive invalid locales and currencies in SSR', async () => {
  const nf1 = await render('<arc-number-format value="1234.5" locale=""></arc-number-format>');
  assert.ok(nf1.includes('1,234.5') || nf1.includes('1234.5'));
  const nf2 = await render(
    '<arc-number-format value="42" type="currency" currency="INVALID" locale="en_US"></arc-number-format>',
  );
  assert.match(nf2, /42/);

  const ta = await render('<arc-time-ago datetime="2026-01-01T00:00:00Z" locale="en_US"></arc-time-ago>');
  assert.match(ta, /<time\b/);
});

test('arc-keyboard-map parses mod++ and standalone + and ignores Object.prototype keys', async () => {
  const plus = await render('<arc-keyboard-map platform="mac" highlight="mod++"></arc-keyboard-map>');
  assert.match(plus, /key--hit[\s\S]*?data-key="meta"/);
  assert.match(plus, /key--hit[\s\S]*?data-key="equal"/);

  const proto = await render(
    '<arc-keyboard-map platform="mac" highlight="constructor __proto__ toString"></arc-keyboard-map>',
  );
  assert.doesNotMatch(stripStyles(proto), /key--hit/);
});

test('arc-markdown protects inline code and blocks attribute breakout', async () => {
  const html = await render(
    '<arc-markdown content="Code `a * b * c` and [x](https://ok.com&quot;style=&quot;position:fixed)"></arc-markdown>',
  );
  const body = stripStyles(html);
  assert.match(body, /<code>a \* b \* c<\/code>/);
  assert.match(body, /<a href="https:\/\/ok\.com&quot;style=&quot;position:fixed"/);
  assert.doesNotMatch(body, /<a\b[^>]*href="[^"]*"[^>]*\sstyle=/);
});

test('arc-cta-banner preserves eyebrow/headline semantic wrappers for slotted content', async () => {
  const html = await render(
    '<arc-cta-banner><span slot="eyebrow">Launch</span><span slot="headline">Ship faster</span></arc-cta-banner>',
  );
  assert.match(html, /<h2 class="cta__headline" part="headline"[^>]*>/);
  assert.doesNotMatch(html, /<h2 class="cta__headline" part="headline"[^>]*\bhidden\b/);
  assert.match(html, /<span class="cta__eyebrow" part="eyebrow"[^>]*>/);
  assert.doesNotMatch(html, /<span class="cta__eyebrow" part="eyebrow"[^>]*\bhidden\b/);
});

test('arc-code-block handles reversed highlight ranges without DoS and counts trailing newline accurately', async () => {
  const start = performance.now();
  const html = await render(
    '<arc-code-block variant="window" highlight="1000000-1" code="echo hi&#10;"></arc-code-block>',
  );
  const elapsed = performance.now() - start;
  assert.ok(elapsed < 500, `reversed range finished quickly (${Math.round(elapsed)}ms)`);
  assert.match(html, /1<!--[^>]*--> <!--[^>]*-->line\b|1 line\b/);
});

test('arc-typewriter renders full text in SSR with sr-only span', async () => {
  const html = await render('<arc-typewriter text="Hello 🌍"></arc-typewriter>');
  assert.match(html, /typewriter__sr[^>]*>(?:<!--[^>]*-->)?Hello 🌍/);
  assert.match(html, /aria-hidden="true"[^>]*>(?:<!--[^>]*-->)?Hello 🌍/);
});

test('arc-skeleton defaults to non-announcing and keeps part="base" when count > 1', async () => {
  const html = await render('<arc-skeleton count="3"></arc-skeleton>');
  assert.match(html, /class="skeleton-group" part="base"/);
  assert.doesNotMatch(html, /role="status"/);
  const announced = await render('<arc-skeleton count="2" announce></arc-skeleton>');
  assert.match(announced, /role="status"/);
});

test('bump-versions rejects invalid semver input before modifying files', () => {
  assert.throws(
    () =>
      execFileSync(process.execPath, [path.join(root, 'scripts/bump-versions.js'), '1.0.0; echo pwned'], {
        cwd: root,
        stdio: 'pipe',
        encoding: 'utf-8',
      }),
    (err) => err.status === 1 && /Invalid semver/.test(`${err.stderr}`),
  );
});

test('sanitizeUrl, sanitizeCssValue, sanitizeSvg, and sanitizeMarkup block adversarial bypasses', async () => {
  const { sanitizeUrl, sanitizeCssValue, sanitizeSrcset, sanitizeMarkup } = await import(
    pathToFileURL(path.join(WC, 'src/shared/sanitize-markup.js')).href
  );
  const { sanitizeSvg } = await import(
    pathToFileURL(path.join(WC, 'src/content/sanitize-svg.js')).href
  );

  // Leading-zero and uppercase-X HTML5 numeric entities
  assert.equal(sanitizeUrl('&#0000000106;avascript:alert(1)'), '');
  assert.equal(sanitizeUrl('&#x000006a;avascript:alert(1)'), '');
  assert.equal(sanitizeUrl('&#X6a;avascript:alert(1)'), '');
  assert.equal(sanitizeUrl('javascript&#X3A;alert(1)'), '');

  // Backslash / mixed-slash protocol-relative bypasses
  assert.equal(sanitizeUrl('/\\evil.example/x', { allowProtocolRelative: false }), '');
  assert.equal(sanitizeUrl('\\\\evil.example/x', { allowProtocolRelative: false }), '');

  // srcset candidate filtering (including internal commas in data: URIs & CDN transforms)
  assert.equal(
    sanitizeSrcset('https://ok.example/a.png 1x, javascript:alert(1) 2x, /img/b.png 3x'),
    'https://ok.example/a.png 1x, /img/b.png 3x',
  );
  const pxDataUri = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
  assert.equal(
    sanitizeSrcset(`${pxDataUri} 1x`, { allowDataImage: true, allowBlob: true }),
    `${pxDataUri} 1x`,
  );
  assert.equal(
    sanitizeSrcset(
      `${pxDataUri} 1x, https://cdn.example/w_800,f_auto/photo.jpg 800w, data:image/svg+xml;base64,PHN2Zz4= 2x`,
      { allowDataImage: true },
    ),
    `${pxDataUri} 1x, https://cdn.example/w_800,f_auto/photo.jpg 800w`,
  );
  assert.equal(
    sanitizeSrcset(`${pxDataUri}, https://ok.example/2x.png 2x`, { allowDataImage: true }),
    `${pxDataUri}, https://ok.example/2x.png 2x`,
  );
  assert.equal(
    sanitizeSrcset('https://ok.example/a.png (foo,bar) 1x, https://ok.example/b.png 2x'),
    'https://ok.example/b.png 2x',
  );
  assert.equal(sanitizeSrcset('https://ok.example/a.png 0x'), '');

  // CSS backslash escapes & image-set()
  assert.equal(sanitizeCssValue('\\75rl("https://evil.example/leak")'), '');
  assert.equal(sanitizeCssValue('image-set("https://evil.example/a.png" 1x)'), '');
  assert.equal(sanitizeCssValue('-webkit-image-set("https://evil.example/a.png" 1x)'), '');
  assert.equal(sanitizeCssValue('16px'), '16px');

  // SVG paint/clip/mask external url() blocked, local #id allowed, mismatched close tag contained
  const svgOut = sanitizeSvg(
    '<svg><rect fill="url(https://evil.example/a)" stroke="url(#ok)" clip-path="url(https://evil.example/c)" mask="url(#m1)"/><foreignObject></script><rect width="10"/></foreignObject></svg>',
  );
  assert.ok(svgOut, 'svg sanitized');
  assert.doesNotMatch(svgOut, /evil\.example/);
  assert.match(svgOut, /stroke="url\(#ok\)"/);
  assert.match(svgOut, /mask="url\(#m1\)"/);
  assert.doesNotMatch(svgOut, /width="10"/);

  // Void banned tags do not swallow subsequent content
  const htmlOut = sanitizeMarkup('<meta charset="utf-8"><p>Hello</p>', {
    banned: new Set(['meta', 'script']),
    urlAttributes: new Set(['href', 'src']),
    isSafeUrl: (v) => Boolean(sanitizeUrl(v)),
  });
  assert.equal(htmlOut, '<p>Hello</p>');
});

test('arc-markdown handles thousands of consecutive headings without stack overflow', async () => {
  const md = '# a\n'.repeat(5000);
  const html = await render(`<arc-markdown content="${md}"></arc-markdown>`);
  assert.match(stripStyles(html), /<h1>a<\/h1>/);
});

test('arc-settings-layout[sections] SSR marks non-active sections hidden via ServerElement.toggleAttribute', async () => {
  const html = await render(
    '<arc-settings-layout sections><arc-settings-nav-item slot="nav" href="#a">A</arc-settings-nav-item><arc-settings-nav-item slot="nav" href="#b">B</arc-settings-nav-item><section id="a">Sec A</section><section id="b">Sec B</section></arc-settings-layout>',
  );
  assert.match(html, /<section id="b"[^>]*hidden[^>]*data-arc-section-hidden|<section id="b"[^>]*data-arc-section-hidden[^>]*hidden/);
  assert.doesNotMatch(html, /<section id="a"[^>]*data-arc-section-hidden/);
});

test('MenuKeyboardController handles keys inside an enclosing open <dialog> while yielding to sibling modals', async () => {
  const { MenuKeyboardController } = await import(
    pathToFileURL(path.join(WC, 'src/shared/menu-keyboard.js')).href
  );
  const enclosingDialog = { localName: 'dialog', open: true, parentNode: null };
  const host = {
    parentNode: enclosingDialog,
    addController() {},
    requestUpdate() {},
  };
  let closed = 0;
  const ctrl = new MenuKeyboardController(host, {
    getItemCount: () => 2,
    onSelect: () => {},
    onClose: () => {
      closed++;
    },
  });

  // Escape inside an enclosing open <dialog> closes the menu (not suppressed)
  let prevented = false;
  ctrl._onKeyDown({
    key: 'Escape',
    defaultPrevented: false,
    isComposing: false,
    composedPath: () => [host, enclosingDialog],
    preventDefault: () => {
      prevented = true;
    },
  });
  assert.equal(closed, 1);
  assert.equal(prevented, true);

  // Escape targeting a sibling foreground <dialog> yields to that dialog
  const siblingDialog = { localName: 'dialog', open: true, parentNode: null };
  ctrl._onKeyDown({
    key: 'Escape',
    defaultPrevented: false,
    isComposing: false,
    composedPath: () => [siblingDialog],
    preventDefault: () => {},
  });
  assert.equal(closed, 1);
});

test('arc-pin-input renders valid inputs even for out-of-range length and arc-animated-number guards non-finite value', async () => {
  const pinHtml = stripStyles(await render('<arc-pin-input length="0"></arc-pin-input>'));
  const inputs = pinHtml.match(/<input\b/g) || [];
  assert.ok(inputs.length >= 1, `expected >= 1 pin input, got ${inputs.length}`);

  const { ArcAnimatedNumber } = await import(
    pathToFileURL(path.join(WC, 'src/data/animated-number.js')).href
  );
  const el = new ArcAnimatedNumber();
  el.value = 'bad';
  el.willUpdate(new Map([['value', 10]]));
  assert.equal(Number.isFinite(el._displayValue), true);
});

test('arc-gradient-text variant="custom" falls back to accent gradient when gradient is omitted or unsafe', async () => {
  const { ArcGradientText } = await import(
    pathToFileURL(path.join(WC, 'src/typography/gradient-text.js')).href
  );
  const cssText = ArcGradientText.styles.map((s) => s.cssText ?? '').join('\n');
  assert.doesNotMatch(
    cssText,
    /:not\(\[variant="custom"\]\)/,
    'variant="custom" must inherit the accent gradient fallback when no custom gradient is set',
  );

  const emptyCustom = stripStyles(
    await render('<arc-gradient-text variant="custom">Hi</arc-gradient-text>'),
  );
  assert.doesNotMatch(emptyCustom, /background-image/i);

  const unsafeCustom = stripStyles(
    await render(
      '<arc-gradient-text variant="custom" gradient="url(javascript:alert(1))">Hi</arc-gradient-text>',
    ),
  );
  const unsafeShadow = unsafeCustom.match(/<template[^>]*>([\s\S]*?)<\/template>/)?.[1] ?? '';
  assert.doesNotMatch(unsafeShadow, /javascript:/i);
  assert.doesNotMatch(unsafeShadow, /background-image/i);

  const validCustom = stripStyles(
    await render(
      '<arc-gradient-text variant="custom" gradient="linear-gradient(90deg, red, blue)">Hi</arc-gradient-text>',
    ),
  );
  assert.match(validCustom, /background-image:\s*linear-gradient\(90deg,\s*red,\s*blue\)/i);
});
