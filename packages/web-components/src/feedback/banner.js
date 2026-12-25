import { LitElement, html, css, nothing } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { tokenStyles } from '../shared-styles.js';
import { statusVars } from '../status-styles.js';
import { getStatusIcon } from '../status-utils.js';
import { DeclaredPropsMixin, flag, oneOf } from '../shared/props.js';

/**
 * Full-width persistent strip pinned to viewport or section top. Uses semantic variants like alert
 * but edge-to-edge with no border-radius and a subtle gradient wash.
 *
 * @tag arc-banner
 * @status stable
 * @requires arc-icon-button
 * @prop {'info' | 'success' | 'warning' | 'error'} variant - Controls the semantic color palette, icon, and ARIA role (`error`/`warning` → `alert`, `success` → `status`, `info` → `note`). Use "info" for neutral announcements, "success" for positive confirmations, "warning" for caution states, and "error" for outages or critical failures.
 * @prop {'auto' | 'off' | 'polite' | 'assertive'} live - Announcement behaviour. `auto` (the default) derives it from `variant`: error and warning are assertive, success is polite, info is static (`note`). Set explicitly when urgency disagrees with severity.
 * @prop {boolean} dismissible - When true, renders a close button on the right side. Clicking it hides the banner via `hidden` and fires a cancelable "arc-close" event.
 * @prop {boolean} sticky - When true, pins the banner to the top of the viewport with position: sticky so it remains visible as the user scrolls.
 * @fires {CustomEvent<void>} arc-close - Fired when a dismissible banner is closed by the user
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart banner
 * @csspart icon
 * @csspart message
 * @csspart dismiss
 */
export class ArcBanner extends DeclaredPropsMixin(LitElement) {
  static ROLES = {
    error: 'alert',
    warning: 'alert',
    success: 'status',
    info: 'note',
  };

  static properties = {
    variant: oneOf(['info', 'success', 'warning', 'error']),
    live: oneOf(['auto', 'off', 'polite', 'assertive']),
    dismissible: flag(false),
    sticky: flag(false),
    _dismissing: { state: true },
  };

  static styles = [
    tokenStyles,
    statusVars,
    css`
      /* The lobe inputs sit on :host because that is where the shape token is
         declared, and a custom property substitutes its own var()s at the
         element that declares it; see shared/tokens.js. */
      :host {
        display: block;
        --lobe-rgb: var(--_status-rgb);
      }

      :host([sticky]) {
        position: sticky;
        top: 0;
        z-index: var(--z-sticky);
      }

      .banner__wrap {
        display: grid;
        grid-template-rows: 1fr;
        opacity: 1;
        transform: translateY(0);
        transition:
          grid-template-rows var(--duration-base) var(--ease-in),
          opacity var(--duration-fast) var(--ease-in),
          transform var(--duration-fast) var(--ease-in);
      }

      .banner__wrap.is-dismissing {
        grid-template-rows: 0fr;
        opacity: 0;
        transform: translateY(-4px);
      }

      .banner__inner {
        overflow: hidden;
        min-height: 0;
      }

      .banner {
        display: flex;
        align-items: center;
        gap: var(--space-md);
        padding: var(--space-md);
        background: linear-gradient(90deg, rgba(var(--_status-rgb), 0.06), rgba(var(--_status-rgb), 0) 60%);
        border: 1px solid color-mix(in srgb, rgba(var(--_status-rgb), 0.2) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
        position: relative;
        overflow: var(--_sq-overflow, hidden);
      }

      .banner::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: rgba(var(--_status-rgb), 0.2);
        clip-path: var(--_sq-ring-md, none);
      }

      .banner::before {
        content: '';
        position: absolute;
        bottom: 0;
        inset-inline-start: 0;
        inset-inline-end: 0;
        height: 2px;
        background: var(--lobe-line);
      }

      .banner__icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: var(--_status-color);
        flex-shrink: 0;
      }

      .banner__message {
        flex: 1;
        min-width: 0;
        overflow-wrap: anywhere;
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        color: var(--text-secondary);
      }

      .banner arc-icon-button {
        flex-shrink: 0;
      }

      @media (prefers-reduced-motion: reduce) {
        .banner__wrap { transition: none; }
      }
    `,
  ];

  constructor() {
    super();
    this._dismissing = false;
    this._dismissTimer = 0;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearTimeout(this._dismissTimer);
  }

  _dismiss() {
    if (this._dismissing) return;
    if (
      !this.dispatchEvent(
        new CustomEvent('arc-close', { bubbles: true, composed: true, cancelable: true }),
      )
    )
      return;
    if (
      typeof matchMedia === 'function' &&
      matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      this.hidden = true;
      return;
    }
    this._dismissing = true;
    const finish = () => {
      if (!this._dismissing) return;
      this._dismissing = false;
      this.hidden = true;
    };
    const wrap = this.shadowRoot?.querySelector('.banner__wrap');
    if (!wrap) {
      finish();
      return;
    }
    clearTimeout(this._dismissTimer);
    this._dismissTimer = setTimeout(finish, 260);
    wrap.addEventListener(
      'transitionend',
      (e) => {
        if (e.target !== wrap || e.propertyName !== 'grid-template-rows') return;
        clearTimeout(this._dismissTimer);
        finish();
      },
      { once: true },
    );
  }

  get _ariaLive() {
    return this.live === 'auto' ? undefined : this.live;
  }

  render() {
    return html`
      <div
        class="banner__wrap ${this._dismissing ? 'is-dismissing' : ''}"
        ?inert=${this._dismissing}
        aria-hidden=${this._dismissing ? 'true' : nothing}
      >
        <div class="banner__inner">
          <div
            class="banner"
            role=${ArcBanner.ROLES[this.variant] ?? 'note'}
            aria-live=${ifDefined(this._ariaLive)}
            part="base banner"
          >
            <span class="banner__icon" aria-hidden="true" part="icon">${getStatusIcon(this.variant)}</span>
            <span class="banner__message" part="message"><slot></slot></span>
            ${
              this.dismissible
                ? html`
              <arc-icon-button name="x" label="Dismiss" variant="ghost" size="sm" @click=${this._dismiss} part="dismiss"></arc-icon-button>
            `
                : ''
            }
          </div>
        </div>
      </div>
    `;
  }
}
