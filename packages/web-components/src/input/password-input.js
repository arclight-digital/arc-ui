import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { FormControlMixin } from '../shared/form-control-mixin.js';
import { DeclaredPropsMixin, flag, oneOf } from '../shared/props.js';

let passwordInputIdCounter = 0;

const COMMON_PASSWORDS = new Set([
  'password',
  '123456',
  '123456789',
  '12345678',
  '12345',
  '1234567',
  'qwerty',
  'abc123',
  'password1',
  '111111',
  'iloveyou',
  'admin',
  'letmein',
  'welcome',
  'monkey',
  'dragon',
  '654321',
  'superman',
  'qazwsx',
  'football',
]);

const STRENGTH_LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'];

/** True when the password contains a 4+ run of consecutive chars (abcd, 4321). */
function hasSequentialRun(pw) {
  const s = pw.toLowerCase();
  let asc = 1;
  let desc = 1;
  for (let i = 1; i < s.length; i++) {
    const d = s.charCodeAt(i) - s.charCodeAt(i - 1);
    asc = d === 1 ? asc + 1 : 1;
    desc = d === -1 ? desc + 1 : 1;
    if (asc >= 4 || desc >= 4) return true;
  }
  return false;
}

/** Self-contained heuristic: 0 = empty, 1–4 = Weak…Strong. */
function scorePassword(pw) {
  if (!pw) return 0;
  if (COMMON_PASSWORDS.has(pw.toLowerCase())) return 1;
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (pw.length >= 16) score += 1;
  const classes =
    (/[a-z]/.test(pw) ? 1 : 0) +
    (/[A-Z]/.test(pw) ? 1 : 0) +
    (/\d/.test(pw) ? 1 : 0) +
    (/[^A-Za-z0-9]/.test(pw) ? 1 : 0);
  if (classes >= 2) score += 1;
  if (classes >= 4) score += 1;
  if (/(.)\1\1/.test(pw)) score -= 1;
  if (hasSequentialRun(pw)) score -= 1;
  return Math.min(4, Math.max(1, score));
}

/**
 * Password entry field with a built-in visibility toggle and an optional four-segment strength
 * meter. Shares its styling and form behavior with Input, so mixed forms stay visually uniform.
 *
 * @tag arc-password-input
 * @status beta
 * @prop {string} label - Visible label rendered above the field. Automatically associated with the input via a generated id.
 * @prop {string} name - The `name` attribute sent with form data on submission. Also used by the Form component to track field state.
 * @prop {string} value - The current value of the field. Can be set programmatically; updated internally on each keystroke.
 * @prop {string} placeholder - Hint text displayed when the field is empty. Use it for guidance, never as a substitute for the label.
 * @prop {boolean} disabled - Prevents interaction (including the visibility toggle) and applies a muted visual treatment.
 * @prop {boolean} required - Marks the field as required and enables native constraint validation on form submission.
 * @prop {string} error - Error message displayed below the field. When set, the border turns red and the message is announced.
 * @prop {'sm' | 'md' | 'lg'} size - Controls the field size. Options: 'sm', 'md', 'lg'.
 * @prop {boolean} showStrength - Renders a four-segment strength meter with a Weak / Fair / Good / Strong label under the field, scored by a built-in heuristic (length, character variety, common-pattern penalties).
 * @prop {string} autocomplete - Passed through to the inner input. Use `new-password` on registration or change-password forms so password managers offer generation.
 * @fires {CustomEvent<{ value: string }>} arc-input - Fired on each keystroke with { value } detail
 * @fires {CustomEvent<{ value: string }>} arc-change - Fired on blur when value has changed, with { value } detail
 * @fires {CustomEvent<{ score: number }>} arc-strength-change - Fired when the strength score changes (only while show-strength is set), with { score } detail (0-4)
 * @slot none
 * @csspart base - The root element.
 * @csspart strength
 * @csspart label
 * @csspart field
 * @csspart input
 * @csspart toggle
 * @csspart error
 */
export class ArcPasswordInput extends DeclaredPropsMixin(FormControlMixin(LitElement)) {
  /** Runs its own constraint logic and owns the whole validity flag set. */
  static autoValidates = false;

  static properties = {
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

    autocomplete: { type: String },
    showStrength: flag(false, { attribute: 'show-strength' }),
    _visible: { state: true },
    _score: { state: true },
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
        border: 1px solid color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
        transition:
          border-color var(--transition-fast),
          box-shadow var(--transition-fast),
          background var(--transition-fast);
        box-sizing: border-box;
        width: 100%;
        box-shadow: var(--shadow-inset);
      }

      .input-group__wrapper::after {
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

      .input-group__wrapper:hover:not(:focus-within) {
        --_bdr: var(--border-bright);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--shadow-inset), var(--interactive-hover);
      }
      .input-group__wrapper:focus-within {
        --_bdr: rgba(var(--interactive-rgb), 0.4);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--shadow-inset), var(--interactive-focus);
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
        box-shadow: var(--interactive-focus-error);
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

      .input-group__toggle {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        flex-shrink: 0;
        margin-inline-end: var(--space-sm);
        border: none;
        background: none;
        padding: 0;
        color: var(--text-muted);
        cursor: pointer;
        border-radius: var(--radius-sm);
        transition: color var(--transition-fast), background var(--transition-fast);
      }

      .input-group__toggle:hover {
        color: var(--text-primary);
        background: rgba(var(--interactive-rgb), 0.1);
      }

      .input-group__toggle:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
      }

      :host([disabled]) .input-group__toggle { cursor: not-allowed; pointer-events: none; }

      /* Strength meter */
      .strength {
        display: flex;
        flex-direction: column;
        gap: var(--space-xs);
      }

      .strength__segments {
        display: flex;
        gap: var(--space-xs);
      }

      .strength__segment {
        flex: 1;
        height: 4px;
        border-radius: var(--radius-full);
        background: var(--border-default);
        transition: background var(--transition-fast);
      }

      .strength--1 .strength__segment--on { background: var(--color-error); }
      .strength--2 .strength__segment--on { background: var(--color-warning); }
      .strength--3 .strength__segment--on { background: var(--color-info); }
      .strength--4 .strength__segment--on { background: var(--color-success); }

      .strength__label {
        font-size: var(--_text-xs);
        color: var(--text-muted);
        line-height: var(--ui-lh);
        min-height: 1.4em;
      }
    `,
  ];

  constructor() {
    super();
    this.name = '';
    this.label = '';
    this.placeholder = '';
    this.value = '';
    this.disabled = false;
    this.error = '';
    this.autocomplete = 'current-password';
    this._visible = false;
    this._score = 0;
    this._fieldId = `arc-password-input-${++passwordInputIdCounter}`;
  }

  connectedCallback() {
    super.connectedCallback();
    this._syncValidity();
  }

  updated(changed) {
    super.updated(changed);
    if (changed.has('value')) {
      const score = scorePassword(this.value);
      if (score !== this._score) {
        this._score = score;
        if (this.showStrength) {
          this.dispatchEvent(
            new CustomEvent('arc-strength-change', {
              detail: { score },
              bubbles: true,
              composed: true,
            }),
          );
        }
      }
    }
    if (
      changed.has('value') ||
      changed.has('required') ||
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

  /** Visibility persists until toggled again; no revert on blur. */
  _toggleVisibility() {
    this._visible = !this._visible;
  }

  _renderEyeIcon() {
    return this._visible
      ? html`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M10.6 5.6c.46-.07.93-.1 1.4-.1 6 0 9.5 6.5 9.5 6.5a17.6 17.6 0 0 1-2.2 3.1M6.4 6.4C4 8.2 2.5 12 2.5 12S6 18.5 12 18.5c1.5 0 2.9-.35 4.1-1M9.9 9.9a3 3 0 1 0 4.2 4.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M4 4l16 16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>`
      : html`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
          <circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.5"/>
        </svg>`;
  }

  _renderStrength() {
    const score = this._score;
    const label = STRENGTH_LABELS[score];
    const labelId = `${this._fieldId}-strength`;
    return html`
      <div class="strength strength--${score}" part="strength">
        <div
          class="strength__segments"
          role="meter"
          aria-label="Password strength"
          aria-valuemin="0"
          aria-valuemax="4"
          aria-valuenow=${score}
          aria-valuetext=${label || 'Empty'}
          aria-describedby=${labelId}
        >
          ${[1, 2, 3, 4].map(
            (i) => html`
            <span class="strength__segment ${i <= score ? 'strength__segment--on' : ''}"></span>
          `,
          )}
        </div>
        <span class="strength__label" id=${labelId} aria-live="polite">${label}</span>
      </div>
    `;
  }

  render() {
    const id = this.name || this._fieldId;
    const hasError = !!this.error;

    return html`
      <div part="base" class="input-group ${hasError ? 'input-group--error' : ''}">
        ${this.label ? html`<label class="input-group__label" for=${id} part="label">${this.label}</label>` : ''}
        <div class="input-group__wrapper" part="field">
          <input
            class="input-group__field"
            type=${this._visible ? 'text' : 'password'}
            id=${id}
            name=${this.name}
            placeholder=${this.placeholder}
            autocomplete=${this.autocomplete}
            ?required=${this.required}
            ?disabled=${this.disabled}
            ?readonly=${this.readonly}
            aria-required=${this.required ? 'true' : 'false'}
            aria-disabled=${this.disabled ? 'true' : 'false'}
            .value=${this.value}
            @input=${this._handleInput}
            @change=${this._handleChange}
            part="input"
          />
          <button
            class="input-group__toggle"
            type="button"
            aria-label=${this._visible ? 'Hide password' : 'Show password'}
            aria-pressed=${this._visible ? 'true' : 'false'}
            ?disabled=${this.disabled}
            @click=${this._toggleVisibility}
            part="toggle"
          >${this._renderEyeIcon()}</button>
        </div>
        ${this.showStrength ? this._renderStrength() : ''}
        ${hasError ? html`<span class="input-group__error" role="alert" part="error">${this.error}</span>` : ''}
      </div>
    `;
  }
}
