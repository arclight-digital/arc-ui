import { LitElement, html, css, nothing } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { tokenStyles } from '../shared-styles.js';
import { statusVars } from '../status-styles.js';
import { getStatusIcon } from '../status-utils.js';
import { DeclaredPropsMixin, flag, oneOf } from '../shared/props.js';

/**
 * Contextual alert banner with five semantic variants and optional dismiss button for delivering
 * timely, prominent feedback to users.
 *
 * @tag arc-alert
 * @status stable
 * @requires arc-icon-button
 * @prop {'info' | 'tip' | 'success' | 'warning' | 'error'} variant - Controls the semantic color palette, the icon, and, through the `ROLES` table, the ARIA role and whether the alert is announced. Use "info" for neutral guidance, "tip" for advice, "success" for confirmations, "warning" for caution states, and "error" for failures or blocking issues.
 * @prop {'auto' | 'off' | 'polite' | 'assertive'} live - Announcement behaviour. `auto` (the default) derives it from `variant`: error and warning are assertive, success is polite, info and tip are not announced at all. Set it explicitly when severity and urgency disagree: an `info` alert injected after a background save wants `polite`, and a `warning` rendered in the initial page probably wants `off`.
 * @prop {boolean} dismissible - When true, renders a close button in the top-right corner. Clicking it hides the alert via `hidden` and fires a cancelable "arc-close" event that parent components can listen to.
 * @prop {string} heading - Optional bold heading rendered above the body slot. Use it for a scannable one-line summary so users can quickly gauge the alert's importance before reading the full message.
 * @prop {'default' | 'compact'} density - Visual density. 'compact' reduces padding and font sizes for inline or space-constrained usage.
 * @fires {CustomEvent<void>} arc-close - Fired when a dismissible alert is closed
 * @slot icon - Replaces the built-in status glyph. Absorbed from arc-callout, whose icon was slottable.
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart alert
 * @csspart icon
 * @csspart heading
 * @csspart content
 * @csspart dismiss
 */
export class ArcAlert extends DeclaredPropsMixin(LitElement) {
  /**
   * Severity → ARIA role. V4-SCOPE §3.2, ratified 2026-08-13.
   *
   * `arc-alert` already implemented role-follows-severity, so most of this is a
   * ratification of what the component did. The exception is `info`, and it is
   * the reason the row needed a decision at all: `info` used to map to
   * `role="status"`, which *is* a polite live region. `arc-callout`'s default
   * variant is `info` and it was a static `role="note"` box, so a naive merge
   * would have upgraded every informational callout on every page into an
   * announcement, landing the regression on the single most common variant.
   *
   * **So `info` is `note` now, and that is a behaviour change for existing
   * `arc-alert` users too**, not only for callout's. The reasoning: `info` is
   * the variant most likely to be static page furniture, and an alert that
   * genuinely needs announcing has two ways to say so: pick a severity that
   * carries one, or set `live`.
   */
  static ROLES = {
    error: 'alert',
    warning: 'alert',
    success: 'status',
    info: 'note',
    tip: 'note',
  };

  static properties = {
    variant: oneOf(['info', 'tip', 'success', 'warning', 'error']),
    /**
     * The escape hatch, and it exists because the heuristic above answers the
     * wrong question. Severity answers "how bad is this"; a live region asks
     * "did this just appear", and no prop can infer that from the markup.
     */
    live: oneOf(['auto', 'off', 'polite', 'assertive']),
    density: oneOf(['default', 'compact']),
    dismissible: flag(false),
    heading: { type: String },
    _dismissing: { state: true },
  };

  static styles = [
    tokenStyles,
    statusVars,
    css`
      /* Lobe inputs on :host: a custom property substitutes its own var()s at
         the element that declares the property, and the shape is declared on
         :host; see shared/tokens.js. */
      :host {
        display: block;
        --lobe-rgb: var(--_status-rgb);
      }

      /* Absorbed from arc-callout: tip renders on the success color ramp. */
      :host([variant="tip"]) {
        --_status-color: var(--color-success);
        --_status-rgb: var(--color-success-rgb);
      }

      .alert__wrap {
        display: grid;
        grid-template-rows: 1fr;
        opacity: 1;
        transform: translateY(0);
        transition:
          grid-template-rows var(--duration-base) var(--ease-in),
          opacity var(--duration-fast) var(--ease-in),
          transform var(--duration-fast) var(--ease-in);
      }

      .alert__wrap.is-dismissing {
        grid-template-rows: 0fr;
        opacity: 0;
        transform: translateY(-4px);
      }

      .alert__inner {
        overflow: hidden;
        min-height: 0;
      }

      .alert {
        position: relative;
        display: flex;
        gap: var(--space-md);
        padding: var(--space-lg);
        border-radius: calc(var(--radius-lg) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-lg, none);
        border: 1px solid color-mix(in srgb, var(--border-subtle) calc(var(--_sq-br, 1) * 100%), transparent);
        background: var(--surface-raised);
        overflow: var(--_sq-overflow, hidden);
      }

      .alert::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--border-subtle);
        clip-path: var(--_sq-ring-lg, none);
      }

      /* Top gradient rule */
      .alert::before {
        content: '';
        position: absolute;
        top: 0;
        inset-inline-start: 0;
        inset-inline-end: 0;
        height: 2px;
        background: var(--lobe-line);
        box-shadow: var(--glow-status);
      }

      .alert__icon-wrap {
        position: relative;
        flex-shrink: 0;
        width: 32px;
        height: 32px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
        font-size: var(--_text-md);
        transition: box-shadow var(--transition-base);
        background: rgba(var(--_status-rgb), 0.08);
        border: 1px solid color-mix(in srgb, rgba(var(--_status-rgb), 0.15) calc(var(--_sq-br, 1) * 100%), transparent);
        color: var(--_status-color);
        box-shadow: 0 0 16px rgba(var(--_status-rgb), 0.1);
      }

      .alert__icon-wrap::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        pointer-events: none;
        background: rgba(var(--_status-rgb), 0.15);
        clip-path: var(--_sq-ring-md, none);
      }

      .alert__body { flex: 1; min-width: 0; }

      .alert__heading {
        font-family: var(--font-body);
        font-weight: var(--font-label-weight, 600);
        font-size: var(--_text-md);
        color: var(--text-primary);
        margin: 0 0 var(--space-xs);
      }

      .alert__content {
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        line-height: var(--body-lh);
        color: var(--text-secondary);
      }

      /* Compact variant */
      :host([density="compact"]) .alert { padding: var(--space-sm) var(--space-md); gap: var(--space-sm); }
      :host([density="compact"]) .alert__icon-wrap { width: 24px; height: 24px; font-size: var(--_text-sm); }
      :host([density="compact"]) .alert__heading { font-size: var(--_text-sm); margin-bottom: 2px; }
      :host([density="compact"]) .alert__content { font-size: var(--_text-xs); }

      @media (prefers-reduced-motion: reduce) {
        .alert__wrap { transition: none; }
      }
    `,
  ];

  constructor() {
    super();
    this.heading = '';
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
    const wrap = this.shadowRoot?.querySelector('.alert__wrap');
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

  /**
   * `aria-live`, or undefined to leave the role's implicit behaviour alone.
   *
   * Emitted only when `live` is not `auto`. In auto mode the role already
   * carries the right implicit politeness: `alert` is assertive, `status` is
   * polite, `note` is neither. Writing it out again would be a second
   * declaration of the same thing that could drift from the first.
   *
   * An explicit value overrides the implicit one in both directions, which is
   * what makes `live="off"` on an `error` work: the role stays `alert`, so the
   * semantics of "this is an error" survive, and only the announcement stops.
   */
  get _ariaLive() {
    return this.live === 'auto' ? undefined : this.live;
  }

  render() {
    return html`
      <div
        class="alert__wrap ${this._dismissing ? 'is-dismissing' : ''}"
        ?inert=${this._dismissing}
        aria-hidden=${this._dismissing ? 'true' : nothing}
      >
        <div class="alert__inner">
          <div
            class="alert"
            role=${ArcAlert.ROLES[this.variant] ?? 'note'}
            aria-live=${ifDefined(this._ariaLive)}
            part="base alert"
          >
            <div class="alert__icon-wrap" aria-hidden="true" part="icon">
              <slot name="icon">${getStatusIcon(this.variant)}</slot>
            </div>
            <div class="alert__body">
              ${this.heading ? html`<p class="alert__heading" part="heading">${this.heading}</p>` : ''}
              <div class="alert__content" part="content"><slot></slot></div>
            </div>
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
