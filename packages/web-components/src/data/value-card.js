import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, int } from '../shared/props.js';

/**
 * Horizontal card with icon and text, for values or features lists.
 *
 * @tag arc-value-card
 * @status stable
 * @prop {string} icon - Icon text displayed beside content
 * @prop {string} heading - Card title
 * @prop {string} description - Card body text
 * @prop {number} headingLevel - ARIA heading level for the card title (1–6, default 3).
 * @slot icon
 * @csspart base - The root element.
 * @csspart card
 * @csspart icon
 * @csspart title
 * @csspart description
 */
export class ArcValueCard extends DeclaredPropsMixin(LitElement) {
  static properties = {
    icon: { type: String },
    heading: { type: String },
    description: { type: String },
    headingLevel: int({
      default: 3,
      min: 1,
      max: 6,
      clamp: 'toRange',
      attribute: 'heading-level',
    }),
    _hasIconSlot: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: flex; flex-direction: column; height: 100%; }

      .card {
        position: relative;
        display: flex;
        align-items: flex-start;
        gap: var(--space-lg);
        padding: var(--space-lg);
        flex: 1;
        --_bdr: var(--border-subtle);
        border: 1px solid color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-lg) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-lg, none);
        transition: border-color var(--transition-base), box-shadow var(--transition-base);
      }

      .card::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--_bdr);
        clip-path: var(--_sq-ring-lg, none);
        transition: background var(--transition-base);
      }

      .card:hover {
        --_bdr: var(--border-bright);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: 0 0 20px rgba(var(--accent-secondary-rgb),0.06);
      }

      .card__icon {
        flex-shrink: 0;
        color: var(--accent-secondary);
        font-size: 24px; /* icon size, not text */
        line-height: var(--glyph-lh);
        padding-top: 2px;
      }

      .card__icon[hidden] {
        display: none;
      }

      .card__text {
        display: flex;
        flex-direction: column;
        gap: var(--space-sm);
      }

      .card__title {
        font-size: var(--body-size);
        font-weight: var(--font-label-weight, 600);
        color: var(--text-primary);
        margin: 0;
      }

      .card__desc {
        color: var(--text-secondary);
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        line-height: var(--body-lh);
        margin: 0;
      }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { icon: '_onIconSlotChange' };

  constructor() {
    super();
    this.icon = '';
    this.heading = '';
    this.description = '';
    this._hasIconSlot = false;
  }

  _onIconSlotChange(e) {
    this._hasIconSlot = e.target
      .assignedNodes({ flatten: true })
      .some((n) => n.nodeType === 1 || (n.nodeType === 3 && n.textContent.trim().length > 0));
  }

  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    const showIcon = Boolean(this.icon || this._hasIconSlot);
    return html`
      <div class="card" part="base card">
        <div class="card__icon" part="icon" aria-hidden="true" ?hidden=${!showIcon}>
          <slot name="icon" @slotchange=${this._onIconSlotChange}>${this.icon}</slot>
        </div>
        <div class="card__text">
          ${
            this.heading
              ? html`<div class="card__title" part="title" role="heading" aria-level=${this.headingLevel}>${this.heading}</div>`
              : ''
          }
          ${this.description ? html`<p class="card__desc" part="description">${this.description}</p>` : ''}
        </div>
      </div>
    `;
  }
}
