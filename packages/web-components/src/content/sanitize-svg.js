/**
 * SVG sanitizing for arc-icon, over the shared DOM-less scanner.
 *
 * This replaced a `new DOMParser().parseFromString(...)` implementation, which
 * worked but confined arc-icon to the browser: DOMParser does not exist in
 * Node, so any page that server-rendered an `<arc-icon name="…">` threw. That
 * was invisible for a long time because check-ssr renders bare tags, and a bare
 * `<arc-icon>` never reaches this code; only a named one does.
 *
 * The scanner itself lives in ../shared/sanitize-markup.js, which explains why
 * there is exactly one implementation rather than a browser and a server one.
 */
import { decodeHtmlEntities, sanitizeMarkup, normalizeUrl } from '../shared/sanitize-markup.js';

/**
 * Strict static SVG element allowlist. Covers all shipped Phosphor, Lucide,
 * and built-in glyphs plus custom vector icons (shapes, groups, gradients,
 * clips, masks, patterns, symbols, and local `<use>`).
 *
 * Excludes HTML integration points (`desc`, `title`, `foreignObject`), active
 * elements (`script`, `style`, `a`, `image`, `feImage`), and SMIL animation
 * tags (`animate*`, `set`, `mpath`).
 */
const ALLOWED_ELEMENTS = new Set([
  'svg',
  'g',
  'defs',
  'symbol',
  'use',
  'path',
  'circle',
  'ellipse',
  'rect',
  'line',
  'polyline',
  'polygon',
  'lineargradient',
  'radialgradient',
  'stop',
  'clippath',
  'mask',
  'pattern',
]);

/**
 * Elements dropped along with their entire subtree (including RAWTEXT/RCDATA
 * and SMIL elements so their bodies cannot leak text or mXSS payloads).
 */
const BANNED_ELEMENTS = new Set([
  'script',
  'style',
  'foreignobject',
  'iframe',
  'embed',
  'object',
  'handler',
  'annotation-xml',
  'title',
  'desc',
  'textarea',
  'xmp',
  'noembed',
  'noframes',
  'noscript',
  'animate',
  'animatemotion',
  'animatetransform',
  'set',
  'mpath',
  'image',
  'feimage',
]);

/** Safe SVG geometry, presentation, gradient, and accessibility attributes. */
const ALLOWED_ATTRIBUTES = new Set([
  'id',
  'class',
  'hidden',
  'role',
  'xmlns',
  'xmlns:xlink',
  'viewbox',
  'preserveaspectratio',
  'width',
  'height',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'd',
  'points',
  'pathlength',
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-opacity',
  'opacity',
  'color',
  'transform',
  'transform-origin',
  'vector-effect',
  'paint-order',
  'shape-rendering',
  'clip-path',
  'clip-rule',
  'clippathunits',
  'mask',
  'maskunits',
  'maskcontentunits',
  'patternunits',
  'patterncontentunits',
  'patterntransform',
  'gradientunits',
  'gradienttransform',
  'spreadmethod',
  'offset',
  'stop-color',
  'stop-opacity',
  'fx',
  'fy',
  'fr',
  'href',
  'xlink:href',
  'focusable',
]);

function isAllowedSvgAttr(_tagName, lowerAttr) {
  if (ALLOWED_ATTRIBUTES.has(lowerAttr)) return true;
  if (lowerAttr.startsWith('data-') || lowerAttr.startsWith('aria-')) return true;
  return false;
}

/** Attributes carrying a URL, where a remote or `javascript:` value is unsafe. */
const URL_ATTRIBUTES = new Set(['href', 'xlink:href', 'src', 'from', 'to', 'values']);

/**
 * Only local fragment references (`#id`) are safe on SVG `<use>` references.
 * Rejects remote URLs, protocol-relative `//` URLs, schemes (`javascript:`,
 * `data:`), and semicolon-delimited lists.
 */
function isSafeUrl(value) {
  const normalized = normalizeUrl(value);
  return /^#[a-z0-9_:-]+$/i.test(normalized);
}

/** Attributes that accept `url(...)` paint/clip/mask server references. */
const PAINT_REF_ATTRIBUTES = new Set(['fill', 'stroke', 'clip-path', 'mask']);

/**
 * Validate SVG paint/clip/mask attributes so `url(...)` may only reference
 * local `#id` fragments (never remote network fetches or CSS escapes).
 */
function isSafeSvgAttrValue(_tagName, lowerAttr, value) {
  if (!PAINT_REF_ATTRIBUTES.has(lowerAttr)) return true;
  const decoded = decodeHtmlEntities(value);
  if (/\\/.test(decoded)) return false;
  if (!/url\s*\(/i.test(decoded)) return true;
  const matches = [...decoded.matchAll(/url\s*\(([^)]*)\)/gi)];
  if (matches.length === 0) return false;
  return matches.every((m) => {
    const inner = m[1].trim().replace(/^['"]|['"]$/g, '');
    return /^#[a-z0-9_:-]+$/i.test(inner);
  });
}

const MAX_CACHE = 1024;
const _cache = new Map();

/**
 * Sanitize an SVG source string, returning markup safe to pass to `unsafeHTML`,
 * or `null` if it contains no `<svg>` root.
 *
 * Everything outside the outermost `<svg>…</svg>` is discarded, which drops the
 * XML declaration and doctype that some icon sets ship with.
 */
export function sanitizeSvg(source) {
  if (typeof source !== 'string') return null;
  const cached = _cache.get(source);
  if (cached !== undefined) return cached;

  const result = sanitizeMarkup(source, {
    banned: BANNED_ELEMENTS,
    allowedElements: ALLOWED_ELEMENTS,
    allowedAttributes: isAllowedSvgAttr,
    validateAttribute: isSafeSvgAttrValue,
    urlAttributes: URL_ATTRIBUTES,
    isSafeUrl,
    rootTag: 'svg',
  });
  if (_cache.size >= MAX_CACHE) {
    const oldest = _cache.keys().next().value;
    if (oldest !== undefined) _cache.delete(oldest);
  }
  _cache.set(source, result);
  return result;
}
