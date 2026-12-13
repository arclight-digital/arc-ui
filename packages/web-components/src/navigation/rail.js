import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, flag, list } from '../shared/props.js';

/**
 * Ultra-narrow icon-only vertical navigation like VS Code's activity bar. Icons use text-muted at
 * rest, accent-primary glow on active. Expands on hover.
 *
 * @tag arc-rail
 * @status stable
 * @requires arc-icon
 * @prop {Array<{icon: string, label: string, value: string}>} items - Array of navigation items, each with an icon name, text label, and value identifier.
 * @prop {string} value - The value of the currently active item. Controls which icon receives the accent glow.
 * @prop {boolean} expanded - When true, the Rail widens to show text labels beside each icon. Can be toggled on hover or set permanently.
 * @prop {string} label - Accessible name for the rail navigation landmark.
 * @fires {CustomEvent<{ value: string }>} arc-change - Fired when an item is selected with detail: { value }.
 * @slot - Default content.
 * @csspart base
 * @csspart item
 */
export class ArcRail extends DeclaredPropsMixin(LitElement) {
  static properties = {
    items: list(),
    value: { type: String, reflect: true },
    expanded: flag(false),
    label: { type: String },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
      }

      .rail {
        display: flex;
        flex-direction: column;
        align-items: center;
        width: 48px;
        background: var(--surface-primary);
        border-inline-end: 1px solid var(--divider);
        height: 100%;
        padding: var(--space-sm) var(--space-xs);
        gap: var(--space-xs);
        transition: width var(--duration-base) var(--ease-out-expo);
        overflow: hidden;
      }

      :host([expanded]) .rail {
        width: 200px;
        align-items: stretch;
        padding-inline: var(--space-sm);
      }

      .rail__btn {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: var(--space-sm);
        width: 36px;
        height: 36px;
        padding: 0;
        border: 1px solid transparent;
        border-radius: var(--radius-md);
        background: transparent;
        color: var(--text-muted);
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        font-weight: var(--field-weight, 400);
        text-align: start;
        cursor: pointer;
        white-space: nowrap;
        overflow: hidden;
        transition:
          color var(--transition-fast),
          background var(--transition-fast),
          border-color var(--transition-fast),
          box-shadow var(--transition-fast);
      }

      :host([expanded]) .rail__btn {
        width: 100%;
        justify-content: flex-start;
        padding-inline: var(--space-sm);
      }

      .rail__btn:hover {
        color: var(--text-primary);
        background: var(--surface-hover);
      }

      .rail__btn:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
      }

      .rail__btn.is-active {
        color: var(--interactive);
        background: var(--accent-primary-subtle);
        border-color: rgba(var(--interactive-rgb), 0.25);
        filter: drop-shadow(0 0 8px rgba(var(--interactive-rgb), 0.2));
      }

      .rail__btn arc-icon {
        flex-shrink: 0;
      }

      .rail__label {
        overflow: hidden;
        text-overflow: ellipsis;
      }
    `,
  ];

  constructor() {
    super();
    this.items = [];
    this.value = '';
    this.label = 'Rail navigation';
  }

  _select(val) {
    this.value = val;
    this.dispatchEvent(
      new CustomEvent('arc-change', {
        detail: { value: this.value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  render() {
    return html`
      <nav class="rail" part="base" aria-label=${this.label}>
        ${this.items.map((item) => {
          const active = this.value === item.value;
          return html`
            <button
              type="button"
              class="rail__btn ${active ? 'is-active' : ''}"
              part="item"
              aria-label=${this.expanded ? nothing : item.label || ''}
              title=${this.expanded ? nothing : item.label || nothing}
              aria-current=${active ? 'page' : nothing}
              @click=${() => this._select(item.value)}
            >
              <arc-icon name=${item.icon || ''} size="sm" aria-hidden="true"></arc-icon>
              ${this.expanded ? html`<span class="rail__label">${item.label || ''}</span>` : ''}
            </button>
          `;
        })}
        <slot></slot>
      </nav>
    `;
  }
}
