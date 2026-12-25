import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { FormControlMixin } from '../shared/form-control-mixin.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, flag, oneOf } from '../shared/props.js';

let inputIdCounter = 0;

/**
 * Form control supporting single-line text, email, password, and multiline textarea
 * modes with built-in label, placeholder, and validation states. Pairs with Form for complete
 * data-entry workflows.
 *
 * @tag arc-input
 * @status stable
 * @prop {string} label - Visible label rendered above the input. Automatically associated with the field via a generated id, ensuring screen readers announce it correctly.
 * @prop {string} name - The `name` attribute sent with form data on submission. Also used by the Form component to track field state and validation.
 * @prop {'text' | 'email' | 'tel' | 'url' | 'password'} type - The HTML input type. Controls browser validation behavior and which virtual keyboard appears on mobile devices. Ignored when `multiline` is true.
 * @prop {string} placeholder - Hint text displayed inside the field when it is empty. Use it to show an example value, never as a substitute for the label.
 * @prop {boolean} multiline - When true, renders a `<textarea>` instead of an `<input>`, allowing multi-row text entry. The textarea is vertically resizable by default.
 * @prop {boolean} disabled - Prevents user interaction and applies a muted visual treatment. The field value is excluded from form submission when disabled.
 * @prop {boolean} required - Marks the field as required. Displays a required indicator next to the label and triggers native constraint validation on form submission.
 * @prop {boolean} readonly - Prevents the user from editing the value while keeping the field focusable, and the value is still submitted with the form.
 * @prop {string} value - The current value of the input. Can be set programmatically to pre-fill the field or used for controlled-component patterns. Updated internally on each keystroke.
 * @prop {number} rows - Number of visible text rows when `multiline` is true. Controls the initial height of the textarea. Ignored for single-line inputs.
 * @prop {string} error - Error message displayed below the input. When set, the input border turns red and the error text appears.
 * @prop {'sm' | 'md' | 'lg'} size - Controls the input size. Options: 'sm', 'md', 'lg'.
 * @fires {CustomEvent<{ value: string }>} arc-input - Fired on each keystroke with { value } detail
 * @fires {CustomEvent<{ value: string }>} arc-change - Fired on blur when value has changed
 * @slot prefix
 * @slot suffix
 * @csspart base - The root element.
 * @csspart field
 * @csspart label
 * @csspart wrapper - The box around the field.
 *   Its border, radius and shadow read `--input-border`, `--input-radius` and
 *   `--input-shadow`, so a container such as arc-input-group can draw the box itself.
 * @csspart prefix
 * @csspart suffix
 * @csspart error
 */
export class ArcInput extends DeclaredPropsMixin(FormControlMixin(LitElement)) {
  /** Runs its own constraint logic and owns the whole validity flag set. */
  static autoValidates = false;

  static properties = {
    type: oneOf(['text', 'email', 'tel', 'url', 'password'], { reflect: false }),

    name: { type: String, reflect: true },
    label: { type: String },
    placeholder: { type: String },
    value: { type: String },
    // NOT flag(): a form-associated custom element whose `disabled` content
    // attribute is merely *present* is "actually disabled" per the HTML spec,
    // so the platform calls formDisabledCallback(true) and the mixin sets the
    // property back. `disabled="false"` is a disabled control here for exactly
    // the reason it is on a native <input>. Native semantics win; see
    // shared/props.js.
    disabled: { type: Boolean, reflect: true },
    required: flag(false),
    error: { type: String },
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),

    multiline: flag(false),
    rows: { type: Number },
    _hasPrefix: { state: true },
    _hasSuffix: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }

      .input-group {
        display: flex;
        flex-direction: column;
        gap: var(--space-xs);
      }

      .input-group__label {
        font-family: var(--font-label);
        font-weight: var(--font-label-weight, 600);
        font-size: var(--label-inline-size);
        letter-spacing: var(--label-inline-spacing);
        text-transform: uppercase;
        color: var(--text-muted);
      }

      .input-group__wrapper {
        position: relative;
        display: flex;
        align-items: center;
        min-height: var(--touch-min);
        background: var(--surface-primary);
        --_bdr: var(--border-default);
        border: var(--input-border, 1px solid color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent));
        border-radius: calc(var(--input-radius, var(--radius-md)) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
        transition:
          border-color var(--transition-fast),
          box-shadow var(--transition-fast),
          background var(--transition-fast);
        box-sizing: border-box;
        width: 100%;
        box-shadow: var(--input-shadow, var(--shadow-inset));
      }

      .input-group__wrapper::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        pointer-events: none;
        background: var(--_bdr);
        clip-path: var(--_sq-ring-md, none);
        transition: background var(--transition-fast);
      }

      .input-group__wrapper:hover:not(:focus-within) {
        --_bdr: var(--border-bright);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--input-shadow, var(--shadow-inset), var(--interactive-hover));
      }
      .input-group__wrapper:focus-within {
        --_bdr: rgba(var(--interactive-rgb), 0.4);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--input-shadow, var(--shadow-inset), var(--interactive-focus));
        background: var(--surface-raised);
      }
      :host(:has(.input-group__wrapper:focus-within)) { filter: var(--_sq-focus-filter, none); }

      :host([disabled]) .input-group__wrapper { opacity: 0.5; cursor: not-allowed; }

      /* Error state */
      .input-group--error .input-group__wrapper {
        --_bdr: var(--color-error);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
      }

      .input-group--error .input-group__wrapper:focus-within {
        --_bdr: var(--color-error);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--input-shadow, var(--interactive-focus-error));
      }

      .input-group__error {
        font-size: var(--_text-xs);
        color: var(--color-error);
        line-height: var(--ui-lh);
      }

      /* Sizes */
      :host([size="sm"]) .input-group__field { padding: var(--space-xs) var(--space-sm); font-size: var(--_text-sm); }
      :host([size="sm"]) .input-group__label { font-size: calc(var(--label-inline-size) - 1px); }
      :host([size="lg"]) .input-group__field { padding: var(--space-md) var(--space-lg); font-size: var(--_text-md); }

      .input-group__field {
        font-family: var(--font-body);
        font-size: var(--body-size);
        font-weight: var(--field-weight, 400);
        color: var(--text-primary);
        background: transparent;
        border: none;
        padding: var(--space-sm) var(--space-md);
        box-sizing: border-box;
        width: 100%;
        min-width: 0;
      }

      .input-group__field:focus-visible { outline: none; }
      .input-group__field::placeholder { color: var(--text-ghost); }
      .input-group__field:disabled { cursor: not-allowed; }

      textarea.input-group__field { resize: vertical; }

      .input-group__prefix,
      .input-group__suffix {
        display: flex;
        align-items: center;
        color: var(--text-muted);
        flex-shrink: 0;
      }

      .input-group__prefix { padding-inline-start: var(--space-md); }
      .input-group__suffix { padding-inline-end: var(--space-md); }

      .input-group__prefix--empty,
      .input-group__suffix--empty { display: none; }

      ::slotted([slot="prefix"]),
      ::slotted([slot="suffix"]) {
        width: 20px;
        height: 20px;
      }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { prefix: '_onPrefixSlotChange', suffix: '_onSuffixSlotChange' };

  constructor() {
    super();
    this.name = '';
    this.label = '';
    this.placeholder = '';
    this.value = '';
    this.disabled = false;
    this.error = '';
    this.rows = 5;
    this._fieldId = `arc-input-${++inputIdCounter}`;
    this._hasPrefix = false;
    this._hasSuffix = false;
  }

  connectedCallback() {
    super.connectedCallback();
    this._syncValidity();
  }

  updated(changed) {
    super.updated(changed);
    if (
      changed.has('value') ||
      changed.has('required') ||
      changed.has('type') ||
      changed.has('multiline') ||
      changed.has('readonly') ||
      changed.has('disabled')
    ) {
      this._syncValidity();
    }
  }

  _syncValidity() {
    if (this.readonly || this.disabled) {
      this._setValidity({});
      return;
    }
    const control = this.shadowRoot?.querySelector('.input-group__field') ?? undefined;
    if (control?.validity) {
      if (!control.validity.valid) {
        const flags = {};
        for (const key of [
          'valueMissing',
          'typeMismatch',
          'patternMismatch',
          'tooLong',
          'tooShort',
          'rangeUnderflow',
          'rangeOverflow',
          'stepMismatch',
          'badInput',
        ]) {
          if (control.validity[key]) flags[key] = true;
        }
        this._setValidity(
          flags,
          control.validationMessage || 'Please fill out this field.',
          control,
        );
        return;
      }
      this._setValidity({});
      return;
    }
    if (this.required && !this.value) {
      this._setValidity({ valueMissing: true }, 'Please fill out this field.', control);
    } else {
      this._setValidity({});
    }
  }

  _handleInput(e) {
    this.value = e.target.value;
    this._updateFormValue();
    this.dispatchEvent(
      new CustomEvent('arc-input', {
        detail: { value: this.value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _handleChange(e) {
    this.value = e.target.value;
    this._updateFormValue();
    this.dispatchEvent(
      new CustomEvent('arc-change', {
        detail: { value: this.value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _onPrefixSlotChange(e) {
    this._hasPrefix = e.target.assignedNodes({ flatten: true }).length > 0;
  }

  _onSuffixSlotChange(e) {
    this._hasSuffix = e.target.assignedNodes({ flatten: true }).length > 0;
  }

  /** The slotchange DSD swallows; see shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    const id = this.name || this._fieldId;
    const field = this.multiline
      ? html`<textarea
          class="input-group__field"
          id=${id}
          name=${this.name}
          placeholder=${this.placeholder}
          rows=${this.rows}
          ?required=${this.required}
          ?disabled=${this.disabled}
          ?readonly=${this.readonly}
          aria-required=${this.required ? 'true' : 'false'}
          aria-disabled=${this.disabled ? 'true' : 'false'}
          .value=${this.value}
          @input=${this._handleInput}
          @change=${this._handleChange}
          part="field"
        ></textarea>`
      : html`<input
          class="input-group__field"
          type=${this.type}
          id=${id}
          name=${this.name}
          placeholder=${this.placeholder}
          ?required=${this.required}
          ?disabled=${this.disabled}
          ?readonly=${this.readonly}
          aria-required=${this.required ? 'true' : 'false'}
          aria-disabled=${this.disabled ? 'true' : 'false'}
          .value=${this.value}
          @input=${this._handleInput}
          @change=${this._handleChange}
          part="field"
        />`;

    const hasError = !!this.error;

    return html`
      <div part="base" class="input-group ${hasError ? 'input-group--error' : ''}">
        ${this.label ? html`<label class="input-group__label" for=${id} part="label">${this.label}</label>` : ''}
        <div class="input-group__wrapper" part="wrapper">
          <div class="input-group__prefix ${this._hasPrefix ? '' : 'input-group__prefix--empty'}" part="prefix">
            <slot name="prefix" @slotchange=${this._onPrefixSlotChange}></slot>
          </div>
          ${field}
          <div class="input-group__suffix ${this._hasSuffix ? '' : 'input-group__suffix--empty'}" part="suffix">
            <slot name="suffix" @slotchange=${this._onSuffixSlotChange}></slot>
          </div>
        </div>
        ${hasError ? html`<span class="input-group__error" role="alert" part="error">${this.error}</span>` : ''}
      </div>
    `;
  }
}
