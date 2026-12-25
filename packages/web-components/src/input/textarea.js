import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { FormControlMixin } from '../shared/form-control-mixin.js';
import { DeclaredPropsMixin, flag, oneOf, int } from '../shared/props.js';

let textareaIdCounter = 0;

/**
 * Multi-line text input with integrated label, placeholder, resize control, and live character
 * count that turns red at the limit.
 *
 * @tag arc-textarea
 * @status stable
 * @prop {string} label - Visible label rendered above the textarea in uppercase. Automatically linked to the field via `aria-labelledby`, ensuring screen readers announce it correctly.
 * @prop {string} value - The current text content of the textarea. Updated on every keystroke and emitted via `arc-input` and `arc-change` events.
 * @prop {string} name - Form field name submitted with the value. Required for native form integration via ElementInternals.
 * @prop {string} placeholder - Hint text displayed inside the field when it is empty. Use it to show example input, never as a substitute for the label.
 * @prop {number} rows - The number of visible text rows that set the initial height of the textarea. Does not limit content length; the user can scroll or resize beyond this height.
 * @prop {number} maxlength - Maximum number of characters allowed. When set to a value greater than 0, a live counter appears below the field showing current length vs. limit, turning red when the limit is reached.
 * @prop {'none' | 'vertical' | 'horizontal' | 'both'} resize - Controls whether and in which direction the user can drag to resize the textarea. Defaults to vertical-only resizing.
 * @prop {boolean} disabled - Prevents user interaction and applies a muted visual treatment at 40% opacity. The field value is excluded from form submission when disabled.
 * @prop {boolean} readonly - Allows the user to select and copy text but prevents editing. The field has a subtle background change to indicate its read-only state.
 * @prop {string} error - Error message string. When non-empty, the textarea border turns red and the message is displayed below the field with `role="alert"` for screen reader announcement.
 * @prop {'sm' | 'md' | 'lg'} size - Controls the textarea size. Options: 'sm', 'md', 'lg'.
 * @prop {boolean} autoResize - Automatically grows the textarea height to fit its content. Disables manual resize when enabled.
 * @fires {CustomEvent<{ value: string }>} arc-input - Fired on each keystroke with { value } detail
 * @fires {CustomEvent<{ value: string }>} arc-change - Fired on blur when value has changed
 * @slot none
 * @csspart base - The root element.
 * @csspart wrapper
 * @csspart label
 * @csspart textarea
 * @csspart error
 * @csspart counter
 */
export class ArcTextarea extends DeclaredPropsMixin(FormControlMixin(LitElement)) {
  static properties = {
    value: { type: String },
    name: { type: String, reflect: true },
    placeholder: { type: String },
    label: { type: String },
    rows: { type: Number },
    maxlength: int({ default: 0, min: 0, clamp: 'toRange' }),
    // NOT flag(): a form-associated custom element whose `disabled` content
    // attribute is merely *present* is "actually disabled" per the HTML spec,
    // so the platform calls formDisabledCallback(true) and the mixin sets the
    // property back. `disabled="false"` is a disabled control here for exactly
    // the reason it is on a native <input>. Native semantics win; see
    // shared/props.js.
    disabled: { type: Boolean, reflect: true },
    readonly: flag(false),
    resize: oneOf(['none', 'vertical', 'horizontal', 'both'], { default: 'vertical' }),

    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),

    autoResize: flag(false, { attribute: 'auto-resize' }),
    error: { type: String },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; font-family: var(--font-body); }
      :host([disabled]) { opacity: 0.5; pointer-events: none; }

      .textarea-wrapper {
        display: flex;
        flex-direction: column;
        gap: var(--space-xs);
      }

      label {
        font-family: var(--font-label);
        font-weight: var(--font-label-weight, 600);
        font-size: var(--label-inline-size);
        letter-spacing: var(--label-inline-spacing);
        text-transform: uppercase;
        color: var(--text-muted);
      }

      .textarea-frame {
        position: relative;
        --_bdr: var(--border-default);
      }

      .textarea-frame::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: 0;
        z-index: 2;
        pointer-events: none;
        background: var(--_bdr);
        clip-path: var(--_sq-ring-md, none);
        transition: background var(--transition-fast);
      }

      .textarea-frame:hover:not(:focus-within) { --_bdr: var(--border-bright); }
      .textarea-frame:focus-within { --_bdr: rgba(var(--interactive-rgb), 0.4); }
      .error .textarea-frame,
      .error .textarea-frame:focus-within { --_bdr: var(--color-error); }
      :host(:has(textarea:focus-visible)) { filter: var(--_sq-focus-filter, none); }

      textarea {
        display: block;
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        font-weight: var(--field-weight, 400);
        line-height: var(--ui-lh);
        color: var(--text-primary);
        background: var(--surface-raised);
        border: 1px solid color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
        padding: var(--space-sm) var(--space-md);
        outline: none;
        transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
        width: 100%;
        box-sizing: border-box;
        box-shadow: var(--shadow-inset);
        resize: vertical;
      }

      /* Sizes */
      :host([size="sm"]) textarea { font-size: var(--_text-xs); padding: var(--space-xs) var(--space-sm); }
      :host([size="sm"]) label { font-size: calc(var(--label-inline-size) - 1px); }
      :host([size="lg"]) textarea { font-size: var(--_text-md); padding: var(--space-md) var(--space-lg); }

      :host([resize="none"]) textarea { resize: none; }
      :host([resize="vertical"]) textarea { resize: vertical; }
      :host([resize="horizontal"]) textarea { resize: horizontal; }
      :host([resize="both"]) textarea { resize: both; }

      :host([auto-resize]) textarea { resize: none; overflow: hidden; }

      textarea::placeholder {
        color: var(--text-muted);
      }

      textarea:hover:not(:disabled):not(:read-only):not(:focus) {
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--shadow-inset), var(--interactive-hover);
      }

      textarea:focus-visible {
        outline: none;
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--shadow-inset), var(--interactive-focus);
      }

      :host([readonly]) textarea {
        cursor: default;
        background: var(--surface-primary);
      }

      .error textarea {
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
      }

      .error textarea:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus-error);
      }

      .footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        min-height: 20px;
      }

      .error-message {
        font-size: var(--_text-xs);
        color: var(--color-error);
        line-height: var(--ui-lh);
      }

      .char-count {
        font-size: var(--_text-xs);
        color: var(--text-muted);
        margin-inline-start: auto;
      }

      .char-count.at-limit {
        color: var(--color-error);
      }
    `,
  ];

  constructor() {
    super();
    this.value = '';
    this.name = '';
    this.placeholder = '';
    this.label = '';
    this.rows = 4;
    this.disabled = false;
    this.error = '';
    this._fieldId = `arc-textarea-${++textareaIdCounter}`;
  }

  _onInput(e) {
    this.value = e.target.value;
    this._updateFormValue();
    if (this.autoResize) this._autoGrow(e.target);
    this.dispatchEvent(
      new CustomEvent('arc-input', {
        detail: { value: this.value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _autoGrow(el) {
    el.style.height = 'auto';
    if (el.scrollHeight > 0) {
      el.style.height = `${el.scrollHeight}px`;
    }
  }

  updated(changed) {
    super.updated(changed);
    const ta = this.shadowRoot?.querySelector('textarea');
    if (!ta) return;
    if (this.autoResize && (changed.has('value') || changed.has('autoResize'))) {
      this._autoGrow(ta);
    } else if (changed.has('autoResize') && !this.autoResize) {
      ta.style.height = '';
    }
  }

  _onChange(e) {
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

  render() {
    const id = this.name || this._fieldId;
    const valueStr = this.value ?? '';
    const hasError = !!this.error;
    const showCounter = this.maxlength > 0;
    const atLimit = showCounter && valueStr.length >= this.maxlength;

    return html`
      <div class="textarea-wrapper ${hasError ? 'error' : ''}" part="base wrapper">
        ${
          this.label
            ? html`
          <label part="label" id="textarea-label" for=${id}>${this.label}</label>
        `
            : ''
        }
        <div class="textarea-frame">
          <textarea
            part="textarea"
            id=${id}
            .value=${valueStr}
            placeholder=${this.placeholder}
            rows=${this.rows}
            ?required=${this.required}
            ?disabled=${this.disabled}
            ?readonly=${this.readonly}
            maxlength=${this.maxlength > 0 ? this.maxlength : nothing}
            aria-required=${this.required ? 'true' : nothing}
            aria-labelledby=${this.label ? 'textarea-label' : nothing}
            aria-invalid=${hasError ? 'true' : 'false'}
            aria-describedby=${hasError ? 'error-msg' : nothing}
            @input=${this._onInput}
            @change=${this._onChange}
          ></textarea>
        </div>
        <div class="footer">
          ${
            hasError
              ? html`
            <span class="error-message" id="error-msg" role="alert" part="error">${this.error}</span>
          `
              : html`<span></span>`
          }
          ${
            showCounter
              ? html`
            <span class="char-count ${atLimit ? 'at-limit' : ''}" part="counter" aria-live="polite">
              ${valueStr.length}/${this.maxlength}
            </span>
          `
              : ''
          }
        </div>
      </div>
    `;
  }
}
