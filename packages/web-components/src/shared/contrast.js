/**
 * contrast.js: tell a consumer when the color they passed cannot be read.
 *
 * The theme mixes accents toward the page's text color by a solved amount
 * (--accent-text-mix, see shared/color.js), and that amount is only as large
 * as our own palette needs. The alternative (enough mixing to
 * rescue any color at all) would repaint every accent that was already fine
 * to save one that never was, so the library leaves a consumer's color as
 * given. That is the right call; silently shipping something unreadable would
 * not be.
 *
 * So it warns instead. Once, in the console, naming the element, the color and
 * the ratio, because a developer who passed `color="140, 140, 150"` cannot see
 * the problem in a screenshot and will not find it in an audit they do not run.
 *
 * Measured rather than modeled: the browser has already resolved the
 * color-mix, the alpha, the theme and whatever the consumer overrode, so
 * reading the computed values asks reality instead of recomputing a guess. It
 * is also why this works for any component that renders text on a surface, not
 * only the ones taking a color prop.
 */

const AA_NORMAL = 4.5;

/** Warnings already issued, keyed by the pairing rather than the element:
 *  a table of fifty tags in one color is one mistake, not fifty. */
const seen = new Set();

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const toGamma = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/** Parse `rgb()`, `rgba()`, `color(srgb ...)`, and `oklch(...)` computed strings. */
const parse = (value) => {
  if (!value) return null;
  const rgb = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+))?/.exec(value);
  if (rgb) {
    return [
      Number(rgb[1]),
      Number(rgb[2]),
      Number(rgb[3]),
      rgb[4] === undefined ? 1 : Number(rgb[4]),
    ];
  }
  // CSS Color 4 engines (Chrome 111+, Safari 16.2+, Firefox 113+) serialize
  // `color-mix(in srgb, ...)` as `color(srgb r g b [/ a])`.
  const srgb =
    /color\(\s*srgb\s+([\d.+-]+)\s+([\d.+-]+)\s+([\d.+-]+)(?:\s*\/\s*([\d.]+%?))?\s*\)/i.exec(
      value,
    );
  if (srgb) {
    const aRaw = srgb[4];
    const alpha =
      aRaw === undefined ? 1 : aRaw.endsWith('%') ? parseFloat(aRaw) / 100 : Number(aRaw);
    return [
      clamp01(Number(srgb[1])) * 255,
      clamp01(Number(srgb[2])) * 255,
      clamp01(Number(srgb[3])) * 255,
      clamp01(alpha),
    ];
  }
  const ok =
    /oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+([\d.+-]+(?:deg|rad|grad|turn)?|none)(?:\s*\/\s*([\d.]+%?))?\s*\)/i.exec(
      value,
    );
  if (ok) {
    const L = ok[1].endsWith('%') ? parseFloat(ok[1]) / 100 : Number(ok[1]);
    const C = Number(ok[2]);
    let H = 0;
    if (ok[3] !== 'none') {
      const num = parseFloat(ok[3]);
      if (ok[3].endsWith('rad')) H = (num * 180) / Math.PI;
      else if (ok[3].endsWith('grad')) H = num * 0.9;
      else if (ok[3].endsWith('turn')) H = num * 360;
      else H = num;
    }
    const hr = (H * Math.PI) / 180;
    const a = C * Math.cos(hr);
    const b = C * Math.sin(hr);
    const l_ = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m_ = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s_ = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const r =
      clamp01(toGamma(clamp01(+4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_))) * 255;
    const g =
      clamp01(toGamma(clamp01(-1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_))) * 255;
    const bl =
      clamp01(toGamma(clamp01(-0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_))) * 255;
    const aRaw = ok[4];
    const alpha =
      aRaw === undefined ? 1 : aRaw.endsWith('%') ? parseFloat(aRaw) / 100 : Number(aRaw);
    return [r, g, bl, clamp01(alpha)];
  }
  return null;
};

const luminance = ([r, g, b]) => {
  const [lr, lg, lb] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
};

const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/**
 * The color actually behind an element: its own background if opaque, else
 * composited over whatever is behind it, up through the shadow boundary. A
 * subtle tint is transparent by design, so stopping at the first background
 * would measure the tint's own alpha rather than the surface a reader sees.
 */
function effectiveBackground(el) {
  let node = el;
  const rootStyle =
    typeof document !== 'undefined' && document.documentElement
      ? getComputedStyle(document.documentElement)
      : null;
  const surfaceBase = parse(rootStyle?.getPropertyValue('--surface-base').trim());
  const isDark =
    rootStyle?.colorScheme?.includes('dark') && !rootStyle?.colorScheme?.includes('light');
  let result = surfaceBase ? surfaceBase.slice(0, 3) : isDark ? [8, 8, 12] : [255, 255, 255];
  const stack = [];

  while (node) {
    const bg = parse(getComputedStyle(node).backgroundColor);
    if (bg && bg[3] > 0) {
      stack.push(bg);
      if (bg[3] === 1) break;
    }
    node = node.parentElement ?? node.getRootNode()?.host ?? null;
  }

  for (const [r, g, b, a] of stack.reverse()) {
    result = [r, g, b].map((c, i) => c * a + result[i] * (1 - a));
  }
  return result;
}

/**
 * Warn once if `el`'s text does not reach AA against what is behind it.
 *
 * @param {Element} host - The component, named in the message.
 * @param {Element | null | undefined} el - The element whose text to measure.
 * @param {string} [note] - What the consumer set, e.g. the color they passed.
 */
export function warnLowContrast(host, el, note) {
  if (!el || typeof getComputedStyle !== 'function') return;

  const fg = parse(getComputedStyle(el).color);
  if (!fg) return;
  const bg = effectiveBackground(el);
  // Composite translucent foreground text over its effective background.
  const effectiveFg = fg[3] < 1 ? [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3])) : fg;
  const r = ratio(effectiveFg, bg);
  if (r >= AA_NORMAL) return;

  const key = `${host.localName}:${fg.join()}:${bg.map(Math.round).join()}`;
  if (seen.has(key)) return;
  seen.add(key);

  console.warn(
    `<${host.localName}>: text is ${r.toFixed(2)}:1 against its background, ` +
      `below the 4.5:1 needed to read at this size` +
      (note ? ` (${note})` : '') +
      `. The theme only mixes accents as far as its own palette needs, so a ` +
      `color passed in keeps the value you gave it. Pick a darker or lighter ` +
      `one for this background, or set --accent-text-mix higher for this subtree.`,
  );
}
