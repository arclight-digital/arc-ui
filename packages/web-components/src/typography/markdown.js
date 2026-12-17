import { LitElement, html, css } from 'lit';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import { tokenStyles } from '../shared-styles.js';
import { sanitizeMarkup, normalizeUrl } from '../shared/sanitize-markup.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';

/** Tags dropped with their contents: active content, rawtext, and document-level markup. */
const BANNED_ELEMENTS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'link',
  'meta',
  'base',
  'form',
  'textarea',
  'title',
  'xmp',
  'noembed',
  'noframes',
  'noscript',
]);

/** Only elements that parseMarkdown() emits. */
const ALLOWED_ELEMENTS = new Set([
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'br',
  'hr',
  'blockquote',
  'ul',
  'ol',
  'li',
  'pre',
  'code',
  'strong',
  'em',
  'a',
  'img',
]);

/** Per-element attribute allowlist for parseMarkdown() output. */
const ALLOWED_ATTRS_BY_TAG = {
  a: new Set(['href', 'rel']),
  img: new Set(['src', 'alt']),
  code: new Set(['class']),
  pre: new Set(['tabindex']),
};

function isAllowedHtmlAttr(tagName, lowerAttr) {
  return ALLOWED_ATTRS_BY_TAG[tagName]?.has(lowerAttr) ?? false;
}

/** Attributes carrying a URL, where a `javascript:` value would execute. */
const URL_ATTRIBUTES = new Set(['href', 'src', 'xlink:href']);

/**
 * Return true if a URL is safe to emit in href/src: relative, or an
 * allowlisted scheme (http, https, mailto, tel).
 */
function isSafeUrl(value) {
  // Decode entities and strip control chars/whitespace the browser ignores when parsing the scheme
  const url = normalizeUrl(value);
  if (!/^[a-z][a-z0-9+.-]*:/.test(url)) return true;
  return /^(?:https?|mailto|tel):/.test(url);
}

/** Links get `rel="noopener noreferrer"`, replacing any the markup supplied. */
function hardenLinks(tag) {
  if (tag.name !== 'a') return;
  if (!tag.attributes.some(({ name }) => name.toLowerCase() === 'href')) return;
  tag.attributes = tag.attributes
    .filter(({ name }) => name.toLowerCase() !== 'rel')
    .concat({ name: 'rel', value: 'noopener noreferrer' });
}

/**
 * Sanitize an HTML string: enforce element/attribute allowlists, strip
 * active-content tags, on* event attributes, and non-allowlisted URL schemes.
 */
function sanitizeHtml(raw) {
  return (
    sanitizeMarkup(raw, {
      banned: BANNED_ELEMENTS,
      allowedElements: ALLOWED_ELEMENTS,
      allowedAttributes: isAllowedHtmlAttr,
      urlAttributes: URL_ATTRIBUTES,
      isSafeUrl,
      onTag: hardenLinks,
    }) ?? ''
  );
}

const MAX_QUOTE_DEPTH = 16;

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Create a collision-free placeholder token that does not appear in `text`.
 */
function makeSentinel(text, label) {
  let token = `\u0000ARC_${label}_`;
  while (text.includes(token)) token += '_';
  return token;
}

/**
 * Lightweight Markdown-to-HTML parser.
 * Handles headings, bold, italic, inline code, code blocks, lists,
 * blockquotes (with bounded nesting depth), links, images, horizontal rules,
 * and paragraphs.
 */
function parseMarkdown(src, depth = 0) {
  if (!src) return '';

  let out = '';
  // Normalize line endings
  const text = src.replace(/\r\n?/g, '\n');

  // Extract fenced code blocks first to protect them from further parsing
  const codeBlocks = [];
  const cbToken = makeSentinel(text, 'CB');
  const withPlaceholders = text.replace(
    /^```([^\n]*)\n([\s\S]*?)^```[ \t]*$/gm,
    (_match, rawLang, code) => {
      const idx = codeBlocks.length;
      const escaped = escapeHtml(code);
      const lang = rawLang
        .trim()
        .split(/\s+/)[0]
        .replace(/[^a-zA-Z0-9_+-]/g, '');
      const langAttr = lang ? ` class="language-${lang}"` : '';
      codeBlocks.push(`<pre tabindex="0"><code${langAttr}>${escaped}</code></pre>`);
      return `\n\n${cbToken}${idx}\u0000\n\n`;
    },
  );

  // Split into blocks by double newline
  const blocks = withPlaceholders.split(/\n{2,}/);

  for (const block of blocks) {
    const trimmed = block.trim();
    if (!trimmed) continue;

    // Code block placeholder
    if (trimmed.startsWith(cbToken) && trimmed.endsWith('\u0000')) {
      const idxStr = trimmed.slice(cbToken.length, -1);
      if (/^\d+$/.test(idxStr)) {
        const idx = Number(idxStr);
        if (idx < codeBlocks.length) {
          out += codeBlocks[idx];
          continue;
        }
      }
    }

    // Heading (supports standalone `# H1`, consecutive `# H1\n## H2`, and `# H1\nParagraph`
    // iteratively so thousands of consecutive headings never overflow the call stack)
    const lines = trimmed.split('\n');
    let headingIdx = 0;
    while (headingIdx < lines.length) {
      const headingMatch = lines[headingIdx].match(/^(#{1,6})\s+(.+)$/);
      if (!headingMatch) break;
      const level = headingMatch[1].length;
      out += `<h${level}>${inlineMarkdown(headingMatch[2])}</h${level}>`;
      headingIdx++;
    }
    if (headingIdx > 0) {
      if (headingIdx < lines.length) {
        const rest = lines.slice(headingIdx).join('\n');
        if (depth >= MAX_QUOTE_DEPTH) {
          out += `<p>${inlineMarkdown(rest).replace(/\n/g, '<br>')}</p>`;
        } else {
          out += parseMarkdown(rest, depth + 1);
        }
      }
      continue;
    }

    // Horizontal rule
    if (/^[-*_]{3,}\s*$/.test(trimmed)) {
      out += '<hr>';
      continue;
    }

    // Blockquote (bounded recursion depth to prevent stack-overflow DoS)
    if (/^>\s?/.test(trimmed)) {
      const content = lines.map((l) => l.replace(/^>\s?/, '')).join('\n');
      if (depth >= MAX_QUOTE_DEPTH) {
        out += `<blockquote><p>${inlineMarkdown(content.replace(/\n/g, ' '))}</p></blockquote>`;
      } else {
        out += `<blockquote>${parseMarkdown(content, depth + 1)}</blockquote>`;
      }
      continue;
    }

    // Unordered list (preserves wrapped continuation lines)
    if (/^[-*]\s/.test(trimmed)) {
      const items = [];
      for (const line of lines) {
        const t = line.trim();
        if (/^[-*]\s+/.test(t)) {
          items.push(t.replace(/^[-*]\s+/, ''));
        } else if (items.length > 0 && t) {
          items[items.length - 1] += ` ${t}`;
        }
      }
      out += `<ul>${items.map((item) => `<li>${inlineMarkdown(item)}</li>`).join('')}</ul>`;
      continue;
    }

    // Ordered list (preserves wrapped continuation lines)
    if (/^\d+\.\s/.test(trimmed)) {
      const items = [];
      for (const line of lines) {
        const t = line.trim();
        if (/^\d+\.\s+/.test(t)) {
          items.push(t.replace(/^\d+\.\s+/, ''));
        } else if (items.length > 0 && t) {
          items[items.length - 1] += ` ${t}`;
        }
      }
      out += `<ol>${items.map((item) => `<li>${inlineMarkdown(item)}</li>`).join('')}</ol>`;
      continue;
    }

    // Paragraph (default)
    out += `<p>${inlineMarkdown(trimmed.replace(/\n/g, ' '))}</p>`;
  }

  return out;
}

/**
 * Parse inline markdown: inline code, images, links, bold, italic.
 * Protects inline code and generated tags with per-call tokens so emphasis
 * never mutates code spans or URLs, and escapes quotes to prevent attribute breakout.
 */
function inlineMarkdown(text) {
  let s = escapeHtml(text);
  const saved = [];
  const token = makeSentinel(s, 'INL');
  const stash = (htmlStr) => {
    const id = saved.length;
    saved.push(htmlStr);
    return `${token}${id}\u0000`;
  };

  // 1. Inline code first so backtick contents are never parsed as links/emphasis
  s = s.replace(/`([^`]+)`/g, (_m, code) => stash(`<code>${code}</code>`));

  // 2. Images (linear negated-opener classes prevent quadratic ReDoS)
  s = s.replace(/!\[([^\[\]]*)\]\(([^()\s]+)\)/g, (_m, alt, src) =>
    stash(`<img src="${src}" alt="${alt}">`),
  );

  // 3. Links (allow inline emphasis/code inside link label while protecting href)
  s = s.replace(/\[([^\[\]]+)\]\(([^()\s]+)\)/g, (_m, label, href) => {
    const formatted = label
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');
    return stash(`<a href="${href}">${formatted}</a>`);
  });

  // 4. Bold & italic on remaining plain text
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');

  // 5. Restore stashed inline fragments (twice in case a link contained inline code)
  const restoreRe = new RegExp(`${token}(\\d+)\u0000`, 'g');
  for (let pass = 0; pass < 2 && s.includes(token); pass++) {
    s = s.replace(restoreRe, (_m, idx) => saved[Number(idx)] ?? '');
  }
  return s;
}

/**
 * Renders markdown content as styled HTML with zero dependencies. Supports headings, lists, code
 * blocks, blockquotes, links, images, and inline formatting.
 *
 * @tag arc-markdown
 * @status stable
 * @prop {string} content - Markdown string to parse and render. Takes precedence over slotted text content.
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart markdown
 */
export class ArcMarkdown extends LitElement {
  static properties = {
    content: { type: String },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }

      .markdown {
        font-family: var(--font-body);
        font-size: var(--body-size);
        font-weight: var(--body-weight);
        line-height: var(--body-lh);
        color: var(--text-secondary);
      }

      .markdown h1,
      .markdown h2,
      .markdown h3,
      .markdown h4,
      .markdown h5,
      .markdown h6 {
        font-family: var(--font-body);
        color: var(--text-primary);
        line-height: var(--heading-lh);
        margin-top: var(--space-xl);
        margin-bottom: var(--space-md);
      }

      .markdown h1 { font-size: var(--_text-3xl); font-weight: var(--font-label-weight, 600); }
      .markdown h2 { font-size: var(--heading-size); font-weight: var(--font-label-weight, 600); }
      .markdown h3 { font-size: var(--_text-lg); font-weight: var(--font-label-weight, 600); }
      .markdown h4 { font-size: var(--body-size); font-weight: var(--font-label-weight, 600); }
      .markdown h5 { font-size: var(--body-size); font-weight: var(--font-body-weight, 500); }
      .markdown h6 { font-size: var(--code-size); font-weight: var(--font-body-weight, 500); text-transform: uppercase; letter-spacing: var(--label-spacing); }

      .markdown h1:first-child,
      .markdown h2:first-child,
      .markdown h3:first-child,
      .markdown h4:first-child,
      .markdown h5:first-child,
      .markdown h6:first-child { margin-top: 0; }

      .markdown p {
        margin: 0 0 var(--space-md) 0;
      }

      .markdown p:last-child { margin-bottom: 0; }

      .markdown strong { color: var(--text-primary); font-weight: var(--font-label-weight, 600); }

      .markdown em { font-style: italic; }

      .markdown a {
        color: var(--interactive);
        text-decoration: underline;
        transition: color var(--transition-fast);
      }

      .markdown a:hover {
        text-decoration-thickness: 2px;
      }

      .markdown code {
        font-family: var(--font-mono);
        font-size: var(--code-size);
        color: var(--accent-secondary);
        background: var(--surface-primary);
        padding: 2px calc(var(--space-xs) + 2px); /* cosmetic 2px vertical for inline code */
        border-radius: var(--radius-sm);
      }

      .markdown pre {
        background: var(--surface-primary);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
        padding: var(--space-md);
        overflow-x: auto;
        margin: 0 0 var(--space-md) 0;
      }

      .markdown pre code {
        background: none;
        padding: 0;
        border-radius: 0;
        font-size: var(--code-size);
        line-height: var(--code-lh);
        color: var(--text-primary);
      }

      .markdown blockquote {
        margin: 0 0 var(--space-md) 0;
        padding: var(--space-sm);
        background: var(--surface-raised);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
      }

      .markdown blockquote p:last-child { margin-bottom: 0; }

      .markdown ul,
      .markdown ol {
        margin: 0 0 var(--space-md) 0;
        padding-inline-start: var(--space-lg);
        color: var(--text-secondary);
      }

      .markdown li {
        margin-bottom: var(--space-xs);
      }

      .markdown li:last-child { margin-bottom: 0; }

      .markdown hr {
        border: none;
        height: 1px;
        background: var(--divider);
        margin: var(--space-xl) 0;
      }

      .markdown img {
        max-width: 100%;
        height: auto;
        border-radius: var(--radius-md);
        margin: var(--space-sm) 0;
      }
    `,
  ];

  constructor() {
    super();
    this.content = '';
  }

  /** The slotchange DSD swallows: see shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    // On the server, `this.textContent` is empty: streaming SSR renders this
    // shadow root before the light-DOM children are parsed. ssr.js hoists the
    // light-DOM text into the `content` attribute (TEXT_CONTENT_PROPS) so the
    // server parses the real source and the client's hydrating first render,
    // seeing the same attribute, produces the identical template.
    //
    // unsafeHTML rather than .innerHTML: a property binding is set by the
    // client after the element upgrades, so the server has nothing to
    // serialize and this component rendered as an empty div. The directive
    // puts the markup in the template itself, which server-renders and
    // hydrates. The value is sanitizeHtml's output either way.
    const source = this.content || this.textContent || '';
    const parsed = sanitizeHtml(parseMarkdown(source));
    return html`
      <div class="markdown" part="base markdown">${unsafeHTML(parsed)}</div>
      <slot style="display:none" @slotchange=${this._onSlotChange}></slot>
    `;
  }

  _onSlotChange() {
    // Re-render when slot content changes and no content prop is set
    if (!this.content) this.requestUpdate();
  }
}
