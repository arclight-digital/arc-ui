import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, oneOf } from '../shared/props.js';

/**
 * Authentication page layout with centered and split variants for sign-in, sign-up,
 * password-reset, and other credential flows. Provides logo, form card, footer, and optional aside
 * slots.
 *
 * @tag arc-auth-shell
 * @status stable
 * @prop {'centered' | 'split'} variant - Controls the page layout. Centered places a single card in the middle of the viewport, best for focused credential flows. Split divides the viewport into a form side and an aside panel for marketing content or illustrations. On mobile, split collapses to a single-column centered layout automatically.
 * @slot logo
 * @slot - Default content.
 * @slot footer
 * @slot aside
 * @csspart base - The root element.
 * @csspart shell
 * @csspart form-side
 * @csspart logo
 * @csspart card
 * @csspart footer
 * @csspart aside
 */
export class ArcAuthShell extends DeclaredPropsMixin(LitElement) {
  static properties = {
    variant: oneOf(['centered', 'split']),
    _hasLogo: { state: true },
    _hasFooter: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
        box-sizing: border-box;
      }

      /* Centered variant */
      .auth-shell--centered {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 100vh;
        background:
          radial-gradient(ellipse at 50% 0%, rgba(var(--accent-primary-rgb), 0.06), rgba(var(--accent-primary-rgb), 0) 55%),
          var(--surface-primary);
        padding: var(--space-xl) var(--space-lg);
        box-sizing: border-box;
      }

      .logo {
        margin-bottom: var(--space-xl);
        text-align: center;
      }

      .card {
        position: relative;
        overflow: var(--_sq-overflow, hidden);
        background: var(--surface-raised);
        border: 1px solid color-mix(in srgb, var(--border-default) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-lg) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-lg, none);
        box-shadow: var(--shadow-overlay);
        padding: var(--space-xl);
        width: 100%;
        max-width: 420px;
        box-sizing: border-box;
      }

      .card::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--border-default);
        clip-path: var(--_sq-ring-lg, none);
      }

      .card::before {
        content: '';
        position: absolute;
        top: 0;
        inset-inline: var(--space-lg);
        height: 1px;
        background: var(--divider-glow);
        opacity: 0.6;
        pointer-events: none;
      }

      .footer {
        margin-top: var(--space-lg);
        color: var(--text-muted);
        font-size: var(--_text-sm);
        text-align: center;
      }

      .is-empty {
        display: none;
      }

      /* Split variant */
      .auth-shell--split {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        min-height: 100dvh;
        box-sizing: border-box;
      }

      .auth-shell--split .form-side {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-width: 0;
        overflow-wrap: anywhere;
        background:
          radial-gradient(ellipse at 50% 0%, rgba(var(--accent-primary-rgb), 0.05), rgba(var(--accent-primary-rgb), 0) 55%),
          var(--surface-primary);
        padding: var(--space-xl) var(--space-lg);
      }

      .auth-shell--split .aside-side {
        display: flex;
        align-items: center;
        justify-content: center;
        min-width: 0;
        overflow-wrap: anywhere;
        background: var(--surface-base);
        border-inline-start: 1px solid var(--divider);
        padding: var(--space-xl);
      }

      @media (max-width: 768px) { /* --breakpoint-md */
        .auth-shell--split {
          grid-template-columns: minmax(0, 1fr);
        }

        .auth-shell--split .aside-side {
          display: none;
        }
      }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { logo: '_onLogoSlotChange', footer: '_onFooterSlotChange' };

  constructor() {
    super();
    this._hasLogo = false;
    this._hasFooter = false;
  }

  _hasSlotContent(slot) {
    return slot
      .assignedNodes({ flatten: true })
      .some((n) => n.nodeType === 1 || (n.nodeType === 3 && n.textContent.trim().length > 0));
  }

  _onLogoSlotChange(e) {
    this._hasLogo = this._hasSlotContent(e.target);
  }

  _onFooterSlotChange(e) {
    this._hasFooter = this._hasSlotContent(e.target);
  }

  /** The slotchange DSD swallows. See shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    if (this.variant === 'split') {
      return html`
        <div class="auth-shell--split" part="base shell">
          <div class="form-side" part="form-side">
            <div class="logo ${this._hasLogo ? '' : 'is-empty'}" part="logo">
              <slot name="logo" @slotchange=${this._onLogoSlotChange}></slot>
            </div>
            <div class="card" part="card">
              <slot></slot>
            </div>
            <div class="footer ${this._hasFooter ? '' : 'is-empty'}" part="footer">
              <slot name="footer" @slotchange=${this._onFooterSlotChange}></slot>
            </div>
          </div>
          <div class="aside-side" part="aside">
            <slot name="aside"></slot>
          </div>
        </div>
      `;
    }

    return html`
      <div class="auth-shell--centered" part="base shell">
        <div class="logo ${this._hasLogo ? '' : 'is-empty'}" part="logo">
          <slot name="logo" @slotchange=${this._onLogoSlotChange}></slot>
        </div>
        <div class="card" part="card">
          <slot></slot>
        </div>
        <div class="footer ${this._hasFooter ? '' : 'is-empty'}" part="footer">
          <slot name="footer" @slotchange=${this._onFooterSlotChange}></slot>
        </div>
      </div>
    `;
  }
}
