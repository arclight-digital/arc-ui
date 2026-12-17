import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, flag, oneOf } from '../shared/props.js';
import { sanitizeCssLength, sanitizeCssValue } from '../shared/sanitize-markup.js';

/**
 * Page footer with branding, link columns, and legal text. Provides a structured layout with slots
 * for a logo, navigational link groups, social icons, and copyright information.
 *
 * @tag arc-footer
 * @status stable
 * @requires arc-container
 * @prop {'default' | 'compact'} density - Visual density. 'compact' reduces internal padding and spacing throughout the footer, for dashboard layouts or admin panels where vertical space is limited.
 * @prop {boolean} border - Renders a subtle top border on the footer to visually separate it from the page content above. Enabled by default; disable it only when the footer sits against a dark background where the border would be redundant.
 * @prop {string | boolean | null} contained - Sets a max-width containment on the footer content. Accepts any CSS length value, named size token, or bare boolean shorthand (`md`).
 * @prop {'left' | 'center'} align - Controls footer content alignment.
 * @slot logo
 * @slot - Default content.
 * @slot social
 * @slot legal
 * @csspart brand
 * @csspart columns
 * @csspart social
 * @csspart legal
 * @csspart base
 */
export class ArcFooter extends DeclaredPropsMixin(LitElement) {
  static properties = {
    density: oneOf(['default', 'compact']),
    border: flag(true, { negative: 'no-border' }),
    contained: { type: String, reflect: true },
    align: oneOf(['left', 'center']),
    _hasLogo: { state: true },
    _hasSocial: { state: true },
    _hasLegal: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
        background: var(--surface-base);
        color: var(--text-secondary);
        font-family: var(--font-body);
        font-size: var(--body-size);
      }

      :host([border]) .footer {
        border-top: 1px solid var(--divider);
      }

      .footer {
        padding: var(--space-xl);
        padding-inline: var(--space-lg);
      }

      :host([density="compact"]) .footer {
        padding: var(--space-md);
      }

      .footer.footer--contained,
      :host([density="compact"]) .footer.footer--contained {
        padding-inline: 0;
      }

      .footer__brand[hidden],
      .footer__social[hidden],
      .footer__legal[hidden] {
        display: none;
      }

      .footer__brand {
        margin-bottom: var(--space-xl);
      }

      :host([density="compact"]) .footer__brand {
        margin-bottom: var(--space-md);
      }

      .footer__columns {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
        gap: var(--space-xl);
        margin-bottom: var(--space-xl);
      }

      :host([density="compact"]) .footer__columns {
        gap: var(--space-md);
        margin-bottom: var(--space-md);
      }

      .footer__social {
        display: flex;
        align-items: center;
        gap: var(--space-md);
        margin-bottom: var(--space-lg);
      }

      :host([density="compact"]) .footer__social {
        margin-bottom: var(--space-sm);
      }

      /* Center alignment */
      :host([align="center"]) .footer { text-align: center; }
      :host([align="center"]) .footer__columns { justify-items: center; }
      :host([align="center"]) .footer__social { justify-content: center; }
      :host([align="center"]) .footer__legal { text-align: center; }

      .footer__legal {
        position: relative;
        padding-top: var(--space-md);
        color: var(--text-muted);
        font-size: var(--_text-sm);
      }

      .footer__legal::before {
        content: '';
        position: absolute;
        top: 0;
        inset-inline-start: 0;
        inset-inline-end: 0;
        height: 1px;
        background: var(--gradient-divider-glow);
      }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = {
    logo: '_onLogoSlotChange',
    social: '_onSocialSlotChange',
    legal: '_onLegalSlotChange',
  };

  constructor() {
    super();
    this.contained = null;
    this._hasLogo = false;
    this._hasSocial = false;
    this._hasLegal = false;
  }

  _hasSlotContent(slot) {
    return slot
      .assignedNodes({ flatten: true })
      .some((n) => n.nodeType === 1 || (n.nodeType === 3 && n.textContent.trim().length > 0));
  }

  _onLogoSlotChange(e) {
    this._hasLogo = this._hasSlotContent(e.target);
  }

  _onSocialSlotChange(e) {
    this._hasSocial = this._hasSlotContent(e.target);
  }

  _onLegalSlotChange(e) {
    this._hasLegal = this._hasSlotContent(e.target);
  }

  firstUpdated() {
    hydrateSlots(this);
  }

  get _containerSize() {
    if (
      this.contained === null ||
      this.contained === undefined ||
      this.contained === false ||
      this.contained === 'false'
    ) {
      return null;
    }
    const size =
      this.contained === '' || this.contained === true || this.contained === 'true'
        ? 'md'
        : this.contained;
    return ['sm', 'md', 'lg', 'xl', 'full'].includes(size) ? size : 'md';
  }

  get _containerCustomWidth() {
    if (!this.contained || ['sm', 'md', 'lg', 'xl', 'full'].includes(this.contained)) return '';
    // Bare `contained` in Astro/JSX serializes to `contained="true"`, and any
    // non-length string written to `--_container-max-width` makes
    // `max-width: var(--_container-max-width, var(--max-width))` invalid at
    // computed-value time (IACVT → `none`) instead of falling back to `md`.
    const length = sanitizeCssLength(this.contained);
    if (length) return length;
    const safe = sanitizeCssValue(this.contained);
    return /^(?:calc|min|max|clamp|var)\s*\(/i.test(safe) ? safe : '';
  }

  _renderContent() {
    return html`
      <div class="footer__brand" part="brand" ?hidden=${!this._hasLogo}>
        <slot name="logo" @slotchange=${this._onLogoSlotChange}></slot>
      </div>
      <div class="footer__columns" part="columns">
        <slot></slot>
      </div>
      <div class="footer__social" part="social" ?hidden=${!this._hasSocial}>
        <slot name="social" @slotchange=${this._onSocialSlotChange}></slot>
      </div>
      <div class="footer__legal" part="legal" ?hidden=${!this._hasLegal}>
        <slot name="legal" @slotchange=${this._onLegalSlotChange}></slot>
      </div>
    `;
  }

  render() {
    const size = this._containerSize;
    const customWidth = this._containerCustomWidth;
    return html`
      <footer class="footer ${size ? 'footer--contained' : ''}" part="base">
        ${
          size
            ? html`<arc-container
                size=${size}
                style=${customWidth ? `--_container-max-width: ${customWidth}` : nothing}
              >${this._renderContent()}</arc-container>`
            : this._renderContent()
        }
      </footer>
    `;
  }
}
