import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, flag } from '../shared/props.js';

/**
 * Expandable content sections with symmetric height and fade animations. Ideal for FAQs, settings
 * panels, and any UI that benefits from progressive disclosure.
 *
 * @tag arc-accordion
 * @status stable
 * @child arc-accordion-item
 * @requires arc-accordion-item
 * @prop {boolean} multiple - When true, allows multiple accordion panels to be open simultaneously. When false (default), opening one panel closes any other open panel.
 * @fires {CustomEvent<{ index: number, open: boolean }>} arc-toggle - Fired when the user expands or collapses an item.
 * @slot - `arc-accordion-item` elements. Read as data: the component renders its own copy of each, and the elements you author stay hidden. Target the rendered copy, by role and text, in tests.
 * @csspart base - The root element.
 * @csspart accordion
 * @csspart item
 * @csspart trigger
 * @csspart chevron
 * @csspart body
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
        position: relative;
        display: flex;
        flex-direction: column;
        border: 1px solid color-mix(in srgb, var(--border-subtle) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-lg) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-lg, none);
        overflow: var(--_sq-overflow, hidden);
        transition: border-color var(--transition-fast);
      }

      .accordion::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--border-subtle);
        clip-path: var(--_sq-ring-lg, none);
      }

      .accordion__item {
        background: var(--surface-raised);
        position: relative;
      }

      .accordion__item.is-disabled {
        opacity: 0.5;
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
        padding: var(--space-md) var(--space-lg);
        cursor: pointer;
        font-family: var(--font-body);
        font-size: var(--_text-md);
        font-weight: var(--font-label-weight, 600);
        color: var(--text-primary);
        background: none;
        border: none;
        text-align: start;
        transition:
          background var(--transition-fast),
          box-shadow var(--transition-fast),
          color var(--transition-fast);
        min-height: var(--touch-min);
      }

      .accordion__trigger:disabled {
        cursor: not-allowed;
      }

      .accordion__trigger:hover:not(:disabled) {
        background: var(--surface-overlay);
        box-shadow: var(--interactive-hover);
      }
      .accordion__trigger:active:not(:disabled) { background: var(--surface-hover); }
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
        transition:
          transform var(--duration-base) var(--ease-out),
          color var(--transition-fast);
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      .accordion__trigger:hover:not(:disabled) .accordion__chevron {
        color: var(--text-primary);
      }

      .accordion__trigger[aria-expanded="true"] .accordion__chevron {
        transform: rotate(180deg);
        color: var(--interactive);
      }

      .accordion__content {
        display: grid;
        grid-template-rows: 0fr;
        visibility: hidden;
        transition:
          grid-template-rows var(--duration-base) var(--ease-in),
          visibility 0s linear var(--duration-base);
      }
      .accordion__content.is-open {
        grid-template-rows: 1fr;
        visibility: visible;
        transition:
          grid-template-rows var(--duration-slow) var(--ease-out),
          visibility 0s;
      }

      .accordion__body {
        overflow: hidden;
        position: relative;
      }

      .accordion__body::before {
        content: '';
        position: absolute;
        top: 0;
        inset-inline: var(--space-md);
        height: 1px;
        background: var(--divider-glow);
        opacity: 0;
        transition: opacity var(--duration-fast) var(--ease-in);
        pointer-events: none;
      }

      .accordion__content.is-open .accordion__body::before {
        opacity: 0.35;
        transition: opacity var(--duration-base) var(--ease-out);
      }

      .accordion__body p {
        color: var(--text-secondary);
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        line-height: var(--body-lh);
        padding: var(--space-md) var(--space-lg) var(--space-lg);
        margin: 0;
        opacity: 0;
        transform: translateY(-4px);
        transition:
          opacity var(--duration-fast) var(--ease-in),
          transform var(--duration-base) var(--ease-in);
      }

      .accordion__content.is-open .accordion__body p {
        opacity: 1;
        transform: translateY(0);
        transition:
          opacity var(--duration-base) var(--ease-out) 60ms,
          transform var(--duration-slow) var(--ease-out);
      }

      .accordion__slot-host { display: none; }

      @media (prefers-reduced-motion: reduce) {
        .accordion,
        .accordion__trigger,
        .accordion__chevron,
        .accordion__content,
        .accordion__body::before,
        .accordion__body p {
          transition: none;
        }
      }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_onSlotChange' };

  constructor() {
    super();
    this._items = [];
    this._openItems = new Set();
    this._seenItems = new WeakSet();
  }

  _onSlotChange(e) {
    this._items = e.target
      .assignedElements({ flatten: true })
      .filter((el) => el.tagName === 'ARC-ACCORDION-ITEM');
    const live = new Set(this._items);
    const next = new Set([...this._openItems].filter((item) => live.has(item) && !item.disabled));
    let changed = next.size !== this._openItems.size;
    for (const item of this._items) {
      if (!this._seenItems.has(item)) {
        this._seenItems.add(item);
        if (item.open && !item.disabled) {
          if (!this.multiple) next.clear();
          next.add(item);
          changed = true;
        }
      }
    }
    if (changed) this._openItems = next;
  }

  _toggle(item, index) {
    if (item.disabled) return;
    const next = new Set(this._openItems);
    const willOpen = !next.has(item);
    if (willOpen) {
      if (!this.multiple) next.clear();
      next.add(item);
    } else {
      next.delete(item);
    }
    this._openItems = next;
    this.dispatchEvent(
      new CustomEvent('arc-toggle', {
        detail: { index, open: willOpen },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _onTriggerKeydown(e, index) {
    const triggers = [...this.shadowRoot.querySelectorAll('.accordion__trigger')];
    const enabled = triggers.map((btn, i) => (btn.disabled ? -1 : i)).filter((i) => i !== -1);
    if (enabled.length === 0) return;
    const pos = enabled.indexOf(index);
    let target = -1;
    if (e.key === 'ArrowDown') target = enabled[(pos + 1) % enabled.length];
    else if (e.key === 'ArrowUp') target = enabled[(pos - 1 + enabled.length) % enabled.length];
    else if (e.key === 'Home') target = enabled[0];
    else if (e.key === 'End') target = enabled[enabled.length - 1];
    if (target !== -1) {
      e.preventDefault();
      triggers[target]?.focus();
    }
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
          const isOpen = !item.disabled && this._openItems.has(item);
          return html`
            <div class="accordion__item ${item.disabled ? 'is-disabled' : ''}" part="item">
              <button
                type="button"
                class="accordion__trigger"
                part="trigger"
                id="accordion-trigger-${i}"
                ?disabled=${item.disabled}
                aria-expanded=${isOpen ? 'true' : 'false'}
                aria-controls="accordion-panel-${i}"
                @click=${() => this._toggle(item, i)}
                @keydown=${(e) => this._onTriggerKeydown(e, i)}
              >
                <span>${item.question}</span>
                <svg class="accordion__chevron" part="chevron" viewBox="0 0 16 16" fill="none" aria-hidden="true">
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
                <div class="accordion__body" part="body">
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
