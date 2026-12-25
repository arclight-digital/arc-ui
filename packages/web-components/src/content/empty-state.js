import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, flag } from '../shared/props.js';

/**
 * Placeholder for empty lists or search results.
 *
 * @tag arc-empty-state
 * @status stable
 * @prop {string} heading - Main heading text displayed below the icon
 * @prop {string} description - Supporting text displayed below the heading, max-width 360px
 * @prop {boolean} announce - Makes the empty state a polite live region (`role="status"`), so a screen reader reads it when it appears, as for "No results" after a search the user just ran. Off by default: an empty list on page load is not news, and a live region reads out everything that changes inside it.
 * @slot icon
 * @slot actions
 * @csspart base - The root element.
 * @csspart container
 * @csspart icon
 * @csspart heading
 * @csspart description
 * @csspart actions
 */
export class ArcEmptyState extends DeclaredPropsMixin(LitElement) {
  static properties = {
    heading: { type: String },
    description: { type: String },
    announce: flag(false),
    _hasIcon: { state: true },
    _hasActions: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }

      .empty {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        padding: var(--space-2xl) var(--space-xl);
        border: 1px dashed var(--border-default);
        border-radius: var(--radius-lg);
        background:
          radial-gradient(ellipse at 50% 0%, rgba(var(--accent-primary-rgb), 0.045), rgba(var(--accent-primary-rgb), 0) 65%),
          var(--surface-raised);
      }

      .empty__icon {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 56px;
        height: 56px;
        margin-bottom: var(--space-lg);
        border-radius: calc(var(--radius-lg) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-lg, none);
        background: var(--surface-overlay);
        border: 1px solid color-mix(in srgb, var(--border-subtle) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: 0 0 24px rgba(var(--accent-primary-rgb), 0.08);
        color: var(--text-muted);
      }

      .empty__icon::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--border-subtle);
        clip-path: var(--_sq-ring-lg, none);
      }

      .empty__icon--empty {
        display: none;
      }

      .empty__heading {
        margin: 0 0 var(--space-xs);
        font-family: var(--font-body);
        font-size: var(--heading-size);
        font-weight: var(--heading-weight);
        color: var(--text-primary);
      }

      .empty__desc {
        margin: 0;
        font-family: var(--font-body);
        font-size: var(--body-size);
        line-height: var(--body-lh);
        color: var(--text-muted);
        max-width: 360px;
      }

      .empty__actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: var(--space-sm);
        margin-top: var(--space-lg);
      }

      .empty__actions--empty {
        display: none;
      }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { icon: '_onIconSlotChange', actions: '_onActionsSlotChange' };

  constructor() {
    super();
    this.heading = '';
    this.description = '';
    this._hasIcon = false;
    this._hasActions = false;
  }

  _hasSlotContent(slot) {
    return slot
      .assignedNodes({ flatten: true })
      .some((n) => n.nodeType === 1 || (n.nodeType === 3 && n.textContent.trim().length > 0));
  }

  _onIconSlotChange(e) {
    this._hasIcon = this._hasSlotContent(e.target);
  }

  _onActionsSlotChange(e) {
    this._hasActions = this._hasSlotContent(e.target);
  }

  /** The slotchange DSD swallows. See shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  /**
   * A live region only on request. It used to be unconditional, so a countdown
   * inside the empty state was read out on every tick (finding #123).
   */
  render() {
    return html`
      <div class="empty" part="base container" role=${this.announce ? 'status' : nothing}>
        <div class="empty__icon ${this._hasIcon ? '' : 'empty__icon--empty'}" part="icon" aria-hidden="true">
          <slot name="icon" @slotchange=${this._onIconSlotChange}></slot>
        </div>
        ${this.heading ? html`<h3 class="empty__heading" part="heading">${this.heading}</h3>` : ''}
        ${this.description ? html`<p class="empty__desc" part="description">${this.description}</p>` : ''}
        <div class="empty__actions ${this._hasActions ? '' : 'empty__actions--empty'}" part="actions">
          <slot name="actions" @slotchange=${this._onActionsSlotChange}></slot>
        </div>
      </div>
    `;
  }
}
