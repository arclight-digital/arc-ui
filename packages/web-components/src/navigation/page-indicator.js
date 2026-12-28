import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, flag, int } from '../shared/props.js';

/**
 * Dot-based position indicator for page-level navigation or onboarding flows. Active dot fills
 * with accent-primary and scales up.
 *
 * @tag arc-page-indicator
 * @status stable
 * @prop {number} count - Total number of dots to display.
 * @prop {number} value - Zero-based index of the active dot.
 * @prop {boolean} clickable - When true, dots become interactive tap targets that dispatch arc-change on click.
 * @prop {string} label - Accessible label for the page indicator.
 * @fires {CustomEvent<{ value: number }>} arc-change - Fired when a dot is clicked (clickable mode only) with detail: { value }.
 * @slot none
 * @csspart base
 * @csspart dot
 */
export class ArcPageIndicator extends DeclaredPropsMixin(LitElement) {
  static properties = {
    count: int({ default: 0, min: 0, clamp: 'toRange' }),
    value: int({ default: 0, min: 0, max: '_maxIndex', clamp: 'toRange', reflect: true }),
    clickable: flag(false),
    label: { type: String },
  };

  get _maxIndex() {
    return Math.max(0, (this.count || 0) - 1);
  }

  static styles = [
    tokenStyles,
    css`
      :host {
        display: inline-flex;
      }

      .page-indicator {
        display: flex;
        align-items: center;
        gap: var(--space-sm);
      }

      :host([clickable]) .page-indicator {
        gap: 2px;
      }

      .page-indicator__dot {
        display: block;
        width: 8px;
        height: 8px;
        border-radius: var(--radius-full);
        corner-shape: round;
        background: var(--border-default);
        transition: width var(--transition-base), height var(--transition-base), background var(--transition-base), box-shadow var(--transition-base);
      }

      .page-indicator__dot.is-active {
        width: 10px;
        height: 10px;
        background: var(--interactive);
        box-shadow: 0 0 8px rgba(var(--interactive-rgb), 0.4);
      }

      .page-indicator__btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 24px;
        min-height: 24px;
        padding: 0;
        border: none;
        border-radius: var(--radius-full);
        corner-shape: round;
        background: transparent;
        cursor: pointer;
      }

      .page-indicator__btn::after {
        content: '';
        width: 8px;
        height: 8px;
        border-radius: var(--radius-full);
        corner-shape: round;
        background: var(--border-default);
        transition: width var(--transition-base), height var(--transition-base), background var(--transition-base), box-shadow var(--transition-base);
      }

      .page-indicator__btn:hover::after {
        background: var(--text-muted);
      }

      .page-indicator__btn.is-active::after {
        width: 10px;
        height: 10px;
        background: var(--interactive);
        box-shadow: 0 0 8px rgba(var(--interactive-rgb), 0.4);
      }

      .page-indicator__btn:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
      }
    `,
  ];

  constructor() {
    super();
    this.label = 'Page indicator';
  }

  willUpdate(changed) {
    if (changed.has('count') && this.value > this._maxIndex) {
      this.value = this._maxIndex;
    }
  }

  _select(index) {
    if (!this.clickable || index < 0 || index >= this.count) return;
    if (index === this.value) return;
    this.value = index;
    this.dispatchEvent(
      new CustomEvent('arc-change', {
        detail: { value: this.value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _onKeyDown(e) {
    if (!this.clickable || this.count <= 0) return;
    const isRtl =
      typeof getComputedStyle === 'function' && getComputedStyle(this).direction === 'rtl';
    let next = this.value;
    if (e.key === 'ArrowRight') next = (this.value + (isRtl ? -1 : 1) + this.count) % this.count;
    else if (e.key === 'ArrowLeft')
      next = (this.value + (isRtl ? 1 : -1) + this.count) % this.count;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = this.count - 1;
    else return;

    e.preventDefault();
    this._select(next);
    this.updateComplete.then(() => {
      const buttons = this.shadowRoot?.querySelectorAll('.page-indicator__btn');
      buttons?.[next]?.focus();
    });
  }

  render() {
    const dots = [];
    for (let i = 0; i < this.count; i++) {
      dots.push(i);
    }

    if (!this.clickable) {
      const statusLabel =
        this.count > 0 ? `${this.label}: Page ${this.value + 1} of ${this.count}` : this.label;
      return html`
        <div class="page-indicator" part="base" role="img" aria-label=${statusLabel}>
          ${dots.map(
            (i) => html`
              <span
                class="page-indicator__dot ${this.value === i ? 'is-active' : ''}"
                part="dot"
                aria-hidden="true"
              ></span>
            `,
          )}
        </div>
      `;
    }

    return html`
      <div
        class="page-indicator"
        part="base"
        role="tablist"
        aria-label=${this.label}
        @keydown=${this._onKeyDown}
      >
        ${dots.map(
          (i) => html`
          <button
            type="button"
            class="page-indicator__btn ${this.value === i ? 'is-active' : ''}"
            part="dot"
            role="tab"
            aria-selected=${this.value === i ? 'true' : 'false'}
            tabindex=${this.value === i ? '0' : '-1'}
            aria-label="Page ${i + 1} of ${this.count}"
            @click=${() => this._select(i)}
          ></button>
        `,
        )}
      </div>
    `;
  }
}
