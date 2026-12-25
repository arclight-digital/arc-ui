import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { FormControlMixin } from '../shared/form-control-mixin.js';
import { DeclaredPropsMixin, oneOf, num } from '../shared/props.js';

let numberInputIdCounter = 0;

/**
 * A numeric stepper input with decrement and increment buttons flanking a central text field,
 * supporting min/max clamping, step increments, and keyboard shortcuts.
 *
 * @tag arc-number-input
 * @status stable
 * @prop {number} value - Current numeric value. Reflected as an attribute and updated on user interaction.
 * @prop {number | null} min - Minimum allowed value. The decrement button is disabled when the value reaches this limit.
 * @prop {number | null} max - Maximum allowed value. The increment button is disabled when the value reaches this limit.
 * @prop {number} step - Increment and decrement step size. Arrow keys use this value, Shift+Arrow uses 10x this value.
 * @prop {string} label - Label text displayed above the control in uppercase accent font.
 * @prop {boolean} disabled - Disables interaction, reducing opacity to 40% and blocking pointer events.
 * @prop {boolean} readonly - Prevents value changes from typing, stepper buttons, and arrow keys while keeping the field focusable and its value submitted.
 * @prop {'sm' | 'md' | 'lg'} size - Control size. `md` is the default; `sm` and `lg` scale the field padding.
 * @fires {CustomEvent<{ value: number }>} arc-input - Fired on every edit, including each keystroke while typing. Use for live previews.
 * @fires {CustomEvent<{ value: number }>} arc-change - Fired when the value is committed: blur or Enter after typing, or immediately on a stepper click or arrow key, which are edit and commit in one gesture.
 * @slot none
 * @csspart base - The root element.
 * @csspart wrapper
 * @csspart label
 * @csspart controls
 * @csspart decrement
 * @csspart field
 * @csspart increment
 */
export class ArcNumberInput extends DeclaredPropsMixin(FormControlMixin(LitElement)) {
  static properties = {
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),

    value: { type: Number, reflect: true },
    min: num({ nullable: true }),
    max: num({ nullable: true }),
    step: { type: Number },
    label: { type: String },
    name: { type: String, reflect: true },
    // NOT flag(): a form-associated custom element whose `disabled` content
    // attribute is merely *present* is "actually disabled" per the HTML spec,
    // so the platform calls formDisabledCallback(true) and the mixin sets the
    // property back. `disabled="false"` is a disabled control here for exactly
    // the reason it is on a native <input>. Native semantics win; see
    // shared/props.js.
    disabled: { type: Boolean, reflect: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }
      :host([disabled]) { pointer-events: none; opacity: 0.5; }

      .number-input {
        display: flex;
        flex-direction: column;
        gap: var(--space-xs);
      }

      .number-input__label {
        font-family: var(--font-label);
        font-weight: var(--font-label-weight, 600);
        font-size: var(--label-inline-size);
        letter-spacing: var(--label-inline-spacing);
        text-transform: uppercase;
        color: var(--text-muted);
      }

      .number-input__controls {
        position: relative;
        display: inline-flex;
        align-items: center;
        --_bdr: var(--border-default);
        border: 1px solid color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
        background: var(--surface-primary);
        overflow: var(--_sq-overflow, hidden);
        transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
      }

      .number-input__controls::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--_bdr);
        clip-path: var(--_sq-ring-md, none);
        transition: background var(--transition-fast);
      }

      .number-input__controls:focus-within {
        --_bdr: rgba(var(--interactive-rgb), 0.4);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--interactive-focus);
      }
      :host(:has(.number-input__controls:focus-within)) { filter: var(--_sq-focus-filter, none); }

      .number-input__btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 36px;
        padding: 0;
        background: transparent;
        border: none;
        color: var(--text-muted);
        cursor: pointer;
        font-size: var(--_text-md);
        font-family: var(--font-body);
        font-weight: var(--font-label-weight, 600);
        line-height: var(--glyph-lh);
        transition:
          background var(--transition-fast),
          color var(--transition-fast);
        flex-shrink: 0;
      }

      .number-input__btn:hover:not(:disabled) {
        background: var(--surface-hover);
        color: var(--text-primary);
      }

      .number-input__btn:active:not(:disabled) {
        background: var(--surface-overlay);
      }

      .number-input__btn:disabled {
        color: var(--text-ghost);
        cursor: not-allowed;
      }

      .number-input__btn:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
        z-index: 1;
        position: relative;
      }

      /* The bordered control is a block-level flex child, so it takes the host's
         full width. The field grows to absorb whatever that is, without this
         the buttons and field total 128px and everything past that is empty
         bordered box, which is what any form column wider than 128px produced.
         56px stays the flex basis so the control keeps its natural size when
         the host is sized to content. */
      .number-input__field {
        flex: 1 1 56px;
        /* min-width:0 lets the field shrink, but an input's *intrinsic* width
           still comes from the UA's size=20 default (~215px), and that is what
           the host reports as its min-content. So arc-number-input advertised
           a 287px minimum it did not actually need: in any 1fr grid column or
           flex row it demanded that much and pushed everything around it
           wider, while shrinking happily when given an explicit width.
           Declaring the width makes the advertised minimum match the real one;
           flex-grow still fills whatever space there is. */
        width: 56px;
        min-width: 0;
        text-align: center;
        font-family: var(--font-body);
        font-size: var(--body-size);
        font-weight: var(--field-weight, 400);
        color: var(--text-primary);
        background: transparent;
        border: none;
        border-inline-start: 1px solid var(--divider);
        border-inline-end: 1px solid var(--divider);
        padding: var(--space-sm) var(--space-xs);
        box-sizing: border-box;
        -moz-appearance: textfield;
      }

      /* Sizes. md is the base rule above, so an unrecognized value lands on it. */
      :host([size="sm"]) .number-input__field { padding: var(--space-xs); font-size: var(--_text-sm); }
      :host([size="lg"]) .number-input__field { padding: var(--space-md) var(--space-sm); font-size: var(--_text-md); }

      .number-input__field::-webkit-inner-spin-button,
      .number-input__field::-webkit-outer-spin-button {
        -webkit-appearance: none;
        margin: 0;
      }

      .number-input__field:focus-visible {
        outline: none;
        border-color: var(--interactive);
        box-shadow: var(--interactive-focus);
      }

      @media (prefers-reduced-motion: reduce) {
        .number-input__btn,
        .number-input__controls { transition: none; }
      }
    `,
  ];

  static autoValidates = false;

  constructor() {
    super();
    // Nullable declarations own their own "unset" default; see props.js.
    this.value = 0;
    this.step = 1;
    this.label = '';
    this.name = '';
    this.disabled = false;
    this._fieldId = `arc-number-input-${++numberInputIdCounter}`;
    this._committedValue = this.value;
    this._isTyping = false;
  }

  connectedCallback() {
    super.connectedCallback();
    this._committedValue = this.value;
    this._syncValidity();
  }

  updated(changed) {
    super.updated(changed);
    if (changed.has('value') && !this._isTyping) {
      this._committedValue = this.value;
    }
    if (
      changed.has('value') ||
      changed.has('min') ||
      changed.has('max') ||
      changed.has('required') ||
      changed.has('readonly') ||
      changed.has('disabled')
    ) {
      this._syncValidity();
    }
  }

  _formValue() {
    return this.value == null || !Number.isFinite(this.value) ? null : String(this.value);
  }

  _syncValidity() {
    if (this.readonly || this.disabled) {
      this._setValidity({});
      return;
    }
    if (this.required && this._formValueIsEmpty(this._formValue())) {
      this._setValidity({ valueMissing: true }, 'Please fill out this field.');
      return;
    }
    if (this.min != null && Number.isFinite(this.value) && this.value < this.min) {
      this._setValidity(
        { rangeUnderflow: true },
        `Value must be greater than or equal to ${this.min}.`,
      );
      return;
    }
    if (this.max != null && Number.isFinite(this.value) && this.value > this.max) {
      this._setValidity(
        { rangeOverflow: true },
        `Value must be less than or equal to ${this.max}.`,
      );
      return;
    }
    this._setValidity({});
  }

  get _safeStep() {
    return Number.isFinite(this.step) && this.step > 0 ? this.step : 1;
  }

  get _atMin() {
    return this.min !== undefined && this.min !== null && this.value <= this.min;
  }

  get _atMax() {
    return this.max !== undefined && this.max !== null && this.value >= this.max;
  }

  _clamp(val) {
    let clamped = val;
    if (this.min !== undefined && this.min !== null) clamped = Math.max(this.min, clamped);
    if (this.max !== undefined && this.max !== null) clamped = Math.min(this.max, clamped);
    return clamped;
  }

  _stepAdd(base, delta) {
    const decimals = (n) => {
      const s = String(n);
      if (s.includes('e') || s.includes('E')) {
        const [coeff, exp] = s.toLowerCase().split('e');
        const frac = (coeff.split('.')[1] || '').length;
        return Math.max(0, frac - Number(exp));
      }
      return (s.split('.')[1] || '').length;
    };
    const precision = Math.min(12, Math.max(decimals(base), decimals(delta)));
    const factor = 10 ** precision;
    return Math.round((base + delta) * factor) / factor;
  }

  /**
   * @param {number} newValue
   * @param {{ commit?: boolean }} [opts] - `commit: false` while the user is
   *   still typing, so only arc-input fires.
   *
   * Mirrors the native control: typing emits `input` alone, while a spinner
   * click or an arrow key emits `input` *and* `change`, because each of those
   * is both an edit and a commit in one gesture.
   */
  _setValue(newValue, { commit = true } = {}) {
    if (!Number.isFinite(newValue)) return;
    const next = commit ? this._clamp(newValue) : newValue;
    const valueChanged = next !== this.value;
    this._isTyping = !commit;

    if (valueChanged) {
      this.value = next;
      this._updateFormValue();
      this._syncValidity();
      this.dispatchEvent(
        new CustomEvent('arc-input', {
          detail: { value: this.value },
          bubbles: true,
          composed: true,
        }),
      );
    }

    if (!commit) return;

    const field = this.shadowRoot?.querySelector('.number-input__field');
    if (field && field.value !== String(this.value)) {
      field.value = String(this.value);
    }

    if (this.value !== this._committedValue) {
      this._committedValue = this.value;
      this.dispatchEvent(
        new CustomEvent('arc-change', {
          detail: { value: this.value },
          bubbles: true,
          composed: true,
        }),
      );
    }
  }

  _decrement() {
    if (this.readonly || this.disabled) return;
    this._setValue(this._stepAdd(this.value, -this._safeStep));
  }

  _increment() {
    if (this.readonly || this.disabled) return;
    this._setValue(this._stepAdd(this.value, this._safeStep));
  }

  _handleFocus() {
    this._committedValue = this.value;
  }

  /** Commit helper for `change` (Enter) and `blur`. */
  _commitField(field) {
    if (this.readonly || this.disabled) return;
    const raw = field.value.trim();
    const parsed = raw === '' ? Number.NaN : Number(raw);
    if (Number.isFinite(parsed)) {
      const clamped = this._clamp(parsed);
      const prev = this.value;
      this._isTyping = false;
      this.value = clamped;
      field.value = String(clamped);
      this._updateFormValue();
      this._syncValidity();
      if (clamped !== prev) {
        this.dispatchEvent(
          new CustomEvent('arc-input', {
            detail: { value: this.value },
            bubbles: true,
            composed: true,
          }),
        );
      }
      if (clamped !== this._committedValue) {
        this._committedValue = clamped;
        this.dispatchEvent(
          new CustomEvent('arc-change', {
            detail: { value: this.value },
            bubbles: true,
            composed: true,
          }),
        );
      }
    } else {
      // Revert invalid / cleared text back to the last committed value.
      this._isTyping = false;
      const fallback = this._clamp(this._committedValue);
      this.value = fallback;
      field.value = String(fallback);
      this._updateFormValue();
      this._syncValidity();
    }
  }

  /** The field's `change`: blur or Enter. A commit. */
  _handleInput(e) {
    this._commitField(e.target);
  }

  /** Ensure clamped or cleared input resets visually even when native `change` does not fire. */
  _handleBlur(e) {
    this._commitField(e.target);
  }

  /** The field's `input`: every keystroke. Not a commit. */
  _handleTyping(e) {
    if (this.readonly || this.disabled) return;
    const raw = e.target.value.trim();
    const parsed = raw === '' ? Number.NaN : Number(raw);
    if (Number.isFinite(parsed)) {
      this._setValue(parsed, { commit: false });
    } else {
      this._isTyping = true;
    }
  }

  _handleKeydown(e) {
    if (this.readonly || this.disabled) return;
    const multiplier = e.shiftKey ? 10 : 1;

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      this._setValue(this._stepAdd(this.value, this._safeStep * multiplier));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      this._setValue(this._stepAdd(this.value, -this._safeStep * multiplier));
    } else if (e.key === 'Enter') {
      this._commitField(e.target);
    }
  }

  render() {
    return html`
      <div class="number-input" part="base wrapper">
        ${
          this.label
            ? html`
          <label class="number-input__label" for=${this._fieldId} part="label">${this.label}</label>
        `
            : ''
        }
        <div class="number-input__controls" part="controls">
          <button
            class="number-input__btn"
            type="button"
            tabindex="-1"
            aria-label="Decrease"
            ?disabled=${this.disabled || this._atMin}
            @click=${this._decrement}
            part="decrement"
          ><svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M3 7h8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>
          <input
            class="number-input__field"
            id=${this._fieldId}
            type="number"
            role="spinbutton"
            min=${this.min ?? nothing}
            max=${this.max ?? nothing}
            step=${this._safeStep}
            aria-valuemin=${this.min ?? nothing}
            aria-valuemax=${this.max ?? nothing}
            aria-valuenow=${this.value}
            aria-label=${this.label || 'Number'}
            .value=${String(this.value)}
            ?disabled=${this.disabled}
            ?readonly=${this.readonly}
            @focus=${this._handleFocus}
            @input=${this._handleTyping}
            @change=${this._handleInput}
            @blur=${this._handleBlur}
            @keydown=${this._handleKeydown}
            part="field"
          />
          <button
            class="number-input__btn"
            type="button"
            tabindex="-1"
            aria-label="Increase"
            ?disabled=${this.disabled || this._atMax}
            @click=${this._increment}
            part="increment"
          ><svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M7 3v8M3 7h8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>
        </div>
      </div>
    `;
  }
}
