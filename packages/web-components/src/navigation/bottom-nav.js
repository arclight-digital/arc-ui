import { LitElement, html, css, nothing } from 'lit';
import { DeclaredPropsMixin, list } from '../shared/props.js';
import { tokenStyles } from '../shared-styles.js';

/**
 * Mobile bottom bar with icon + label items. Active item gets accent-primary glow underline with
 * surface-overlay background and backdrop blur.
 *
 * @tag arc-bottom-nav
 * @status stable
 * @requires arc-icon
 * @prop {Array<{label: string, icon?: string, value: string, disabled?: boolean}>} items - Array of navigation items, each with a label, icon name, and value identifier.
 * @prop {string} value - The value of the currently active item. Controls which item is highlighted.
 * @prop {string} label - Accessible name for the bottom navigation landmark.
 * @fires {CustomEvent<{ value: string }>} arc-change - Fired when an item is tapped with detail: { value }.
 * @slot none
 * @csspart base
 * @csspart item
 * @csspart icon
 * @csspart label
 */
export class ArcBottomNav extends DeclaredPropsMixin(LitElement) {
  static properties = {
    items: list(),
    value: { type: String, reflect: true },
    label: { type: String },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: contents;
      }

      .bottom-nav {
        position: fixed;
        bottom: 0;
        inset-inline-start: 0;
        inset-inline-end: 0;
        z-index: var(--z-sticky);
        display: flex;
        background: var(--surface-overlay);
        backdrop-filter: blur(12px);
        border-top: 1px solid var(--divider);
        padding-top: var(--space-xs);
        padding-inline: 0;
        padding-bottom: max(var(--space-xs), env(safe-area-inset-bottom, 0px));
      }

      .bottom-nav__item {
        position: relative;
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2px;
        padding: var(--space-xs) var(--space-xs) calc(var(--space-xs) + 4px);
        cursor: pointer;
        color: var(--text-muted);
        transition: color var(--transition-fast);
        background: none;
        border: none;
        font: inherit;
        font-size: var(--label-inline-size);
      }

      .bottom-nav__item:hover:not(:disabled) {
        color: var(--text-primary);
      }

      .bottom-nav__item:active:not(:disabled) .bottom-nav__icon {
        transform: scale(0.92);
      }

      .bottom-nav__item:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }

      .bottom-nav__item:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
        border-radius: var(--radius-sm);
      }

      .bottom-nav__item.is-active {
        color: var(--interactive);
      }

      .bottom-nav__item::after {
        content: '';
        position: absolute;
        bottom: 2px;
        inset-inline: 0;
        margin-inline: auto;
        width: 20px;
        height: 2px;
        border-radius: var(--radius-full);
        background: var(--interactive);
        box-shadow: var(--glow-sm);
        opacity: 0;
        transform: scaleX(0.4);
        transition:
          opacity var(--duration-base) var(--ease-out),
          transform var(--duration-base) var(--ease-out);
      }

      .bottom-nav__item.is-active::after {
        opacity: 1;
        transform: scaleX(1);
      }

      .bottom-nav__icon {
        width: 24px;
        height: 24px;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: transform var(--transition-fast);
      }

      .bottom-nav__label {
        font-family: var(--font-body);
      }

      @media (prefers-reduced-motion: reduce) {
        .bottom-nav__item,
        .bottom-nav__item::after,
        .bottom-nav__icon {
          transition: none;
        }
      }
    `,
  ];

  constructor() {
    super();
    this.items = [];
    this.value = '';
    this.label = 'Bottom navigation';
  }

  _select(item) {
    if (item.disabled || item.value === this.value) return;
    this.value = item.value;
    this.dispatchEvent(
      new CustomEvent('arc-change', {
        detail: { value: this.value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _onKeydown(e, index) {
    const btns = [...this.shadowRoot.querySelectorAll('.bottom-nav__item')];
    const enabled = btns.map((b, i) => (b.disabled ? -1 : i)).filter((i) => i !== -1);
    if (enabled.length === 0) return;
    const pos = enabled.indexOf(index);
    let target = -1;
    if (e.key === 'ArrowRight') target = enabled[(pos + 1) % enabled.length];
    else if (e.key === 'ArrowLeft') target = enabled[(pos - 1 + enabled.length) % enabled.length];
    else if (e.key === 'Home') target = enabled[0];
    else if (e.key === 'End') target = enabled[enabled.length - 1];
    if (target !== -1) {
      e.preventDefault();
      btns[target]?.focus();
    }
  }

  render() {
    return html`
      <nav class="bottom-nav" part="base" aria-label=${this.label}>
        ${this.items.map(
          (item, i) => html`
          <button
            type="button"
            class="bottom-nav__item ${this.value === item.value ? 'is-active' : ''}"
            part="item"
            ?disabled=${!!item.disabled}
            @click=${() => this._select(item)}
            @keydown=${(e) => this._onKeydown(e, i)}
            aria-current=${this.value === item.value ? 'page' : nothing}
          >
            <span class="bottom-nav__icon" part="icon">${item.icon ? html`<arc-icon name=${item.icon} size="md"></arc-icon>` : ''}</span>
            <span class="bottom-nav__label" part="label">${item.label}</span>
          </button>
        `,
        )}
      </nav>
    `;
  }
}
