import { LitElement, html, css, nothing } from 'lit';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import { tokenStyles } from '../shared-styles.js';
import { serverHostStyle } from '../shared/server-host-style.js';
import { iconRegistry } from './icon-registry.js';
import { sanitizeSvg } from './sanitize-svg.js';
import { DeclaredPropsMixin } from '../shared/props.js';

/**
 * Warn about an unknown icon name. Rendering an empty box in silence is how
 * arc-transfer-list shipped four blank buttons (names that exist in Lucide but
 * not in Phosphor, then the default). A missing glyph is never intentional, so
 * it is worth one line in the console.
 *
 * Once per name, not per element: a table with fifty rows of the same broken
 * icon should not produce fifty lines.
 *
 * Suppressed entirely when no library is registered, because then the name was
 * never the problem and "check the spelling" is advice that sends a reader the
 * wrong way. The registry says the useful thing once instead; see
 * `iconRegistry.hasLibrary()`.
 */
const MAX_WARNED_ICONS = 200;
const _warnedIcons = new Set();
function warnUnknownIcon(name) {
  if (_warnedIcons.has(name) || _warnedIcons.size >= MAX_WARNED_ICONS) return;
  _warnedIcons.add(name);
  console.warn(
    `[arc-icon] No icon named "${name}" in the active library. ` +
      'Check the spelling against the library in use, switch with ' +
      'iconRegistry.use("lucide"), or register it yourself with ' +
      'iconRegistry.set({ "' +
      name +
      '": "<svg…>" }).',
  );
}

/**
 * Renders icons by name from any registered library. Phosphor (1,500+) and Lucide (1,900+) ship in
 * `@arclux/arc-ui-icons`, with one-line library switching and custom icon registration.
 *
 * @tag arc-icon
 * @status stable
 * @prop {string} name - Icon name to look up in the icon registry. When provided, renders the matching SVG. When empty, falls back to slotted content.
 * @prop {'xs' | 'sm' | 'md' | 'lg' | 'xl' | (string & {})} size - Icon dimensions: `xs` (12px), `sm` (16px), `md` (20px), `lg` (24px), `xl` (32px), or any positive pixel number as a string (e.g. `"20"`).
 * @prop {string} label - Accessibility label. When provided, sets `role="img"` and `aria-label`. When empty, sets `role="presentation"` and `aria-hidden="true"`.
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart icon
 */
export class ArcIcon extends DeclaredPropsMixin(LitElement) {
  static properties = {
    name: { type: String, reflect: true },
    // NOT oneOf(): the JSDoc union above lists the five named sizes, but the
    // code below also accepts any positive number as a pixel size. The
    // documented set is narrower than the accepted set, so normalising to it
    // would silently reject `size="18"`. See test-findings.md.
    size: { type: String, reflect: true },
    label: { type: String },
    _svgContent: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: currentColor;
        vertical-align: middle;
      }

      :host([size="xs"]) { width: 12px; height: 12px; }
      :host(:not([size="lg"]):not([size="md"]):not([size="xl"]):not([size="xs"])),
      :host([size="sm"]) { width: 16px; height: 16px; }
      :host([size="md"]) { width: 20px; height: 20px; }
      :host([size="lg"]) { width: 24px; height: 24px; }
      :host([size="xl"]) { width: 32px; height: 32px; }
      /* Numeric sizes (px) are applied as inline width/height in updated() */

      .icon {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
      }

      svg {
        width: 100%;
        height: 100%;
      }

      ::slotted(svg) {
        width: 100%;
        height: 100%;
        fill: currentColor;
      }
    `,
  ];

  constructor() {
    super();
    this.name = '';
    this.size = 'sm';
    this.label = '';
    this._svgContent = null;
    this._loadSeq = 0;
    this._loadedLibrary = undefined;
    this._unsubRegistry = null;
  }

  connectedCallback() {
    super.connectedCallback();
    this._unsubRegistry ??= iconRegistry.subscribe(() => {
      if (this.name) this._loadIcon();
    });
    if (
      this.hasUpdated &&
      this.name &&
      (this._svgContent === null || this._loadedLibrary !== iconRegistry.activeLibraryName())
    ) {
      this._loadIcon();
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._unsubRegistry?.();
    this._unsubRegistry = null;
    this._loadSeq++;
  }

  /** A numeric size on the server, as updated() sets it in the browser. */
  willUpdate(changed) {
    if (changed.has('name')) {
      this._svgContent = this.name ? iconRegistry.getSync(this.name) : null;
    }
    const px = Number(this.size);
    if (changed.has('size') && this.size !== '' && Number.isFinite(px) && px > 0) {
      serverHostStyle(this, { width: `${px}px`, height: `${px}px` });
    }
  }

  updated(changed) {
    if (changed.has('name')) this._loadIcon();
    if (changed.has('size')) {
      const px = Number(this.size);
      if (this.size !== '' && Number.isFinite(px) && px > 0) {
        this.style.width = `${px}px`;
        this.style.height = `${px}px`;
      } else {
        this.style.removeProperty('width');
        this.style.removeProperty('height');
      }
    }
  }

  async _loadIcon() {
    const seq = ++this._loadSeq;
    if (!this.name) {
      this._svgContent = null;
      return;
    }
    // Already in memory: resolved earlier, registered by hand, or inlined into
    // the page by a server-side build. Taking the sync path keeps the first
    // client render identical to the server's, which is what hydration needs.
    const activeLib = iconRegistry.activeLibraryName();
    const cached = iconRegistry.getSync(this.name);
    if (cached !== null) {
      this._svgContent = cached;
      this._loadedLibrary = activeLib;
      return;
    }
    const currentName = this.name;
    const svg = await iconRegistry.get(currentName);
    // Guard against stale responses (name/library changed or element disconnected)
    if (this._loadSeq === seq && this.isConnected && this.name === currentName) {
      this._svgContent = svg;
      this._loadedLibrary = iconRegistry.activeLibraryName();
      if (svg === null && iconRegistry.hasLibrary()) warnUnknownIcon(currentName);
    }
  }

  render() {
    // `updated()` does not run on the server, so `_svgContent` is never
    // populated there. The registry's synchronous cache is the only way a
    // named icon reaches the server's HTML. Client-side the two agree.
    const source = this._svgContent ?? iconRegistry.getSync(this.name);
    const svg = source ? sanitizeSvg(source) : null;
    return html`
      <span
        class="icon"
        role=${this.label ? 'img' : 'presentation'}
        aria-label=${this.label || nothing}
        aria-hidden=${this.label ? 'false' : 'true'}
        part="base icon"
      >
        ${svg ? unsafeHTML(svg) : html`<slot></slot>`}
      </span>
    `;
  }
}
