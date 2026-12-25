import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DismissController } from '../shared/dismiss-controller.js';
import { PositionController } from '../shared/position-controller.js';
import { managedPanelStyles } from '../shared/position-styles.js';
import { FormControlMixin } from '../shared/form-control-mixin.js';
import { DeclaredPropsMixin, flag, oneOf } from '../shared/props.js';

/**
 * Scrollable column-based time picker with 12h/24h format support.
 *
 * @tag arc-time-picker
 * @status stable
 * @prop {string} value - The selected time in 24-hour "HH:MM" format (e.g. "14:30"). Set this to pre-select a time. Updated when the user picks a time.
 * @prop {string} min - Minimum selectable time in "HH:MM" 24-hour format. Times before this are visually dimmed and non-interactive.
 * @prop {string} max - Maximum selectable time in "HH:MM" 24-hour format. Times after this are visually dimmed and non-interactive.
 * @prop {1 | 5 | 15 | 30} step - Minute step increment. Controls the granularity of minute options shown in the dropdown. Unrecognised values fall back to 1.
 * @prop {'12h' | '24h'} format - Display format: "12h" shows hours 1-12 with an AM/PM column, "24h" shows hours 0-23 without AM/PM. Unrecognised values fall back to "12h".
 * @prop {string} placeholder - Placeholder text displayed in the input when no time is selected.
 * @prop {boolean} disabled - Disables the time picker, reducing opacity and preventing the dropdown from opening.
 * @prop {string} label - Label text rendered above the input in uppercase accent font styling.
 * @prop {boolean} open - Whether the time dropdown is visible. Reflected so it can be opened programmatically or styled from CSS. Held at `false` while `disabled`.
 * @prop {'sm' | 'md' | 'lg'} size - Control size. `md` is the default; `sm` and `lg` scale the field padding.
 * @fires {CustomEvent<{ value: string }>} arc-change - Fired when a time is selected. Detail contains { value: "HH:MM" } in 24-hour format.
 * @slot none
 * @csspart base - The root element.
 * @csspart wrapper
 * @csspart label
 * @csspart input-wrapper
 * @csspart input
 * @csspart dropdown
 */
export class ArcTimePicker extends DeclaredPropsMixin(FormControlMixin(LitElement)) {
  static properties = {
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),

    value: { type: String, reflect: true },
    name: { type: String, reflect: true },
    min: { type: String },
    max: { type: String },
    step: oneOf([1, 5, 15, 30], { default: 1 }),
    format: oneOf(['12h', '24h']),
    placeholder: { type: String },
    // NOT flag(): a form-associated custom element whose `disabled` content
    // attribute is merely *present* is "actually disabled" per the HTML spec,
    // so the platform calls formDisabledCallback(true) and the mixin sets the
    // property back. `disabled="false"` is a disabled control here for exactly
    // the reason it is on a native <input>. Native semantics win; see
    // shared/props.js.
    disabled: { type: Boolean, reflect: true },
    label: { type: String },
    open: flag(false, { blockedBy: 'disabled' }),
    _selectedHour: { state: true },
    _selectedMinute: { state: true },
    _selectedPeriod: { state: true },
    _focusedColumn: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: inline-block; font-family: var(--font-body); position: relative; }
      :host([disabled]) { opacity: 0.5; pointer-events: none; }

      .wrapper {
        display: flex;
        flex-direction: column;
        gap: var(--space-xs);
      }

      label {
        font-family: var(--font-label);
        font-weight: var(--font-label-weight, 600);
        font-size: var(--_text-xs);
        letter-spacing: var(--label-spacing);
        text-transform: uppercase;
        color: var(--text-muted);
      }

      .input-wrapper {
        position: relative;
        display: flex;
        align-items: center;
        --_bdr: var(--border-default);
      }

      .input-wrapper::after {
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

      .input-wrapper:hover:not(:focus-within) { --_bdr: var(--border-bright); }
      .input-wrapper:focus-within { --_bdr: rgba(var(--interactive-rgb), 0.4); }

      input {
        font-family: var(--font-body);
        font-size: var(--body-size);
        color: var(--text-primary);
        background: var(--surface-raised);
        border: 1px solid color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
        padding: var(--space-sm) var(--space-md);
        padding-inline-end: 36px;
        outline: none;
        width: 100%;
        box-sizing: border-box;
        cursor: pointer;
        transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
      }

      /* Sizes. md is the base rule above, so an unrecognized value lands on it. */
      :host([size="sm"]) input { padding: var(--space-xs) var(--space-sm); padding-inline-end: 32px; font-size: var(--_text-sm); }
      :host([size="lg"]) input { padding: var(--space-md) var(--space-lg); padding-inline-end: 40px; font-size: var(--_text-md); }

      input::placeholder { color: var(--text-muted); }
      input:hover:not(:focus) { border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent); box-shadow: var(--shadow-inset), var(--interactive-hover); }
      input:focus-visible { outline: none; border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent); box-shadow: var(--interactive-focus); }

      .clock-icon {
        position: absolute;
        inset-inline-end: var(--space-sm);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: var(--text-muted);
        pointer-events: none;
      }

      .dropdown {
        position: absolute;
        top: 100%;
        inset-inline-start: 0;
        z-index: var(--z-dropdown);
        margin-top: var(--space-xs);
        background: var(--surface-raised);
        border: 1px solid color-mix(in srgb, var(--border-default) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-lg) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-lg, none);
        box-shadow: var(--shadow-overlay);
        padding: var(--space-sm);
        display: none;
        opacity: 0;
        transform: translateY(-4px);
        transition:
          opacity var(--duration-fast) var(--ease-in),
          transform var(--duration-fast) var(--ease-in),
          display var(--duration-fast) var(--ease-in);
        transition-behavior: allow-discrete;
      }

      .dropdown::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--border-default);
        clip-path: var(--_sq-ring-lg, none);
      }

      :host([open]) .dropdown {
        display: block;
        opacity: 1;
        transform: none;
        transition:
          opacity var(--duration-fast) var(--ease-out),
          transform var(--duration-fast) var(--ease-out),
          display var(--duration-fast) var(--ease-out);
        transition-behavior: allow-discrete;
      }

      @starting-style {
        :host([open]) .dropdown {
          opacity: 0;
          transform: translateY(-4px);
        }
      }

      .columns {
        display: flex;
        gap: var(--space-xs);
      }

      .column {
        display: flex;
        flex-direction: column;
        gap: 2px;
        max-height: 220px;
        overflow-y: auto;
        overflow-x: hidden;
        padding: var(--space-xs);
        scrollbar-width: thin;
        scrollbar-color: var(--border-default) transparent;
      }

      .column::-webkit-scrollbar {
        width: 4px;
      }

      .column::-webkit-scrollbar-track {
        background: transparent;
      }

      .column::-webkit-scrollbar-thumb {
        background: var(--border-default);
        border-radius: var(--radius-full);
      }

      .column-label {
        font-family: var(--font-label);
        font-weight: var(--font-label-weight, 600);
        font-size: var(--_text-xs);
        letter-spacing: var(--label-spacing);
        text-transform: uppercase;
        color: var(--text-muted);
        text-align: center;
        padding: var(--space-xs) 0;
        margin-bottom: var(--space-xs);
      }

      .time-option {
        display: flex;
        align-items: center;
        justify-content: center;
        min-width: 48px;
        padding: var(--space-xs) var(--space-sm);
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        color: var(--text-secondary);
        background: none;
        border: none;
        border-radius: var(--radius-sm);
        cursor: pointer;
        transition: background var(--transition-fast), color var(--transition-fast);
        white-space: nowrap;
      }

      .time-option:hover:not(.disabled) {
        background: var(--surface-overlay);
        color: var(--text-primary);
      }

      .time-option:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
      }

      .time-option.selected {
        background: var(--interactive);
        color: var(--on-accent);
        font-weight: var(--font-label-weight, 600);
      }

      .time-option.disabled {
        color: var(--text-muted);
        opacity: 0.3;
        cursor: default;
      }

      .separator {
        display: flex;
        align-items: center;
        color: var(--border-default);
        font-size: var(--_text-sm);
        padding-top: calc(var(--_text-xs) + var(--space-xs) + var(--space-xs) + var(--space-xs));
      }

      @media (prefers-reduced-motion: reduce) {
        .dropdown { transition: none; }
      }
    `,
    managedPanelStyles('dropdown', {
      closedTransform: 'translateY(-4px)',
      duration: 'var(--duration-fast)',
    }),
  ];

  constructor() {
    super();
    this.value = '';
    this.name = '';
    this.min = '';
    this.max = '';
    this.placeholder = 'Select time';
    this.disabled = false;
    this.label = '';
    this._selectedHour = null;
    this._selectedMinute = null;
    this._selectedPeriod = 'AM';
    this._focusedColumn = 'hour';
    this._hasOpened = false;

    this._dismiss = new DismissController(this, {
      onDismiss: () => {
        this.open = false;
      },
      onEscape: () => {
        this.open = false;
        this.shadowRoot.querySelector('input')?.focus();
      },
      when: () => this.open,
      escape: true,
    });
    this._position = new PositionController(this, {
      anchor: () => this.shadowRoot?.querySelector('.input-wrapper'),
      floating: () => this.shadowRoot?.querySelector('.dropdown'),
      // Content-sized columns, left-aligned with the input; same reasoning as
      // date-picker.
      align: () => 'start',
      offset: 4,
    });
  }

  connectedCallback() {
    super.connectedCallback();
    this._syncFromValue();
  }

  _onInputKeydown(e) {
    if (this.disabled || this.readonly) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (!this.open) this.open = true;
    }
  }

  _syncFromValue() {
    if (!this.value) {
      this._selectedHour = null;
      this._selectedMinute = null;
      this._selectedPeriod =
        this.format === '12h' && this._isPeriodDisabled('AM') && !this._isPeriodDisabled('PM')
          ? 'PM'
          : 'AM';
      return;
    }
    const parts = this.value.split(':');
    if (parts.length !== 2) return;
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (isNaN(h) || isNaN(m)) return;

    this._selectedMinute = m;

    if (this.format === '12h') {
      this._selectedPeriod = h >= 12 ? 'PM' : 'AM';
      this._selectedHour = h === 0 ? 12 : h > 12 ? h - 12 : h;
    } else {
      this._selectedHour = h;
    }
  }

  _toggleDropdown() {
    if (this.disabled || this.readonly) return;
    this.open = !this.open;
  }

  /**
   * Prepare the panel's state whenever `open` turns true, on *either* path.
   *
   * Not in `_toggleDropdown`, which is only the click path: `el.open = true`
   * (documented and supported: "Reflected so it can be opened
   * programmatically") would produce a panel that skipped its own setup, with
   * no highlighted time despite having one (finding #59). `arc-select` does
   * its open-side work from a lifecycle hook, which is the pattern here.
   *
   * `willUpdate` rather than `updated`: these are reactive state, so computing
   * them before render folds into the same update instead of scheduling a
   * second one.
   */
  willUpdate(changed) {
    super.willUpdate(changed);
    if (changed.has('readonly') && this.readonly && this.open) {
      this.open = false;
    }
    if ((changed.has('open') && this.open) || changed.has('value') || changed.has('format')) {
      this._syncFromValue();
      if (changed.has('open') && this.open) {
        this._hasOpened = true;
        this._focusedColumn = 'hour';
      }
    }
  }

  /** Convert current selection to 24h "HH:MM" string */
  _to24h(hour, minute, period) {
    let h = hour;
    if (this.format === '12h') {
      if (period === 'AM') {
        h = hour === 12 ? 0 : hour;
      } else {
        h = hour === 12 ? 12 : hour + 12;
      }
    }
    return `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }

  /** Parse "HH:MM" string to total minutes for comparison */
  _toMinutes(timeStr) {
    if (!timeStr) return null;
    const parts = timeStr.split(':');
    if (parts.length !== 2) return null;
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (isNaN(h) || isNaN(m)) return null;
    return h * 60 + m;
  }

  _isDisabledTime(timeStr) {
    const t = this._toMinutes(timeStr);
    if (t === null) return false;
    const minT = this._toMinutes(this.min);
    const maxT = this._toMinutes(this.max);
    if (minT !== null && t < minT) return true;
    if (maxT !== null && t > maxT) return true;
    return false;
  }

  _selectHour(hour) {
    if (this.disabled || this.readonly) return;
    this._selectedHour = hour;
    this._emitIfComplete();
  }

  _selectMinute(minute) {
    if (this.disabled || this.readonly) return;
    this._selectedMinute = minute;
    this._emitIfComplete();
  }

  _selectPeriod(period) {
    if (this.disabled || this.readonly) return;
    this._selectedPeriod = period;
    this._emitIfComplete();
  }

  _emitIfComplete() {
    if (this.disabled || this.readonly) return;
    if (this._selectedHour === null || this._selectedMinute === null) return;

    const newValue = this._to24h(this._selectedHour, this._selectedMinute, this._selectedPeriod);

    if (this._isDisabledTime(newValue)) return;

    this.value = newValue;
    this.open = false;
    this._updateFormValue();
    this.shadowRoot?.querySelector('input')?.focus();

    this.dispatchEvent(
      new CustomEvent('arc-change', {
        detail: { value: this.value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _formatDisplay(value) {
    if (!value) return '';
    const parts = value.split(':');
    if (parts.length !== 2) return value;
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (isNaN(h) || isNaN(m)) return value;

    if (this.format === '24h') {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }

    const period = h >= 12 ? 'PM' : 'AM';
    const displayH = h === 0 ? 12 : h > 12 ? h - 12 : h;
    return `${displayH}:${String(m).padStart(2, '0')} ${period}`;
  }

  _getHours() {
    if (this.format === '12h') {
      return Array.from({ length: 12 }, (_, i) => (i === 0 ? 12 : i));
    }
    return Array.from({ length: 24 }, (_, i) => i);
  }

  _getMinutes() {
    const step = Math.max(1, Math.min(60, this.step));
    const minutes = [];
    for (let m = 0; m < 60; m += step) {
      minutes.push(m);
    }
    return minutes;
  }

  _isHourDisabled(hour) {
    // Check if every possible minute in this hour is disabled
    const minutes = this._getMinutes();
    return minutes.every((m) => {
      const timeStr = this._to24h(hour, m, this._selectedPeriod);
      return this._isDisabledTime(timeStr);
    });
  }

  _isMinuteDisabled(minute) {
    if (this._selectedHour === null) return false;
    const timeStr = this._to24h(this._selectedHour, minute, this._selectedPeriod);
    return this._isDisabledTime(timeStr);
  }

  _isPeriodDisabled(period) {
    // Check if every hour+minute combo for this period is disabled
    const hours = this._getHours();
    const minutes = this._getMinutes();
    return hours.every((h) =>
      minutes.every((m) => {
        const timeStr = this._to24h(h, m, period);
        return this._isDisabledTime(timeStr);
      }),
    );
  }

  /** Value that should be the single tab stop for a column (roving tabindex) */
  _tabStopFor(options, selected, isDisabled) {
    if (selected !== null && options.includes(selected) && !isDisabled(selected)) return selected;
    const first = options.find((o) => !isDisabled(o));
    return first !== undefined ? first : null;
  }

  _handleColumnKeydown(e, _column) {
    const { key } = e;

    if (key === 'Tab') {
      // Let default tab behavior move between columns
      return;
    }

    if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {
      e.preventDefault();
      const buttons = [...e.currentTarget.querySelectorAll('button:not(.disabled)')];
      if (!buttons.length) return;
      const currentIndex = buttons.indexOf(e.target);
      let nextIndex;
      if (key === 'ArrowDown') {
        nextIndex = currentIndex < buttons.length - 1 ? currentIndex + 1 : 0;
      } else if (key === 'ArrowUp') {
        nextIndex = currentIndex > 0 ? currentIndex - 1 : buttons.length - 1;
      } else if (key === 'Home') {
        nextIndex = 0;
      } else {
        nextIndex = buttons.length - 1;
      }
      const next = buttons[nextIndex];
      if (!next) return;
      // Move the roving tab stop along with focus
      buttons.forEach((b) => {
        b.tabIndex = -1;
      });
      next.tabIndex = 0;
      next.focus();
      next.scrollIntoView({ block: 'nearest' });
    }

    if (key === 'Enter') {
      e.preventDefault();
      e.target.click();
    }
  }

  updated(changed) {
    super.updated(changed);
    if (changed.has('open')) {
      this.open ? this._position.show() : this._position.hide();
      this.open ? this._dismiss.activate() : this._dismiss.deactivate();
    }
    if (changed.has('open') && this.open) {
      // Scroll selected items into view, then focus the hour tab stop
      this.updateComplete.then(() => {
        this.shadowRoot.querySelectorAll('.time-option.selected').forEach((el) => {
          el.scrollIntoView({ block: 'nearest' });
        });
        this.shadowRoot.querySelector('.column[aria-label="Hours"] button[tabindex="0"]')?.focus();
      });
    }
  }

  render() {
    const hours = this._getHours();
    const minutes = this._getMinutes();
    const is12h = this.format === '12h';
    const hourTabStop = this._tabStopFor(hours, this._selectedHour, (h) => this._isHourDisabled(h));
    const minuteTabStop = this._tabStopFor(minutes, this._selectedMinute, (m) =>
      this._isMinuteDisabled(m),
    );
    const periodTabStop = this._tabStopFor(['AM', 'PM'], this._selectedPeriod, (p) =>
      this._isPeriodDisabled(p),
    );

    return html`
      <div class="wrapper" part="base wrapper">
        ${this.label ? html`<label part="label">${this.label}</label>` : ''}

        <div class="input-wrapper" part="input-wrapper">
          <input
            part="input"
            type="text"
            readonly
            .value=${this._formatDisplay(this.value)}
            placeholder=${this.placeholder}
            ?disabled=${this.disabled}
            role="combobox"
            aria-haspopup="dialog"
            aria-expanded=${this.open ? 'true' : 'false'}
            aria-label=${this.label || 'Choose time'}
            @click=${this._toggleDropdown}
            @keydown=${this._onInputKeydown}
          />
          <span class="clock-icon" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.4"/>
              <path d="M8 4.75V8l2.25 1.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </span>
        </div>

        <div class="dropdown" part="dropdown" role="dialog" aria-label="Time picker" ?inert=${!this.open}>
          ${
            this.open || this._hasOpened
              ? html`
            <div class="columns">
              <div>
                <div class="column-label">${is12h ? 'Hr' : 'Hour'}</div>
                <div class="column" role="listbox" aria-label="Hours" @keydown=${(e) => this._handleColumnKeydown(e, 'hour')}>
                  ${hours.map((h) => {
                    const disabled = this._isHourDisabled(h);
                    const selected = this._selectedHour === h;
                    return html`
                      <button
                        class="time-option ${selected ? 'selected' : ''} ${disabled ? 'disabled' : ''}"
                        role="option"
                        aria-selected=${selected ? 'true' : 'false'}
                        ?disabled=${disabled}
                        tabindex=${!disabled && h === hourTabStop ? '0' : '-1'}
                        @click=${() => !disabled && this._selectHour(h)}
                      >${is12h ? h : String(h).padStart(2, '0')}</button>
                    `;
                  })}
                </div>
              </div>

              <div class="separator" aria-hidden="true">:</div>

              <div>
                <div class="column-label">Min</div>
                <div class="column" role="listbox" aria-label="Minutes" @keydown=${(e) => this._handleColumnKeydown(e, 'minute')}>
                  ${minutes.map((m) => {
                    const disabled = this._isMinuteDisabled(m);
                    const selected = this._selectedMinute === m;
                    return html`
                      <button
                        class="time-option ${selected ? 'selected' : ''} ${disabled ? 'disabled' : ''}"
                        role="option"
                        aria-selected=${selected ? 'true' : 'false'}
                        ?disabled=${disabled}
                        tabindex=${!disabled && m === minuteTabStop ? '0' : '-1'}
                        @click=${() => !disabled && this._selectMinute(m)}
                      >${String(m).padStart(2, '0')}</button>
                    `;
                  })}
                </div>
              </div>

              ${
                is12h
                  ? html`
                <div>
                  <div class="column-label">&nbsp;</div>
                  <div class="column" role="listbox" aria-label="AM or PM" @keydown=${(e) => this._handleColumnKeydown(e, 'period')}>
                    ${['AM', 'PM'].map((p) => {
                      const disabled = this._isPeriodDisabled(p);
                      const selected = this._selectedPeriod === p;
                      return html`
                        <button
                          class="time-option ${selected ? 'selected' : ''} ${disabled ? 'disabled' : ''}"
                          role="option"
                          aria-selected=${selected ? 'true' : 'false'}
                          ?disabled=${disabled}
                          tabindex=${!disabled && p === periodTabStop ? '0' : '-1'}
                          @click=${() => !disabled && this._selectPeriod(p)}
                        >${p}</button>
                      `;
                    })}
                  </div>
                </div>
              `
                  : ''
              }
            </div>
          `
              : ''
          }
        </div>
      </div>
    `;
  }
}
