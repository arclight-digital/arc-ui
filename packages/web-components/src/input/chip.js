import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, flag, oneOf } from '../shared/props.js';

/**
 * A toggleable pill-shaped element for filters, tags, or multi-select options, with a selected
 * state highlighted in accent-primary.
 *
 * @tag arc-chip
 * @status stable
 * @requires arc-tag
 * @prop {boolean} selected - Whether the chip is currently selected. Reflected as an attribute and toggled on click or keypress.
 * @prop {boolean} disabled - Disables interaction, reducing opacity to 40% and blocking pointer events.
 * @prop {string} value - Machine-readable identifier for this chip, included in the `arc-change` event detail.
 * @prop {'sm' | 'md' | 'lg'} size - Controls the chip size, forwarded to the inner `arc-tag`.
 * @fires {CustomEvent<{ value: string, selected: boolean }>} arc-change - Fired when the chip selected state changes
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart chip
 */
export class ArcChip extends DeclaredPropsMixin(LitElement) {
  static properties = {
    selected: flag(false),
    disabled: flag(false),
    value: { type: String },
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),
    _inListbox: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: inline-flex;
        cursor: pointer;
        user-select: none;
      }
      :host([disabled]) { pointer-events: none; }

      arc-tag {
        border-radius: var(--radius-control);
        corner-shape: var(--control-corner-shape, round);
        transition: transform var(--transition-fast);
      }

      :host(:not([disabled])) arc-tag:active {
        transform: scale(0.97);
      }

      arc-tag:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
      }
    `,
  ];

  constructor() {
    super();
    this.value = '';
    this._inListbox = false;
  }

  connectedCallback() {
    super.connectedCallback();
    // role="option" is only valid inside a listbox/group ancestor;
    // standalone chips act as toggle buttons instead.
    this._inListbox = !!this.closest('[role="listbox"], [role="group"]');
  }

  /**
   * Forward focus to the interactive chip element.
   *
   * @param {FocusOptions} [options]
   * @returns {void}
   */
  focus(options) {
    const target = this.shadowRoot?.querySelector('[part~="chip"]');
    if (target) target.focus(options);
    else super.focus(options);
  }

  _toggle() {
    if (this.disabled) return;
    this.selected = !this.selected;
    this.dispatchEvent(
      new CustomEvent('arc-change', {
        detail: { value: this.value, selected: this.selected },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _handleKeydown(e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this._toggle();
    }
  }

  render() {
    return html`
      <arc-tag
        variant=${this.selected ? 'primary' : 'default'}
        size=${this.size}
        ?disabled=${this.disabled}
        exportparts="tag: chip, label"
        role=${this._inListbox ? 'option' : 'button'}
        aria-selected=${this._inListbox ? (this.selected ? 'true' : 'false') : nothing}
        aria-pressed=${this._inListbox ? nothing : this.selected ? 'true' : 'false'}
        aria-disabled=${this.disabled ? 'true' : 'false'}
        tabindex=${this.disabled ? '-1' : '0'}
        @click=${this._toggle}
        @keydown=${this._handleKeydown}
        part="base chip"
      >
        <slot></slot>
      </arc-tag>
    `;
  }
}
