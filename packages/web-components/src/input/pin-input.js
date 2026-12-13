import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { FormControlMixin } from '../shared/form-control-mixin.js';
import { DeclaredPropsMixin, flag, oneOf, int } from '../shared/props.js';

/**
 * One-character-per-box input for PINs, OTPs, and verification codes with auto-advance, paste
 * support, and optional masking.
 *
 * @tag arc-pin-input
 * @status stable
 * @prop {number} length - Number of input boxes to render. Determines the expected code length.
 * @prop {string} value - Current combined value across all boxes. Reflected as an attribute.
 * @prop {'number' | 'alphanumeric' | 'text'} type - Character validation mode. `number` allows digits only, `alphanumeric` allows letters and digits, `text` allows any character.
 * @prop {boolean} mask - When true, obscures entered characters with dots for sensitive codes.
 * @prop {number} separator - Inserts a visual dash separator every N boxes. Set to 0 to disable separators.
 * @prop {string} label - Label text displayed above the input boxes in uppercase accent font.
 * @prop {boolean} disabled - Disables all boxes, reducing opacity to 40% and blocking input.
 * @prop {boolean} readonly - Prevents entering, deleting, or pasting characters while the boxes stay focusable and the value still submits.
 * @prop {'sm' | 'md' | 'lg'} size - Control size. `md` is the default; `sm` and `lg` scale the digit boxes.
 * @fires {CustomEvent<{ value: string }>} arc-input - Fired on every character entry or deletion. `event.detail.value` contains the current partial value.
 * @fires {CustomEvent<{ value: string }>} arc-change - Fired when the pin is complete: every box filled. That is the commit for a fixed-length value.
 * @fires {CustomEvent<{ value: string }>} arc-complete - Fired alongside arc-change when all boxes are filled. The more specific name, kept for consumers that auto-submit.
 * @slot none
 * @csspart base - The root element.
 * @csspart pin
 * @csspart label
 * @csspart boxes
 * @csspart box
 */
export class ArcPinInput extends DeclaredPropsMixin(FormControlMixin(LitElement)) {
  static properties = {
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),

    length: int({ default: 4, min: 1, clamp: 'toRange' }),
    value: { type: String, reflect: true },
    name: { type: String, reflect: true },
    // NOT flag(): a form-associated custom element whose `disabled` content
    // attribute is merely *present* is "actually disabled" per the HTML spec,
    // so the platform calls formDisabledCallback(true) and the mixin sets the
    // property back. `disabled="false"` is a disabled control here for exactly
    // the reason it is on a native <input>. Native semantics win; see
    // shared/props.js.
    disabled: { type: Boolean, reflect: true },
    mask: flag(false),
    type: oneOf(['number', 'alphanumeric', 'text']),

    separator: { type: Number },
    label: { type: String },
    _slots: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: inline-block; }
      :host([disabled]) { pointer-events: none; opacity: 0.5; }

      .pin {
        display: flex;
        flex-direction: column;
        gap: var(--space-xs);
      }

      .pin__label {
        font-family: var(--font-label);
        font-weight: var(--font-label-weight, 600);
        font-size: var(--label-inline-size);
        letter-spacing: var(--label-inline-spacing);
        text-transform: uppercase;
        color: var(--text-muted);
      }

      .pin__boxes {
        display: flex;
        align-items: center;
        gap: var(--space-sm);
      }

      .pin__separator {
        font-family: var(--font-mono);
        font-size: var(--_text-lg);
        color: var(--text-ghost);
        user-select: none;
        line-height: var(--glyph-lh);
        padding: 0 2px;
      }

      .pin__box {
        width: 42px;
        height: 48px;
        text-align: center;
        font-family: var(--font-mono);
        font-size: var(--_text-lg);
        font-weight: var(--font-label-weight, 600);
        color: var(--text-primary);
        background: var(--surface-raised);
        border: 1px solid var(--border-default);
        border-radius: var(--radius-md);
        padding: 0;
        caret-color: var(--interactive);
        transition:
          border-color var(--transition-fast),
          box-shadow var(--transition-fast),
          background var(--transition-fast);
        box-sizing: border-box;
        -moz-appearance: textfield;
      }

      /* Sizes. md is the base rule above, so an unrecognized value lands on it. */
      :host([size="sm"]) .pin__box { width: 34px; height: 40px; font-size: var(--_text-md); }
      :host([size="lg"]) .pin__box { width: 50px; height: 58px; font-size: var(--_text-xl); }

      .pin__box::-webkit-outer-spin-button,
      .pin__box::-webkit-inner-spin-button {
        -webkit-appearance: none;
        margin: 0;
      }

      .pin__box::placeholder {
        color: var(--text-ghost);
      }

      .pin__box:hover:not(:focus) {
        border-color: var(--border-bright);
        box-shadow: var(--shadow-inset), var(--interactive-hover);
      }

      .pin__box:focus-visible {
        outline: none;
        border-color: rgba(var(--interactive-rgb), 0.4);
        box-shadow: var(--interactive-focus);
        background: var(--surface-primary);
      }

      .pin__box:focus-visible {
        outline: none;
        border-color: rgba(var(--interactive-rgb), 0.4);
        box-shadow: var(--interactive-focus);
      }

      .pin__box:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      :host([mask]) .pin__box {
        -webkit-text-security: disc;
      }
    `,
  ];

  constructor() {
    super();
    this.value = '';
    this.name = '';
    this.disabled = false;
    this.separator = 0;
    this.label = '';
    this._slots = Array.from({ length: 4 }, () => '');
  }

  willUpdate(changed) {
    super.willUpdate?.(changed);
    // DeclaredPropsMixin's hostUpdate() clamps `length` after willUpdate(),
    // so compute a safe effective integer length defensively here too.
    const raw = this.length;
    const parsed =
      raw === null ||
      raw === undefined ||
      typeof raw === 'boolean' ||
      (typeof raw === 'string' && raw.trim() === '')
        ? NaN
        : Number(raw);
    const len = Number.isFinite(parsed) ? Math.max(1, Math.trunc(parsed)) : 4;
    const val = this.value || '';
    if (
      changed.has('length') ||
      (changed.has('value') && this._slots.join('') !== val) ||
      this._slots.length !== len
    ) {
      const chars = val.split('');
      this._slots = Array.from({ length: len }, (_, i) => chars[i] || '');
    }
  }

  get _chars() {
    return this._slots;
  }

  _getInputMode() {
    if (this.type === 'number') return 'numeric';
    return 'text';
  }

  _getPattern() {
    if (this.type === 'number') return '[0-9]';
    if (this.type === 'alphanumeric') return '[a-zA-Z0-9]';
    return null;
  }

  _isValidChar(ch) {
    if (this.type === 'number') return /^[0-9]$/.test(ch);
    if (this.type === 'alphanumeric') return /^[a-zA-Z0-9]$/.test(ch);
    return ch.length === 1;
  }

  _getBoxes() {
    return Array.from(this.shadowRoot.querySelectorAll('.pin__box'));
  }

  _focusBox(index) {
    const boxes = this._getBoxes();
    if (boxes[index]) boxes[index].focus();
  }

  _buildValue() {
    const boxes = this._getBoxes();
    this._slots = Array.from({ length: this.length }, (_, i) => boxes[i]?.value || '');
    return this._slots.join('');
  }

  _emitChange() {
    const val = this._buildValue();
    this.value = val;
    this._updateFormValue();
    // Every character is an edit; only a full pin is a committed value. This
    // fired arc-change per keystroke, so a consumer submitting on arc-change
    // submitted every incomplete prefix first.
    this.dispatchEvent(
      new CustomEvent('arc-input', {
        detail: { value: val },
        bubbles: true,
        composed: true,
      }),
    );

    if (val.length === this.length) {
      this.dispatchEvent(
        new CustomEvent('arc-change', {
          detail: { value: val },
          bubbles: true,
          composed: true,
        }),
      );
      // arc-complete predates the contract and stays: it is the more specific
      // name, and consumers listen for it to auto-submit.
      this.dispatchEvent(
        new CustomEvent('arc-complete', {
          detail: { value: val },
          bubbles: true,
          composed: true,
        }),
      );
    }
  }

  _onInput(e, index) {
    const input = e.target;
    if (this.readonly || this.disabled) {
      input.value = this._chars[index] || '';
      return;
    }

    const raw = input.value;
    if (!raw) {
      input.value = '';
      this._emitChange();
      return;
    }

    // Overwriting an already-filled single box produces a 2-character value
    // containing the old character plus the newly typed character.
    const existing = this._chars[index] || '';
    if (raw.length === 2 && existing) {
      const ch = raw[0] === existing ? raw[1] : raw[1] === existing ? raw[0] : raw.slice(-1);
      if (!this._isValidChar(ch)) {
        input.value = existing;
        return;
      }
      input.value = ch;
      this._emitChange();
      if (index < this.length - 1) this._focusBox(index + 1);
      return;
    }

    // Multi-character input (e.g. SMS/email OTP autofill or paste into input):
    // distribute all valid characters across boxes starting at `index`.
    if (raw.length > 1) {
      const valid = [...raw].filter((c) => this._isValidChar(c));
      if (valid.length === 0) {
        input.value = existing;
        return;
      }
      const boxes = this._getBoxes();
      let pos = index;
      for (const ch of valid) {
        if (pos >= this.length) break;
        boxes[pos].value = ch;
        pos++;
      }
      this._emitChange();
      this._focusBox(Math.min(pos, this.length - 1));
      return;
    }

    const ch = raw;
    if (!this._isValidChar(ch)) {
      input.value = existing;
      return;
    }

    input.value = ch;
    this._emitChange();

    // Auto-advance
    if (index < this.length - 1) {
      this._focusBox(index + 1);
    }
  }

  _onKeydown(e, index) {
    if (e.key === 'Backspace') {
      const input = e.target;
      if (!input.value && index > 0) {
        e.preventDefault();
        this._focusBox(index - 1);
        if (!this.readonly && !this.disabled) {
          const boxes = this._getBoxes();
          if (boxes[index - 1].value) {
            boxes[index - 1].value = '';
            this._emitChange();
          }
        }
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      this._focusBox(index - 1);
    } else if (e.key === 'ArrowRight' && index < this.length - 1) {
      e.preventDefault();
      this._focusBox(index + 1);
    } else if (e.key === 'Delete') {
      if (this.readonly || this.disabled) return;
      if (!e.target.value) return;
      e.preventDefault();
      e.target.value = '';
      this._emitChange();
    }
  }

  _onPaste(e, index) {
    e.preventDefault();
    if (this.readonly || this.disabled) return;
    const pasted = (e.clipboardData || window.clipboardData)?.getData('text')?.trim() || '';
    if (!pasted) return;

    const valid = [...pasted].filter((ch) => this._isValidChar(ch));
    if (valid.length === 0) return;

    const boxes = this._getBoxes();
    let pos = index;
    for (const ch of valid) {
      if (pos >= this.length) break;
      boxes[pos].value = ch;
      pos++;
    }

    this._emitChange();

    // Focus last filled or next empty box
    const focusIdx = Math.min(pos, this.length - 1);
    this._focusBox(focusIdx);
  }

  _onFocus(e) {
    // Select content on focus for easy replacement
    e.target.select();
  }

  _needsSeparator(index) {
    if (!this.separator || this.separator <= 0) return false;
    return index + 1 < this.length && (index + 1) % this.separator === 0;
  }

  render() {
    const chars = this._chars;
    const pattern = this._getPattern();
    const inputMode = this._getInputMode();

    return html`
      <div class="pin" part="base pin">
        ${this.label ? html`<span class="pin__label" part="label">${this.label}</span>` : ''}
        <div class="pin__boxes" role="group" aria-label=${this.label || 'PIN input'} part="boxes">
          ${chars.map(
            (ch, i) => html`
            <input
              class="pin__box"
              type=${this.mask ? 'password' : 'text'}
              inputmode=${inputMode}
              autocomplete="one-time-code"
              .value=${ch}
              ?disabled=${this.disabled}
              ?readonly=${this.readonly}
              aria-label=${`${this.label || 'PIN'} digit ${i + 1}`}
              pattern=${pattern ?? nothing}
              @input=${(e) => this._onInput(e, i)}
              @keydown=${(e) => this._onKeydown(e, i)}
              @paste=${(e) => this._onPaste(e, i)}
              @focus=${this._onFocus}
              part="box"
            />
            ${this._needsSeparator(i) ? html`<span class="pin__separator" aria-hidden="true">&ndash;</span>` : ''}
          `,
          )}
        </div>
      </div>
    `;
  }
}
