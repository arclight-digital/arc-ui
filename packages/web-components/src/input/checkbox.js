import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { FormControlMixin } from '../shared/form-control-mixin.js';
import { DeclaredPropsMixin, flag, oneOf } from '../shared/props.js';

/**
 * Multi-select form control supporting checked, indeterminate, and disabled states. Ideal for
 * preferences, bulk-selection patterns, and consent forms where users need to toggle one or more
 * independent options.
 *
 * @tag arc-checkbox
 * @status stable
 * @prop {boolean} checked - Controls whether the checkbox is in its checked (selected) state. When true, a checkmark icon is rendered inside the box. Bind to this property for two-way state management in frameworks that support it.
 * @prop {boolean} indeterminate - When true, displays a horizontal dash instead of a checkmark, representing a mixed or partially-selected state. Commonly used on a parent "select all" checkbox when only some children are checked. Clicking an indeterminate checkbox resolves it to fully checked.
 * @prop {boolean} disabled - Prevents all pointer and keyboard interaction and applies a dimmed visual treatment. Use this for options that are unavailable due to unmet prerequisites. Pair with a tooltip or helper text to explain why the option is locked.
 * @prop {string} label - Visible text rendered beside the checkbox. Clicking the label toggles the checkbox, matching native HTML behavior. Keep labels short, affirmative, and action-oriented for the best readability.
 * @prop {'sm' | 'md' | 'lg'} size - Controls the checkbox size.
 * @prop {string} name - The form field name submitted when the checkbox lives inside a <form>. Required for native form submission and useful for serializing checkbox group values on the server.
 * @prop {string} value - The value sent with the form when the checkbox is checked. Defaults to "on" if omitted, matching native checkbox behavior. Set explicit values when multiple checkboxes share the same name to distinguish them in the submitted data.
 * @fires {CustomEvent<{ checked: boolean }>} arc-change - Fired when the checked state changes
 * @slot none
 * @csspart base - The root element.
 * @csspart checkbox
 * @csspart box
 * @csspart label
 */
export class ArcCheckbox extends DeclaredPropsMixin(FormControlMixin(LitElement)) {
  static properties = {
    checked: flag(false),
    indeterminate: flag(false),
    // NOT flag(): a form-associated custom element whose `disabled` content
    // attribute is merely *present* is "actually disabled" per the HTML spec,
    // so the platform calls formDisabledCallback(true) and the mixin sets the
    // property back. `disabled="false"` is a disabled control here for exactly
    // the reason it is on a native <input>. Native semantics win; see
    // shared/props.js.
    disabled: { type: Boolean, reflect: true },
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),

    label: { type: String },
    name: { type: String, reflect: true },
    value: { type: String },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: inline-flex; }
      :host([disabled]) { pointer-events: none; opacity: 0.5; }

      .checkbox {
        display: inline-flex;
        align-items: center;
        gap: var(--space-sm);
        cursor: pointer;
        min-height: var(--touch-min);
      }

      .checkbox__box {
        position: relative;
        width: 18px;
        height: 18px;
        --_bdr: var(--border-bright);
        border-radius: calc(var(--radius-sm) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-sm, none);
        border: 1px solid color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        background: var(--surface-primary);
        transition: background var(--transition-fast), border-color var(--transition-fast), box-shadow var(--transition-fast);
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .checkbox__box::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        pointer-events: none;
        background: var(--_bdr);
        clip-path: var(--_sq-ring-sm, none);
        transition: background var(--transition-fast);
      }

      .checkbox__box:hover {
        --_bdr: var(--text-muted);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: 0 0 8px rgba(var(--interactive-rgb), 0.1);
      }

      :host([checked]) .checkbox__box,
      :host([indeterminate]) .checkbox__box {
        --_bdr: var(--interactive);
        background: var(--interactive);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--glow-sm);
      }

      :host(:has(.checkbox:focus-visible)) { filter: var(--_sq-focus-filter, none); }

      @keyframes check-pop {
        0%   { transform: scale(0.5); opacity: 0; }
        70%  { transform: scale(1.15); opacity: 1; }
        100% { transform: scale(1); }
      }

      .checkbox__icon {
        position: absolute;
        width: 12px;
        height: 12px;
        fill: none;
        stroke: var(--on-accent);
        stroke-width: 2.5;
        stroke-linecap: round;
        stroke-linejoin: round;
        opacity: 0;
        transform: scale(0.5);
        transition: opacity var(--transition-fast), transform var(--transition-fast);
      }

      :host([checked]:not([indeterminate])) .checkbox__icon--check,
      :host([indeterminate]) .checkbox__icon--dash {
        opacity: 1;
        transform: scale(1);
        animation: check-pop 200ms var(--ease-out-expo);
      }

      .checkbox__label {
        font-family: var(--font-body);
        font-size: var(--body-size);
        font-weight: var(--field-weight, 400);
        color: var(--text-muted);
        user-select: none;
      }

      /* Sizes */
      :host([size="sm"]) .checkbox__box { width: 14px; height: 14px; }
      :host([size="sm"]) .checkbox__icon { width: 10px; height: 10px; }
      :host([size="sm"]) .checkbox__label { font-size: var(--_text-sm); }
      :host([size="lg"]) .checkbox__box { width: 22px; height: 22px; }
      :host([size="lg"]) .checkbox__icon { width: 14px; height: 14px; }
      :host([size="lg"]) .checkbox__label { font-size: var(--_text-md); }

      .checkbox__box:focus-visible {
        outline: 2px solid transparent;
        outline-offset: 2px;
        box-shadow: var(--interactive-focus);
      }

      @media (forced-colors: active) {
        .checkbox__box {
          border-color: CanvasText;
        }
        :host([checked]) .checkbox__box,
        :host([indeterminate]) .checkbox__box {
          background: Highlight;
          border-color: Highlight;
          forced-color-adjust: none;
        }
        .checkbox__icon {
          stroke: HighlightText;
        }
      }
    `,
  ];

  constructor() {
    super();
    this.disabled = false;
    this.label = '';
    this.name = '';
    this.value = '';
  }

  _formValue() {
    return this.checked ? this.value || 'on' : null;
  }

  _formResetState() {
    return { checked: this.checked, indeterminate: this.indeterminate };
  }

  _applyFormState(state) {
    this.checked = Boolean(state.checked);
    this.indeterminate = Boolean(state.indeterminate);
  }

  _toggle() {
    if (this.disabled || this.readonly) return;
    if (this.indeterminate) {
      this.indeterminate = false;
      this.checked = true;
    } else {
      this.checked = !this.checked;
    }
    this._updateFormValue();
    this.dispatchEvent(
      new CustomEvent('arc-change', {
        detail: { value: this.checked, checked: this.checked },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _onLabelClick() {
    if (this.disabled || this.readonly) return;
    this.shadowRoot?.querySelector('.checkbox__box')?.focus();
    this._toggle();
  }

  _handleKeydown(e) {
    if (e.key === ' ') {
      e.preventDefault();
      this._toggle();
    }
  }

  render() {
    return html`
      <label class="checkbox" @click=${this._onLabelClick} part="base checkbox">
        <div
          class="checkbox__box"
          role="checkbox"
          aria-checked=${this.indeterminate ? 'mixed' : this.checked ? 'true' : 'false'}
          aria-label=${this.label || nothing}
          tabindex=${this.disabled ? '-1' : '0'}
          @keydown=${this._handleKeydown}
          part="box"
        >
          <svg class="checkbox__icon checkbox__icon--check" viewBox="0 0 12 12">
            <polyline points="2.5,6 5,8.5 9.5,3.5"></polyline>
          </svg>
          <svg class="checkbox__icon checkbox__icon--dash" viewBox="0 0 12 12">
            <line x1="3" y1="6" x2="9" y2="6"></line>
          </svg>
        </div>
        ${this.label ? html`<span class="checkbox__label" part="label">${this.label}</span>` : ''}
      </label>
    `;
  }
}
