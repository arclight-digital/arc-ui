/**
 * The public SSR entry renders every component, not just the barrel's.
 *
 * @arclux/arc-ui/ssr registers through ./register.js, the default barrel, which
 * leaves out arc-code-block, the domain groups and anything experimental.
 * Through 4.8.1 those were never defined on the server, so each rendered as an
 * empty tag: every code block on arcui.dev and getpulsar.dev reached no-JS
 * readers with no code in it. ssr-fuzz renders component classes directly and
 * could not see it; this goes through renderDeclarativeShadowDOM, as a
 * consumer does, in a process that has defined nothing else.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findExcludedTags } from '../scripts/lib/component-tags.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WC = path.join(root, 'packages/web-components');
const requireFromWC = createRequire(pathToFileURL(path.join(WC, 'package.json')));
const { renderDeclarativeShadowDOM } = await import(
  pathToFileURL(requireFromWC.resolve('@arclux/arc-ui/ssr')).href
);

const render = async (markup) =>
  (await renderDeclarativeShadowDOM(markup, { lift: false, inlineIcons: false })).html;

const stripStyles = (html) => html.replace(/<style>[\s\S]*?<\/style>/g, '');

test('every component outside the barrel gets a shadow root', async () => {
  const tags = findExcludedTags();
  assert.ok(tags.includes('arc-code-block'), 'the list is the real one');
  for (const tag of tags) {
    const html = await render(`<${tag}></${tag}>`);
    assert.ok(
      new RegExp(`<${tag}\\b[^>]*><template shadowroot`).test(html),
      `${tag} rendered no shadow root`,
    );
  }
});

test('a code block carries its code and header in the server HTML', async () => {
  const html = await render(
    '<arc-code-block language="bash" filename="enroll the key" code="sudo mokutil --import key.der"></arc-code-block>',
  );
  const shadow = html.slice(html.indexOf('<template'));
  assert.match(shadow, /sudo mokutil --import key\.der/);
  assert.match(shadow, /enroll the key/);
});

test('an arc- tag with no entry is left alone', async () => {
  const html = await render('<arc-not-a-component>x</arc-not-a-component>');
  assert.equal(html, '<arc-not-a-component>x</arc-not-a-component>');
});

test('a > inside an attribute value does not end the start tag', async () => {
  // arc-copy-button carries code in `value`; a slot mark once landed inside it.
  const html = await render(
    '<arc-breadcrumb label="a > b"><arc-breadcrumb-item href="/">Home</arc-breadcrumb-item><arc-breadcrumb-item>Here</arc-breadcrumb-item></arc-breadcrumb>',
  );
  assert.match(html, /<arc-breadcrumb\s+label="a &gt; b"><template shadowroot/);
  assert.match(html, /breadcrumb__link[^>]*>(<!--[^>]*-->)?Home/);
  assert.doesNotMatch(html, /data-arc-ssr-slots/);
});

test('children a reader hides are hidden in the server HTML', async () => {
  const html = await render(
    '<arc-tabs><arc-tab label="One">First</arc-tab><arc-tab label="Two">Second</arc-tab></arc-tabs>',
  );
  const tabs = html.match(/<arc-tab\b[^>]*>/g);
  assert.doesNotMatch(tabs[0], /hidden/);
  assert.match(tabs[1], /label="Two" hidden/);
});

test('markup inside an attribute value is not taken for an element', async () => {
  // arcui.dev's copy buttons carry snippets like this in `value`.
  const snippet = '<arc-breadcrumb><arc-breadcrumb-item>x</arc-breadcrumb-item></arc-breadcrumb>';
  const html = await render(`<arc-copy-button value='${snippet}'></arc-copy-button>`);
  assert.ok(
    html.includes(snippet.replace(/</g, '&lt;').replace(/>/g, '&gt;')) || html.includes(snippet),
    'value intact',
  );
  assert.doesNotMatch(html, /data-arc-ssr-slots/);
});

test("a reader's state and its children's styles are in the server HTML", async () => {
  const html = await render(
    '<arc-avatar-group max="2"><arc-avatar name="A B"></arc-avatar><arc-avatar name="C D"></arc-avatar><arc-avatar name="E F"></arc-avatar></arc-avatar-group>',
  );
  assert.match(html, /group__overflow[^>]*>\+(<!--[^>]*-->)?1/, 'the +N count');
  assert.match(
    html,
    /<arc-avatar\s+name="E F" style="display: none/,
    'the avatar past max, hidden',
  );
});

test('host styles set from props are in the server HTML, beside the page’s own', async () => {
  const html = await render(
    '<arc-icon size="12"></arc-icon><arc-center max-width="40ch" style="color: red"></arc-center><arc-sticky offset="64px"></arc-sticky>',
  );
  assert.match(html, /<arc-icon\s+size="12" style="width: 12px; height: 12px"/);
  assert.match(html, /<arc-center\s+max-width="40ch" style="color: red; --_max-width: 40ch"/);
  assert.match(html, /<arc-sticky\s+offset="64px" style="--_offset: 64px"/);
});

test('arc-sortable-list keeps all items and slots in SSR output', async () => {
  const html = await render(
    '<arc-sortable-list><div>Alpha</div><div>Beta</div></arc-sortable-list>',
  );
  assert.match(html, /slot="item-0"/);
  assert.match(html, /slot="item-1"/);
  assert.match(html, /name="item-0"/);
  assert.match(html, /name="item-1"/);
  assert.equal((html.match(/class="sortable__item/g) || []).length, 2);
});

test('DeclaredPropsMixin negative flags, enums, clamping, and blockedBy run on SSR', async () => {
  const carousel = stripStyles(
    await render('<arc-carousel no-dots><div>A</div><div>B</div></arc-carousel>'),
  );
  assert.doesNotMatch(carousel, /carousel__dots/);

  const dl = stripStyles(
    await render(
      '<arc-description-list no-dividers><arc-description-item term="A">1</arc-description-item><arc-description-item term="B">2</arc-description-item></arc-description-list>',
    ),
  );
  assert.doesNotMatch(dl, /border-bottom/);

  const tabs = stripStyles(
    await render(
      '<arc-tabs selected="99" orientation="diagonal"><arc-tab label="One">1</arc-tab><arc-tab label="Two">2</arc-tab></arc-tabs>',
    ),
  );
  assert.match(tabs, /aria-orientation="horizontal"/);
  const tabTags = tabs.match(/<arc-tab\b[^>]*>/g);
  assert.match(tabTags[0], /\bhidden\b/);
  assert.doesNotMatch(tabTags[1], /\bhidden\b/);

  const select = stripStyles(
    await render('<arc-select open disabled><arc-option value="a">A</arc-option></arc-select>'),
  );
  assert.doesNotMatch(select, /<arc-select\b[^>]*\bopen\b/);
  assert.match(select, /aria-expanded="false"/);
});

test('arc-page-header and arc-command-palette slotReaders run cleanly in Node SSR', async () => {
  const header = stripStyles(
    await render(
      '<arc-page-header heading="Title"><span slot="above">Crumb</span><p>Body</p></arc-page-header>',
    ),
  );
  assert.doesNotMatch(header, /page-header__above--empty/);
  assert.doesNotMatch(header, /page-header__content--empty/);
  assert.match(header, /page-header__below--empty/);

  const palette = stripStyles(
    (
      await renderDeclarativeShadowDOM(
        '<arc-command-palette><arc-command-item>Open File</arc-command-item></arc-command-palette>',
        { lift: false, inlineIcons: false, closedOverlays: [] },
      )
    ).html,
  );
  assert.match(palette, /palette__item-label[\s\S]*Open File/);
});

test('closeOverlays preserves open overlays and ignores comments, scripts, and prefix-colliding tags', async () => {
  const openDialog = await render('<arc-dialog open heading="Hi">Body</arc-dialog>');
  assert.doesNotMatch(openDialog, /data-arc-closed/);
  assert.match(openDialog, /<template shadowroot/);

  const mixed = await render(
    '<!-- <arc-dialog> --><arc-dialog><arc-dialog-body>x</arc-dialog-body></arc-dialog><arc-button>Visible</arc-button><arc-dialog>Second</arc-dialog>',
  );
  assert.match(mixed, /<arc-button\b[^>]*><template shadowroot/);
  assert.doesNotMatch(mixed, /<arc-button\b[^>]*data-arc-closed/);
});

test('hoistTextContent handles < in plain markdown and ignores script/attribute strings', async () => {
  const md = stripStyles(await render('<arc-markdown>a < b</arc-markdown>'));
  assert.match(md, /content="a &lt; b"/);
  assert.match(md, /<p>a &lt; b<\/p>/);

  const scripted = await render(
    '<script>const s = "<arc-markdown>hi</arc-markdown>";</script><arc-button>Ok</arc-button>',
  );
  assert.ok(scripted.includes('const s = "<arc-markdown>hi</arc-markdown>";'));
});

test('AST passes handle uppercase HTML, leading comments, doctype safety, trailing slashes, and $-patterns', async () => {
  const { iconRegistry } = await import(
    pathToFileURL(path.join(WC, 'src/content/icon-registry.js')).href
  );
  iconRegistry.set({ 'dollar-test': '<svg viewBox="0 0 24 24"><path d="M0 0"/><!-- $& $$ $\' --></svg>' });

  const upper = await renderDeclarativeShadowDOM(
    '<!-- <html> --><!DOCTYPE HTML><HTML><HEAD></HEAD><BODY><ARC-ICON name=dollar-test data-name="wrong"></ARC-ICON></BODY></HTML>',
    { lift: true, stylesheetPath: '/_arc/', inlineIcons: true },
  );
  assert.match(upper.html, /^<!-- <html> --><!DOCTYPE HTML><HTML data-arc-ssr>/);
  assert.doesNotMatch(upper.html, /\/_arc\/\//);
  assert.match(upper.html, /id="arc-icon-payload"/);
  // Ensure $& did not duplicate </body> inside the JSON payload
  assert.equal((upper.html.match(/<\/BODY>/gi) || []).length, 1);

  const noHead = await renderDeclarativeShadowDOM(
    '<!doctype html><html><arc-prose><p>Hi</p></arc-prose></html>',
    { lift: false, inlineIcons: false },
  );
  assert.match(noHead.html, /^<!doctype html>/i);
});

test('defineUsed refuses utility subpaths like hydrate/dev', async () => {
  const html = await render('<arc-hydrate></arc-hydrate><arc-dev></arc-dev>');
  assert.equal(globalThis.litElementHydrateSupport, undefined);
  assert.equal(html, '<arc-hydrate></arc-hydrate><arc-dev></arc-dev>');
});

test('trimLists works with >200-char attributes and inlineStyle preserves data URIs', async () => {
  const longHref = '/' + 'a'.repeat(240);
  const links = Array.from({ length: 27 }, (_, i) => `<arc-sidebar-link href="${longHref}-${i}">L${i}</arc-sidebar-link>`).join('');
  const trimmed = await renderDeclarativeShadowDOM(links, { lift: false, inlineIcons: false });
  assert.equal(trimmed.deferred, 2);

  const avatars = await render(
    `<arc-avatar-group max="2"><arc-avatar name="A B" style="background-image: url('data:image/png;base64,AAAA'); color: red"></arc-avatar><arc-avatar name="C D"></arc-avatar></arc-avatar-group>`,
  );
  assert.match(avatars, /data:image\/png;base64,AAAA/);
});

test('concurrent renders isolate SLOT_SNAPSHOTS and strip spoofed slot attrs', async () => {
  const [a, b] = await Promise.all([
    render(
      '<arc-tabs data-arc-ssr-slots="0"><arc-tab label="Alpha">A1</arc-tab><arc-tab label="Beta">A2</arc-tab></arc-tabs>',
    ),
    render(
      '<arc-tabs><arc-tab label="Gamma">B1</arc-tab><arc-tab label="Delta">B2</arc-tab></arc-tabs>',
    ),
  ]);
  assert.match(a, /Alpha/);
  assert.doesNotMatch(a, /Gamma/);
  assert.match(b, /Gamma/);
  assert.doesNotMatch(b, /Alpha/);
  assert.doesNotMatch(a, /data-arc-ssr-slots/);
  assert.doesNotMatch(b, /data-arc-ssr-slots/);
});

test('declarative <arc-icon-library> scopes icons per request without mutating global library', async () => {
  const { iconRegistry } = await import(
    pathToFileURL(path.join(WC, 'src/content/icon-registry.js')).href
  );
  iconRegistry.register('ssr-lib-a', { icons: { sample: '<svg viewBox="0 0 1 1"><circle r="1"/></svg>' } });
  iconRegistry.register('ssr-lib-b', { icons: { sample: '<svg viewBox="0 0 1 1"><rect width="1" height="1"/></svg>' } });
  iconRegistry.use('ssr-lib-a');

  const resB = await renderDeclarativeShadowDOM(
    '<arc-icon-library name="ssr-lib-b"></arc-icon-library><arc-icon name="sample"></arc-icon>',
    { lift: false, inlineIcons: true },
  );
  assert.match(resB.html, /<rect width="1" height="1"/);
  assert.match(resB.html, /"library":"ssr-lib-b"/);
  assert.equal(iconRegistry.activeLibraryName(), 'ssr-lib-a');
});

test('v5.0.3 SSR fixes: rootDefaults before stylesheets, negative flag reflection, SVG self-closing, comments in markdown, and custom-element sections', async () => {
  const fullDoc = await renderDeclarativeShadowDOM(
    '<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/app.css"></head><body><arc-button>Go</arc-button></body></html>',
    { lift: false, inlineIcons: false },
  );
  const charsetIdx = fullDoc.html.indexOf('<meta charset="utf-8">');
  const defaultsIdx = fullDoc.html.indexOf('<style data-arc-defaults>');
  const appCssIdx = fullDoc.html.indexOf('<link rel="stylesheet" href="/app.css">');
  assert.ok(charsetIdx !== -1 && defaultsIdx > charsetIdx, 'rootDefaults stays after <meta charset>');
  assert.ok(defaultsIdx < appCssIdx, 'rootDefaults precedes first stylesheet for layer order');
  assert.match(fullDoc.html, /--bg-deep:/, 'rootDefaults includes base dark palette');

  const negFlag = await render('<arc-dialog open="false" dismissible="false"></arc-dialog>');
  assert.match(negFlag, /\bno-dismissible\b/, 'negative flag reflects onto SSR host');
  assert.doesNotMatch(negFlag, /\bopen="false"/, 'falsey positive flag stripped in SSR');

  const mdWithComment = stripStyles(await render('<arc-markdown><!-- note -->Hello **world**</arc-markdown>'));
  assert.match(mdWithComment, /<strong>world<\/strong>/, 'comment inside arc-markdown still hoists markdown');

  const unquotedSlash = await render(
    '<!doctype html><html data-url=https://example.com/><body><arc-button>Go</arc-button></body></html>',
  );
  assert.match(unquotedSlash, /<html data-url=https:\/\/example\.com\/ data-arc-ssr>/, 'unquoted trailing slash not mangled');

  const svgSelfClose = await render(
    '<arc-button><svg viewBox="0 0 16 16"><path d="M0 0"/><circle r="1"/></svg>Go</arc-button>',
  );
  assert.match(svgSelfClose, /<path d="M0 0"\s*\/>/, 'SVG void elements keep self-closing syntax');

  const customSection = await render(
    '<arc-settings-layout sections><arc-settings-nav-item slot="nav" href="#sec-a">A</arc-settings-nav-item><arc-settings-nav-item slot="nav" href="#sec-b">B</arc-settings-nav-item><arc-section id="sec-a" class="panel" label="A">Body</arc-section><arc-section id="sec-b" class="panel" label="B">Body 2</arc-section></arc-settings-layout>',
  );
  assert.match(customSection, /id="sec-a"/);
  assert.match(customSection, /<arc-section[^>]*id="sec-b"[^>]*hidden/);
});
