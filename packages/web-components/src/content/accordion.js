import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, flag } from '../shared/props.js';

/**
 * Expandable content sections with smooth height animations. Ideal for FAQs, settings panels, and
 * any UI that benefits from progressive disclosure.
 *
 * @tag arc-accordion
 * @status stable
 * @child arc-accordion-item
 * @requires arc-accordion-item
 * @prop {boolean} multiple - When true, allows multiple accordion panels to be open simultaneously. When false (default), opening one panel closes any other open panel.
 * @slot - `arc-accordion-item` elements. Read as data: the component renders its own copy of each, and the elements you author stay hidden. Target the rendered copy, by role and text, in tests.
 * @csspart base - The root element.
 * @csspart accordion
 */
export class ArcAccordion extends DeclaredPropsMixin(LitElement) {
  static properties = {
    multiple: flag(false),
    _items: { state: true },
    _openItems: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }

      .accordion {
        display: flex;
        flex-direction: column;
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-lg);
        overflow: hidden;
      }

      .accordion__item {
        background: var(--surface-raised);
        position: relative;
      }

      .accordion__item + .accordion__item::before {
        content: '';
        position: absolute;
        top: 0;
        inset-inline-start: var(--space-md);
        inset-inline-end: var(--space-md);
        height: 1px;
        background: var(--divider-glow);
        opacity: 0.4;
      }

      .accordion__trigger {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-md);
        width: 100%;
        padding: var(--space-lg);
        cursor: pointer;
        font-family: var(--font-body);
        font-size: var(--_text-md);
        font-weight: var(--font-label-weight, 600);
        color: var(--text-primary);
        background: none;
        border: none;
        text-align: start;
        transition: background var(--transition-fast), box-shadow var(--transition-fast), transform var(--duration-fast) var(--ease-out);
        min-height: var(--touch-min);
      }

      .accordion__trigger:hover {
        background: var(--surface-overlay);
        box-shadow: var(--interactive-hover);
      }
      .accordion__trigger:active { transform: scale(0.98); }
      .accordion__trigger[aria-expanded="true"] { background: var(--surface-overlay); }
      .accordion__trigger:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus-inset);
        background: var(--surface-overlay);
      }

      .accordion__chevron {
        color: var(--text-muted);
        width: 18px;
        height: 18px;
        transition: transform var(--duration-base) var(--ease-out);
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      .accordion__trigger[aria-expanded="true"] .accordion__chevron {
        transform: rotate(180deg);
      }

      .accordion__content {
        display: grid;
        grid-template-rows: 0fr;
        visibility: hidden;
        transition:
          grid-template-rows var(--transition-slow),
          visibility 0s linear var(--transition-slow);
      }
      .accordion__content.is-open {
        grid-template-rows: 1fr;
        visibility: visible;
        transition:
          grid-template-rows var(--transition-slow),
          visibility 0s;
      }

      .accordion__body { overflow: hidden; }

      .accordion__body p {
        color: var(--text-secondary);
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        line-height: var(--body-lh);
        padding: var(--space-md);
        margin: 0;
      }

      .accordion__slot-host { display: none; }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_onSlotChange' };

  constructor() {
    super();
    this._items = [];
    this._openItems = new Set();
  }

  _onSlotChange(e) {
    this._items = e.target
      .assignedElements({ flatten: true })
      .filter((el) => el.tagName === 'ARC-ACCORDION-ITEM');
    // Prune open references to items that were removed from the slot.
    if (this._openItems.size > 0) {
      const live = new Set(this._items);
      const next = new Set([...this._openItems].filter((item) => live.has(item)));
      if (next.size !== this._openItems.size) this._openItems = next;
    }
  }

  _toggle(item) {
    const next = new Set(this._openItems);
    if (next.has(item)) {
      next.delete(item);
    } else {
      if (!this.multiple) next.clear();
      next.add(item);
    }
    this._openItems = next;
  }

  /** The slotchange DSD swallows. See shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    return html`
      <div class="accordion__slot-host">
        <slot @slotchange=${this._onSlotChange}></slot>
      </div>
      <div class="accordion" part="base accordion">
        ${this._items.map((item, i) => {
          const isOpen = this._openItems.has(item);
          return html`
            <div class="accordion__item">
              <button
                type="button"
                class="accordion__trigger"
                id="accordion-trigger-${i}"
                aria-expanded=${isOpen ? 'true' : 'false'}
                aria-controls="accordion-panel-${i}"
                @click=${() => this._toggle(item)}
              >
                <span>${item.question}</span>
                <svg class="accordion__chevron" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </button>
              <div
                class="accordion__content ${isOpen ? 'is-open' : ''}"
                id="accordion-panel-${i}"
                role="region"
                aria-labelledby="accordion-trigger-${i}"
                ?inert=${!isOpen}
                aria-hidden=${isOpen ? 'false' : 'true'}
              >
                <div class="accordion__body">
                  <p>${item.answer}</p>
                </div>
              </div>
            </div>
          `;
        })}
      </div>
    `;
  }
}
