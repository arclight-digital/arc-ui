/**
 * A DOM-less markup sanitizer and URL/CSS value hardening utilities.
 *
 * Two components need to sanitize untrusted markup (arc-icon for SVG and
 * arc-markdown for the HTML its parser emits), and both used `DOMParser`, which
 * does not exist in Node. That confined each of them to the browser: a page
 * that server-rendered either one threw.
 *
 * There is a second reason not to keep a browser implementation and a server
 * one. Hydration reconnects to the server's DOM rather than re-rendering it, so
 * the two have to agree byte for byte; a split would drift the first time they
 * disagreed about whitespace or attribute order. One scanner, run everywhere,
 * is the only version of this that stays correct.
 *
 * Security model: strict ASCII tag/attribute grammar, RAWTEXT/RCDATA skipping
 * for banned elements, entity-decoded URL scheme validation, and allowlist
 * element/attribute filtering so parser differentials and mXSS cannot sneak
 * through to `unsafeHTML()`.
 */

/** Whitespace and C0/C1 control characters, which browsers ignore in a scheme. */
const IGNORABLE = /[\s\u0000-\u001F\u007F-\u009F]+/g;

/** HTML elements whose body is parsed as RAWTEXT or RCDATA (quotes do not shield close tags). */
const RAWTEXT_ELEMENTS = new Set([
  'script',
  'style',
  'textarea',
  'title',
  'xmp',
  'noembed',
  'noframes',
  'noscript',
  'iframe',
]);

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  colon: ':',
  tab: '\t',
  newline: '\n',
  nbsp: ' ',
};

/**
 * Decode numeric (decimal/hex) and key named HTML character references so
 * entity-encoded schemes like `&#106;avascript:` or `javascript&colon;` cannot
 * bypass URL scheme checks. Loops up to 3 times for nested encodings.
 *
 * @param {string} value
 * @returns {string}
 */
export function decodeHtmlEntities(value) {
  let out = String(value ?? '');
  for (let pass = 0; pass < 3; pass++) {
    const next = out.replace(
      /&(?:#[xX]0*([0-9a-fA-F]+)|#0*([0-9]+)|([a-zA-Z]+));?/g,
      (match, hex, dec, named) => {
        if (hex) {
          if (hex.length > 6) return '';
          const code = parseInt(hex, 16);
          return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
            ? String.fromCodePoint(code)
            : '';
        }
        if (dec) {
          if (dec.length > 7) return '';
          const code = parseInt(dec, 10);
          return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
            ? String.fromCodePoint(code)
            : '';
        }
        if (named) {
          const key = named.toLowerCase();
          if (Object.hasOwn(NAMED_ENTITIES, key)) return NAMED_ENTITIES[key];
        }
        return match;
      },
    );
    if (next === out) break;
    out = next;
  }
  return out;
}

/**
 * Decode HTML entities and strip the characters a browser throws away before it
 * resolves a scheme, so `java\tscript:` and `&#106;avascript:` are recognized
 * for what they are.
 *
 * @param {string} value
 * @returns {string}
 */
export function normalizeUrl(value) {
  return decodeHtmlEntities(value).replace(IGNORABLE, '').toLowerCase();
}

/**
 * Validate a URL string for safe binding to `href`, `src`, `action`, `poster`,
 * or `fallback`. Returns the trimmed URL when safe, or `''` when rejected.
 *
 * @param {string | null | undefined} value
 * @param {object} [options]
 * @param {boolean} [options.allowDataImage=false] - Allow raster `data:image/*;base64,` (never SVG).
 * @param {boolean} [options.allowBlob=false] - Allow `blob:` object URLs.
 * @param {boolean} [options.allowProtocolRelative=true] - Allow `//host/...` URLs.
 * @param {boolean} [options.fragmentOnly=false] - Require a `#...` fragment.
 * @returns {string}
 */
export function sanitizeUrl(value, options = {}) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';

  const {
    allowDataImage = false,
    allowBlob = false,
    allowProtocolRelative = true,
    fragmentOnly = false,
  } = options;

  const normalized = normalizeUrl(trimmed);
  if (!normalized) return '';

  if (fragmentOnly) {
    return normalized.startsWith('#') ? trimmed : '';
  }

  if (normalized.startsWith('#')) return trimmed;
  if (/^[/\\]{2}/.test(normalized)) return allowProtocolRelative ? trimmed : '';

  if (!/^[a-z][a-z0-9+.-]*:/.test(normalized)) {
    return trimmed;
  }

  if (/^(?:https?|mailto|tel):/.test(normalized)) return trimmed;
  if (allowBlob && normalized.startsWith('blob:')) return trimmed;
  if (allowDataImage && /^data:image\/(?:png|jpeg|jpg|gif|webp|avif);base64,/i.test(normalized)) {
    return trimmed;
  }
  return '';
}

/**
 * Sanitize an HTML `srcset` attribute string using HTML Living Standard
 * candidate tokenization (§4.8.4.2.1): URLs may contain internal commas
 * (e.g. `data:image/gif;base64,...` or CDN transform URLs), while trailing
 * commas on a URL token or commas inside the descriptor list delimit
 * candidates. Unsafe URLs and malformed descriptors are dropped.
 *
 * @param {string | null | undefined} value
 * @param {object} [options]
 * @returns {string}
 */
export function sanitizeSrcset(value, options = {}) {
  if (typeof value !== 'string') return '';
  const len = value.length;
  const parts = [];
  let i = 0;

  while (i < len) {
    while (i < len && (value[i] === ',' || /[\t\n\f\r ]/.test(value[i]))) i++;
    if (i >= len) break;

    const urlStart = i;
    while (i < len && !/[\t\n\f\r ]/.test(value[i])) i++;
    let url = value.slice(urlStart, i);

    let descriptor = '';
    if (url.endsWith(',')) {
      url = url.replace(/,+$/, '');
    } else {
      while (i < len && /[\t\n\f\r ]/.test(value[i])) i++;
      const descStart = i;
      let parens = 0;
      while (i < len) {
        const ch = value[i];
        if (ch === '(') {
          parens++;
        } else if (ch === ')' && parens > 0) {
          parens--;
        } else if (ch === ',' && parens === 0) {
          break;
        }
        i++;
      }
      descriptor = value
        .slice(descStart, i)
        .trim()
        .replace(/[\t\n\f\r ]+/g, ' ');
      if (i < len && value[i] === ',') i++;
    }

    if (!url) continue;
    const safe = sanitizeUrl(url, options);
    if (!safe) continue;
    if (
      descriptor &&
      (!/^(?:[1-9]\d*w|(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?x)$/i.test(descriptor) ||
        Number.parseFloat(descriptor) <= 0)
    ) {
      continue;
    }
    parts.push(descriptor ? `${safe} ${descriptor}` : safe);
  }

  return parts.join(', ');
}

/**
 * Validate a CSS declaration value before writing it into an inline `style`
 * attribute string. Rejects declaration terminators, block delimiters, comments,
 * CSS escapes, control newlines, and external/scripted CSS constructs (`url(`,
 * `expression(`, `image-set(`, `@import`).
 *
 * @param {string | number | null | undefined} value
 * @returns {string}
 */
export function sanitizeCssValue(value) {
  if (value === null || value === undefined) return '';
  const str = String(value).trim();
  if (!str) return '';
  if (/[;{}\\\r\n\u0000]/.test(str)) return '';
  if (/\/\*|\*\//.test(str)) return '';
  if (
    /(?:url|expression|(?:-webkit-)?image-set|cross-fade|src)\s*\(|@import\b|-moz-binding\s*:|behavior\s*:/i.test(
      str,
    )
  ) {
    return '';
  }
  return str;
}

/**
 * Strictly validate an RGB channel triplet (`"77, 126, 247"`).
 *
 * @param {string | null | undefined} value
 * @returns {string}
 */
export function sanitizeRgbTriplet(value) {
  if (typeof value !== 'string') return '';
  const m = value.match(/^\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*$/);
  if (!m) return '';
  const r = Number(m[1]);
  const g = Number(m[2]);
  const b = Number(m[3]);
  if (r > 255 || g > 255 || b > 255) return '';
  return `${r}, ${g}, ${b}`;
}

const CSS_LENGTH_RE =
  /^\s*(?:0|(?:(?:\d+(?:\.\d+)?|\.\d+)(?:px|rem|em|ch|ex|vw|vh|vi|vb|lh|rlh|vmin|vmax|dvw|dvh|svw|svh|lvw|lvh|cqi|cqw|cqb|cqh|cqmin|cqmax|cm|mm|in|pt|%)))\s*$/i;

const CSS_SIZE_FN_RE = /^(?:var|calc|min|max|clamp)\([^;{}]*\)$/i;

/**
 * Validate a positive CSS length for container queries or layout bounds.
 *
 * @param {string | null | undefined} value
 * @param {string} [fallback='']
 * @returns {string}
 */
export function sanitizeCssLength(value, fallback = '') {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return CSS_LENGTH_RE.test(trimmed) ? trimmed : fallback;
}

/**
 * Validate a CSS length or sizing math/token expression (`var()`, `calc()`,
 * `min()`, `max()`, `clamp()`), rejecting bare keywords like `"true"` or
 * unbalanced parentheses.
 *
 * @param {string | null | undefined} value
 * @param {string} [fallback='']
 * @returns {string}
 */
export function sanitizeCssSize(value, fallback = '') {
  if (typeof value !== 'string') return fallback;
  const trimmed = sanitizeCssValue(value);
  if (!trimmed) return fallback;
  if (CSS_LENGTH_RE.test(trimmed)) return trimmed;
  if (CSS_SIZE_FN_RE.test(trimmed)) {
    let depth = 0;
    for (let i = 0; i < trimmed.length; i++) {
      if (trimmed[i] === '(') depth++;
      else if (trimmed[i] === ')' && --depth < 0) return fallback;
    }
    if (depth === 0) return trimmed;
  }
  return fallback;
}

/**
 * Scan one tag starting at `<` (caller guarantees an ASCII tag-name start).
 *
 * Attribute values are read quote-aware, because `>` inside a quoted value is
 * data: splitting on the next `>` would truncate `<svg data-x="a>b">` mid-tag.
 * A `/` only marks `selfClosing` when immediately followed by `>`, matching
 * HTML5 tokenization so `<script/x>` cannot evade subtree skipping.
 */
function readTag(src, start) {
  const closing = src[start + 1] === '/';
  let i = start + (closing ? 2 : 1);
  const nameStart = i;
  while (i < src.length && /[a-zA-Z0-9:-]/.test(src[i])) i++;
  const name = src.slice(nameStart, i).toLowerCase();

  const attributes = [];
  let selfClosing = false;

  for (;;) {
    while (i < src.length && /\s/.test(src[i])) i++;
    if (i >= src.length || src[i] === '>') break;
    if (src[i] === '/') {
      if (src[i + 1] === '>') {
        selfClosing = true;
        i++;
        break;
      }
      // HTML5 self-closing start tag state treats stray `/` as whitespace
      i++;
      continue;
    }

    const attrStart = i;
    while (i < src.length && /[a-zA-Z0-9_.:-]/.test(src[i])) i++;
    const attrName = src.slice(attrStart, i);
    if (!attrName) {
      // Advance past invalid attribute-name characters until whitespace or tag end
      i++;
      continue;
    }

    let j = i;
    while (j < src.length && /\s/.test(src[j])) j++;
    if (src[j] !== '=') {
      attributes.push({ name: attrName, value: null });
      i = j;
      continue;
    }
    i = j + 1;
    while (i < src.length && /\s/.test(src[i])) i++;

    const quote = src[i];
    let value;
    if (quote === '"' || quote === "'") {
      i++;
      const valueStart = i;
      while (i < src.length && src[i] !== quote) i++;
      value = src.slice(valueStart, i);
      if (i < src.length) i++;
    } else {
      const valueStart = i;
      while (i < src.length && !/[\s>]/.test(src[i])) i++;
      value = src.slice(valueStart, i);
    }
    attributes.push({ name: attrName, value });
  }

  while (i < src.length && src[i] !== '>') i++;
  return { name, closing, selfClosing, attributes, end: Math.min(i + 1, src.length) };
}

/**
 * Find the end of a RAWTEXT/RCDATA element (case-insensitive `</tagName>`),
 * ignoring quotes inside its content just as HTML5 browsers do.
 */
function findRawtextEnd(source, from, tagName) {
  const lower = source.toLowerCase();
  const needle = `</${tagName}`;
  let pos = from;
  while (pos < lower.length) {
    const idx = lower.indexOf(needle, pos);
    if (idx === -1) return source.length;
    const after = idx + needle.length;
    const ch = lower[after];
    if (ch === '>' || ch === '/' || /\s/.test(ch ?? '')) {
      const gt = lower.indexOf('>', after);
      return gt === -1 ? source.length : gt + 1;
    }
    pos = after;
  }
  return source.length;
}

const VOID_ELEMENTS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

/**
 * Sanitize a markup string.
 *
 * @param {string} source
 * @param {object} config
 * @param {Set<string>} config.banned      Tags dropped with their whole subtree.
 * @param {Set<string>} [config.allowedElements] Optional strict element allowlist.
 *   Non-banned tags outside this set are stripped (unwrapped) without emitting
 *   their start/end tags.
 * @param {Set<string> | ((tagName: string, attrName: string) => boolean)} [config.allowedAttributes]
 *   Optional strict attribute allowlist (global Set or predicate).
 * @param {(tagName: string, attrName: string, value: string) => boolean} [config.validateAttribute]
 *   Optional per-attribute value validator.
 * @param {Set<string>} config.urlAttributes Attributes whose value is a URL.
 * @param {(value: string) => boolean} config.isSafeUrl
 * @param {string} [config.rootTag]        Keep only this element and its
 *   contents, discarding anything around it. Returns null when it is absent.
 * @param {(tag: {name: string, attributes: Array}) => void} [config.onTag]
 *   Last look at a surviving opening tag, for additions like `rel` on links.
 * @returns {string|null}
 */
export function sanitizeMarkup(source, config) {
  if (typeof source !== 'string') return null;
  const {
    banned,
    allowedElements,
    allowedAttributes,
    validateAttribute,
    urlAttributes,
    isSafeUrl,
    rootTag,
    onTag,
  } = config;

  const isAttrAllowed = (tagName, attrName) => {
    const lower = attrName.toLowerCase();
    // Event handlers, in every spelling the parser would accept.
    if (lower.startsWith('on')) return false;
    if (allowedAttributes) {
      const ok =
        typeof allowedAttributes === 'function'
          ? allowedAttributes(tagName, lower)
          : allowedAttributes.has(lower);
      if (!ok) return false;
    }
    return true;
  };

  const keep = (tagName, name, value) => {
    if (!isAttrAllowed(tagName, name)) return false;
    const lower = name.toLowerCase();
    if (urlAttributes.has(lower) && !isSafeUrl(value ?? '')) return false;
    if (validateAttribute && !validateAttribute(tagName, lower, value ?? '')) return false;
    return true;
  };

  const serialize = (tag) => {
    // Filter first so onTag only sees surviving attributes (e.g. valid hrefs).
    tag.attributes = tag.attributes.filter(({ name, value }) => keep(tag.name, name, value));
    if (onTag) onTag(tag);
    let out = `<${tag.name}`;
    for (const { name, value } of tag.attributes) {
      if (!keep(tag.name, name, value)) continue;
      if (value === null) {
        out += ` ${name}`;
      } else {
        // Escape `"` and `<` so attribute values can never break out or form
        // closing/opening tags inside RAWTEXT/RCDATA parser differentials.
        const escaped = value.replace(/"/g, '&quot;').replace(/</g, '&lt;');
        out += ` ${name}="${escaped}"`;
      }
    }
    return `${out}${tag.selfClosing ? '/' : ''}>`;
  };

  let out = '';
  let depth = 0; // nesting depth inside rootTag, when there is one
  const skipStack = []; // stack of open banned tag names being skipped
  let started = !rootTag;
  let i = 0;

  while (i < source.length) {
    const next = source.indexOf('<', i);
    if (next === -1) {
      if (started && skipStack.length === 0) out += source.slice(i);
      break;
    }
    if (started && skipStack.length === 0) out += source.slice(i, next);

    // Comments, CDATA, declarations and processing instructions carry no
    // element content worth keeping, and each has its own terminator.
    if (source.startsWith('<!--', next)) {
      const close = source.indexOf('-->', next);
      i = close === -1 ? source.length : close + 3;
      continue;
    }
    if (source.startsWith('<![CDATA[', next)) {
      const close = source.indexOf(']]>', next);
      i = close === -1 ? source.length : close + 3;
      continue;
    }
    if (source.startsWith('<!', next) || source.startsWith('<?', next)) {
      const close = source.indexOf('>', next);
      i = close === -1 ? source.length : close + 1;
      continue;
    }

    // Strict ASCII tag-open check: `<<script>`, `< <script>`, or bare `<`
    // cannot smuggle a prefix onto a tag name. Emit `&lt;` and step by 1 so
    // any immediately following `<` is parsed as its own tag.
    const isClose = source[next + 1] === '/';
    const firstChar = source[next + (isClose ? 2 : 1)];
    if (!firstChar || !/[a-zA-Z]/.test(firstChar)) {
      if (started && skipStack.length === 0) out += '&lt;';
      i = next + 1;
      continue;
    }

    const tag = readTag(source, next);
    i = tag.end;

    if (!started) {
      if (tag.name !== rootTag || tag.closing) continue;
      started = true;
      depth = 1;
      out += serialize(tag);
      if (tag.selfClosing) break;
      continue;
    }

    if (skipStack.length > 0) {
      if (tag.closing) {
        if (skipStack[skipStack.length - 1] === tag.name) skipStack.pop();
      } else if (banned.has(tag.name) && !tag.selfClosing && !VOID_ELEMENTS.has(tag.name)) {
        if (RAWTEXT_ELEMENTS.has(tag.name)) {
          i = findRawtextEnd(source, i, tag.name);
        } else {
          skipStack.push(tag.name);
        }
      }
      continue;
    }

    if (tag.closing) {
      if (rootTag && tag.name === rootTag) {
        depth--;
        if (depth === 0) {
          out += `</${rootTag}>`;
          break;
        }
      }
      if (allowedElements && !allowedElements.has(tag.name)) continue;
      if (banned.has(tag.name)) continue;
      out += `</${tag.name}>`;
      continue;
    }

    if (banned.has(tag.name)) {
      if (!tag.selfClosing && !VOID_ELEMENTS.has(tag.name)) {
        if (RAWTEXT_ELEMENTS.has(tag.name)) {
          i = findRawtextEnd(source, i, tag.name);
        } else {
          skipStack.push(tag.name);
        }
      }
      continue;
    }

    if (allowedElements && !allowedElements.has(tag.name)) {
      // Unwrap disallowed non-banned elements (or skip rawtext body if rawtext)
      if (!tag.selfClosing && RAWTEXT_ELEMENTS.has(tag.name)) {
        i = findRawtextEnd(source, i, tag.name);
      }
      continue;
    }

    if (rootTag && tag.name === rootTag) depth++;
    out += serialize(tag);
  }

  return started ? out : null;
}
