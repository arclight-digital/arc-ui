import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { monthNames, weekdayNames, firstDayOfWeek, weekdayOffset } from '../shared/date-names.js';
import { PositionController } from '../shared/position-controller.js';
import { managedPanelStyles } from '../shared/position-styles.js';
import { FormControlMixin } from '../shared/form-control-mixin.js';
import { DismissController } from '../shared/dismiss-controller.js';
import { DeclaredPropsMixin, flag, oneOf, list, int } from '../shared/props.js';

/**
 * Dual-calendar picker for selecting a start/end date range with presets and full keyboard
 * navigation.
 *
 * @tag arc-date-range-picker
 * @status beta
 * @prop {string} start - Range start date as an ISO string (YYYY-MM-DD). Empty when unset. Set both start and end to pre-select a range.
 * @prop {string} end - Range end date as an ISO string (YYYY-MM-DD). Empty when unset or while an end date is pending.
 * @prop {string} value - Read-derived ISO 8601 interval ("start/end") when both dates are set, otherwise an empty string. This is the value submitted with forms. Assigning "start/end" sets both dates.
 * @prop {string} min - Minimum selectable date as an ISO string. Earlier days are dimmed and non-interactive.
 * @prop {string} max - Maximum selectable date as an ISO string. Later days are dimmed and non-interactive.
 * @prop {number} months - Number of month panels shown in the popup. Panels sit side by side and stack vertically when the popup is too narrow.
 * @prop {Array<{label:string,days:number}>} presets - Quick ranges rendered as a left rail. Each preset selects the last N days ending today and closes the popup. Hidden when empty.
 * @prop {string} placeholder - Placeholder text shown in the input when no range is selected.
 * @prop {string} label - Label text rendered above the input in uppercase accent font styling.
 * @prop {string} name - Form field name used when the interval value is submitted with a form.
 * @prop {boolean} required - Marks the control invalid (valueMissing) until a complete range is selected.
 * @prop {boolean} disabled - Disables the picker, dims it to 50% opacity, and keeps the popup closed.
 * @prop {boolean} open - Whether the calendar dropdown is visible. Reflected so it can be opened programmatically or styled from CSS. Held at `false` while `disabled`.
 * @prop {'sm' | 'md' | 'lg'} size - Control size. `md` is the default; `sm` and `lg` scale the field padding.
 * @fires {CustomEvent<{ value: string, start: string, end: string }>} arc-change - Fired when a complete range is committed (second day clicked or preset applied). `detail.value` is the ISO 8601 interval string, the same shape as the `value` property; `start` and `end` carry the two ends separately.
 * @slot none
 * @csspart base - The root element.
 * @csspart calendar
 * @csspart panel-title
 * @csspart day
 * @csspart wrapper
 * @csspart label
 * @csspart input-wrapper
 * @csspart input
 * @csspart panel
 * @csspart presets
 * @csspart preset
 * @csspart header
 * @prop {string} locale - BCP 47 tag used for month and weekday names. Defaults to the document's `lang`, then the browser's language.
 * @prop {number} firstDayOfWeek - Which day the week starts on, 1 = Monday … 7 = Sunday. Defaults to the locale's own convention.
 */
export class ArcDateRangePicker extends DeclaredPropsMixin(FormControlMixin(LitElement)) {
  /** Runs its own constraint logic and owns the whole validity flag set. */
  static autoValidates = false;

  static properties = {
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),

    locale: { type: String },
    firstDayOfWeek: oneOf([0, 1, 2, 3, 4, 5, 6, 7], {
      default: 0,
      attribute: 'first-day-of-week',
    }),
    start: { type: String },
    end: { type: String },
    value: { type: String, noAccessor: true },
    name: { type: String, reflect: true },
    min: { type: String },
    max: { type: String },
    months: int({ default: 2, min: 1, clamp: 'toRange' }),
    presets: list(),
    placeholder: { type: String },
    // NOT flag(): a form-associated custom element whose `disabled` content
    // attribute is merely *present* is "actually disabled" per the HTML spec,
    // so the platform calls formDisabledCallback(true) and the mixin sets the
    // property back. `disabled="false"` is a disabled control here for exactly
    // the reason it is on a native <input>. Native semantics win; see
    // shared/props.js.
    disabled: { type: Boolean, reflect: true },
    required: flag(false),
    label: { type: String },
    open: flag(false, { blockedBy: 'disabled' }),
    _viewMonth: { state: true },
    _viewYear: { state: true },
    _focusedIso: { state: true },
    _previewIso: { state: true },
    _announcement: { state: true },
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
        min-height: var(--touch-min);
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

      .calendar-icon {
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
        width: max-content;
        max-width: min(720px, calc(100vw - var(--space-lg)));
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

      .layout {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-sm);
      }

      .presets {
        display: flex;
        flex-direction: column;
        gap: 2px;
        flex: 0 0 auto;
        min-width: 132px;
        padding: var(--space-xs);
        border-inline-end: 1px solid var(--border-default);
      }

      .preset {
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        text-align: start;
        color: var(--text-secondary);
        background: none;
        border: none;
        border-radius: var(--radius-sm);
        padding: var(--space-xs) var(--space-sm);
        min-height: var(--touch-min);
        cursor: pointer;
        transition: background var(--transition-fast), color var(--transition-fast);
      }

      .preset:hover {
        background: var(--surface-overlay);
        color: var(--text-primary);
      }

      .preset:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
      }

      .calendars {
        flex: 1 1 auto;
        min-width: 0;
      }

      .calendar-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: var(--space-xs) var(--space-xs) 0;
      }

      .nav-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: none;
        border: none;
        color: var(--text-secondary);
        cursor: pointer;
        padding: var(--space-xs);
        border-radius: var(--radius-sm);
        transition: color var(--transition-fast), background var(--transition-fast);
      }

      .nav-btn:hover {
        color: var(--text-primary);
        background: var(--surface-overlay);
      }

      .nav-btn:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
      }

      /* Panels sit side by side; they wrap into a vertical stack when the
         available width falls below roughly two panel widths (~640px). */
      .panels {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-md);
        padding: 0 var(--space-xs) var(--space-xs);
      }

      .panel {
        flex: 1 1 264px;
        min-width: 264px;
      }

      .panel-title {
        font-family: var(--font-label);
        font-weight: var(--font-label-weight, 600);
        font-size: var(--_text-xs);
        letter-spacing: var(--label-spacing);
        text-transform: uppercase;
        color: var(--text-primary);
        text-align: center;
        padding: var(--space-xs) 0;
        margin-bottom: var(--space-xs);
      }

      .weekdays {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        text-align: center;
        margin-bottom: var(--space-xs);
      }

      .weekday {
        font-size: var(--_text-xs);
        font-weight: var(--font-label-weight, 600);
        color: var(--text-muted);
        padding: var(--space-xs) 0;
        text-transform: uppercase;
        letter-spacing: var(--ui-accent-spacing);
      }

      /* No column gap: in-range backgrounds must form a continuous bar */
      .days {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        gap: 2px 0;
      }

      .day {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 36px;
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        color: var(--text-secondary);
        background: none;
        border: none;
        border-radius: var(--radius-full);
        corner-shape: round;
        cursor: pointer;
        transition: background var(--transition-fast), color var(--transition-fast);
        position: relative;
      }

      .day:hover:not(.disabled):not(.empty):not(.in-range):not(.selected) {
        background: var(--surface-overlay);
        color: var(--text-primary);
      }

      .day:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
      }

      .day.today {
        box-shadow: inset 0 0 0 1px var(--border-bright);
      }

      .day.in-range,
      .day.range-start,
      .day.range-end {
        background: rgba(var(--interactive-rgb), 0.08);
        color: var(--text-primary);
        border-radius: 0;
      }

      .day.range-start {
        border-start-start-radius: var(--radius-full);
        border-end-start-radius: var(--radius-full);
      }
      .day.range-end {
        border-start-end-radius: var(--radius-full);
        border-end-end-radius: var(--radius-full);
      }
      .day.range-start.range-end { border-radius: var(--radius-full); }

      .day.selected {
        background: var(--interactive);
        color: var(--on-accent);
        font-weight: var(--font-label-weight, 600);
      }

      .day.selected.today {
        box-shadow: none;
      }

      .day.disabled {
        color: var(--text-muted);
        opacity: 0.3;
        cursor: default;
      }

      .day.empty {
        visibility: hidden;
      }

      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        border: 0;
      }

      @media (prefers-reduced-motion: reduce) {
        .dropdown, .day, .preset, .nav-btn, input { transition: none; }
      }
    `,
    managedPanelStyles('dropdown', {
      closedTransform: 'translateY(-4px)',
      duration: 'var(--duration-fast)',
    }),
  ];

  constructor() {
    super();
    this.locale = '';
    this.start = '';
    this.end = '';
    this.name = '';
    this.min = '';
    this.max = '';
    this.placeholder = 'Select date range';
    this.disabled = false;
    this.label = '';
    this._viewMonth = null;
    this._viewYear = null;
    this._focusedIso = null;
    this._previewIso = null;
    this._announcement = '';
    this._savedRange = null;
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
      // Two calendars side by side size to their own content, left-aligned with
      // the field; same as date-picker.
      align: () => 'start',
      offset: 4,
    });
  }
  /** The week's first day: an explicit prop, else whatever the locale says. */
  get _firstDay() {
    return this.firstDayOfWeek || firstDayOfWeek(this.locale || undefined);
  }

  /** ISO 8601 interval ("start/end") when the range is complete, else ''. */
  get value() {
    return this.start && this.end ? `${this.start}/${this.end}` : '';
  }

  set value(v) {
    const [s = '', e = ''] = (v || '').split('/');
    this.start = s;
    this.end = e;
  }

  _formValue() {
    return this.value || null;
  }

  _formResetState() {
    return { start: this.start, end: this.end };
  }

  connectedCallback() {
    super.connectedCallback();
    if (this._viewMonth === null || this._viewYear === null) {
      const today = new Date();
      this._viewMonth = today.getMonth();
      this._viewYear = today.getFullYear();
    }
  }

  _onInputKeydown(e) {
    if (this.disabled || this.readonly) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (!this.open) this.open = true;
    }
  }

  get _monthCount() {
    return this.months;
  }

  _toggleDropdown() {
    if (this.disabled || this.readonly) return;
    this.open = !this.open;
  }

  /**
   * Anchor the calendar whenever `open` turns true, on *either* path.
   *
   * This used to live in `_toggleDropdown`, which is only the click path, so
   * `el.open = true` (documented and supported) showed today's month rather
   * than the month the range starts in, and kept the previous preview highlight.
   * Finding #59.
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
    if (this.open) this._hasOpened = true;
    if (!changed.has('open')) return;

    if (!this.open) {
      // Closing before the second click completes restores the previously
      // committed range so an abandoned click never wipes it out.
      if (this._savedRange && !this.end) {
        this.start = this._savedRange.start;
        this.end = this._savedRange.end;
      }
      this._savedRange = null;
      this._previewIso = null;
      return;
    }

    this._focusedIso = null;
    this._previewIso = null;
    const anchor = this.start || this.end;
    if (anchor) {
      const d = new Date(anchor + 'T00:00:00');
      if (!isNaN(d)) {
        this._viewMonth = d.getMonth();
        this._viewYear = d.getFullYear();
      }
    }
  }

  _prevMonth() {
    if (this._viewMonth === 0) {
      this._viewMonth = 11;
      this._viewYear--;
    } else {
      this._viewMonth--;
    }
  }

  _nextMonth() {
    if (this._viewMonth === 11) {
      this._viewMonth = 0;
      this._viewYear++;
    } else {
      this._viewMonth++;
    }
  }

  _selectDay(iso) {
    if (this.disabled || this.readonly || this._isDisabledDate(iso)) return;
    this._focusedIso = iso;

    if (!this.start || (this.start && this.end)) {
      // First click, or third click starting a new range. Snapshot any existing
      // committed range so dismissing before the second click restores it.
      this._savedRange = this.start && this.end ? { start: this.start, end: this.end } : null;
      this.start = iso;
      this.end = '';
      this._previewIso = null;
      this._announcement = 'Start date set. Choose end date.';
      return;
    }

    // Second click: commit the range (auto-swap if before start)
    this._savedRange = null;
    if (iso < this.start) {
      this.end = this.start;
      this.start = iso;
    } else {
      this.end = iso;
    }
    this._previewIso = null;
    this._announcement = `Range: ${this._dayAriaLabel(this.start)} to ${this._dayAriaLabel(this.end)}.`;
    this.open = false;
    this._updateFormValue();
    this._syncValidity();
    this.shadowRoot.querySelector('input')?.focus();

    this.dispatchEvent(
      new CustomEvent('arc-change', {
        // `detail.value` is the control's value: the ISO 8601 interval string
        // `this.value` returns, not a second shape named after it. It carried
        // `{ start, end }`, so reading `e.detail.value` and reading `el.value`
        // on the same component gave two different types (finding #45), which
        // defeats the point of the canonical key: one generic handler reading
        // detail.value on every emitter. `start`/`end` stay alongside.
        detail: { value: this.value, start: this.start, end: this.end },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _applyPreset(preset) {
    if (this.disabled || this.readonly) return;
    const days = Number(preset?.days);
    if (!Number.isFinite(days) || days < 1) return;
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(startDate.getDate() - (Math.floor(days) - 1));
    let startIso = this._toISO(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    let endIso = this._toISO(today.getFullYear(), today.getMonth(), today.getDate());
    if (this.min && startIso < this.min) startIso = this.min;
    if (this.max && endIso > this.max) endIso = this.max;
    if (startIso > endIso) return;
    this._savedRange = null;
    this.start = startIso;
    this.end = endIso;
    this._previewIso = null;
    this._announcement = `Range: ${this._dayAriaLabel(this.start)} to ${this._dayAriaLabel(this.end)}.`;
    this.open = false;
    this._updateFormValue();
    this._syncValidity();
    this.shadowRoot.querySelector('input')?.focus();

    this.dispatchEvent(
      new CustomEvent('arc-change', {
        // `detail.value` is the control's value: the ISO 8601 interval string
        // `this.value` returns, not a second shape named after it. It carried
        // `{ start, end }`, so reading `e.detail.value` and reading `el.value`
        // on the same component gave two different types (finding #45), which
        // defeats the point of the canonical key: one generic handler reading
        // detail.value on every emitter. `start`/`end` stay alongside.
        detail: { value: this.value, start: this.start, end: this.end },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _isDisabledDate(iso) {
    if (this.min && iso < this.min) return true;
    if (this.max && iso > this.max) return true;
    return false;
  }

  _toISO(year, month, day) {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  _formatDisplay() {
    if (!this.start && !this.end) return '';
    const locale = this.locale || 'en-US';
    const fmt = (iso, opts) => {
      const d = new Date(iso + 'T00:00:00');
      if (isNaN(d)) return iso;
      try {
        return new Intl.DateTimeFormat(locale, opts).format(d);
      } catch {
        return new Intl.DateTimeFormat('en-US', opts).format(d);
      }
    };
    const full = { month: 'short', day: 'numeric', year: 'numeric' };
    if (this.start && !this.end) return `${fmt(this.start, full)} – `;
    if (!this.start) return fmt(this.end, full);
    const sameYear = this.start.slice(0, 4) === this.end.slice(0, 4);
    const startStr = fmt(this.start, sameYear ? { month: 'short', day: 'numeric' } : full);
    return `${startStr} – ${fmt(this.end, full)}`;
  }

  /** Visible months as { month, year } starting at the current view. */
  _visibleMonths() {
    const panels = [];
    for (let i = 0; i < this._monthCount; i++) {
      const d = new Date(this._viewYear, this._viewMonth + i, 1);
      panels.push({ month: d.getMonth(), year: d.getFullYear() });
    }
    return panels;
  }

  /** Day cells for one panel; outside-month cells render as hidden fillers
      so a date never appears twice across adjacent panels. */
  _buildPanelDays(year, month) {
    // Leading blanks count from the locale's first day, not from Sunday.
    const firstDay = weekdayOffset(new Date(year, month, 1), this._firstDay);
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const today = new Date();
    const todayISO = this._toISO(today.getFullYear(), today.getMonth(), today.getDate());

    const days = [];
    for (let i = 0; i < firstDay; i++) days.push({ empty: true });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = this._toISO(year, month, d);
      days.push({
        day: d,
        iso,
        today: iso === todayISO,
        disabled: this._isDisabledDate(iso),
      });
    }
    const remaining = 42 - days.length;
    for (let i = 0; i < remaining; i++) days.push({ empty: true });
    return days;
  }

  /** The displayed range [lo, hi]: committed, or a hover/focus preview. */
  _displayRange() {
    if (this.start && this.end) {
      return this.start <= this.end
        ? { lo: this.start, hi: this.end }
        : { lo: this.end, hi: this.start };
    }
    if (this.start && this._previewIso && this._previewIso !== this.start) {
      return this._previewIso < this.start
        ? { lo: this._previewIso, hi: this.start }
        : { lo: this.start, hi: this._previewIso };
    }
    if (this.start) return { lo: this.start, hi: this.start };
    return null;
  }

  /** ISO of the single day button acting as the roving tab stop. */
  _getTabStopIso(allDays) {
    const enabled = (iso) => allDays.some((d) => d.iso === iso && !d.disabled);
    if (this._focusedIso && enabled(this._focusedIso)) return this._focusedIso;
    if (this.start && enabled(this.start)) return this.start;
    if (this.end && enabled(this.end)) return this.end;
    const today = allDays.find((d) => d.today && !d.disabled);
    if (today) return today.iso;
    const first = allDays.find((d) => !d.empty && !d.disabled);
    return first ? first.iso : null;
  }

  /** Human-readable label, e.g. "July 13, 2026, range start" */
  _dayAriaLabel(iso, suffix = '', monthsLong = monthNames('long', this.locale || undefined)) {
    const [y, m, d] = iso.split('-').map(Number);
    return `${monthsLong[m - 1]} ${d}, ${y}${suffix}`;
  }

  /** Page the view so the given date is visible, keeping it in the
      nearest edge panel. */
  _ensureVisible(d) {
    const first = new Date(this._viewYear, this._viewMonth, 1);
    const afterLast = new Date(this._viewYear, this._viewMonth + this._monthCount, 1);
    if (d < first) {
      this._viewMonth = d.getMonth();
      this._viewYear = d.getFullYear();
    } else if (d >= afterLast) {
      const target = new Date(d.getFullYear(), d.getMonth() - (this._monthCount - 1), 1);
      this._viewMonth = target.getMonth();
      this._viewYear = target.getFullYear();
    }
  }

  _onDaysKeydown(e) {
    const iso = e.target?.dataset?.iso;
    if (!iso) return;

    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return;

    let handled = true;
    switch (e.key) {
      case 'ArrowRight':
        d.setDate(d.getDate() + 1);
        break;
      case 'ArrowLeft':
        d.setDate(d.getDate() - 1);
        break;
      case 'ArrowDown':
        d.setDate(d.getDate() + 7);
        break;
      case 'ArrowUp':
        d.setDate(d.getDate() - 7);
        break;
      // Row ends are relative to where the week starts, so this has to go
      // through weekdayOffset rather than the Sunday-based getDay().
      case 'Home':
        d.setDate(d.getDate() - weekdayOffset(d, this._firstDay));
        break;
      case 'End':
        d.setDate(d.getDate() + (6 - weekdayOffset(d, this._firstDay)));
        break;
      case 'PageUp':
        this._shiftMonthClamped(d, -1);
        break;
      case 'PageDown':
        this._shiftMonthClamped(d, 1);
        break;
      default:
        handled = false;
    }

    if (!handled) return;
    e.preventDefault();

    const nextIso = this._toISO(d.getFullYear(), d.getMonth(), d.getDate());
    if (this._isDisabledDate(nextIso)) return;

    this._focusedIso = nextIso;
    if (this.start && !this.end) this._previewIso = nextIso;
    this._ensureVisible(d);

    this.updateComplete.then(() => {
      this.shadowRoot.querySelector(`.day[data-iso="${nextIso}"]`)?.focus();
    });
  }

  /** Move a Date by whole months, clamping the day to the target month's end. */
  _shiftMonthClamped(d, delta) {
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + delta);
    const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, daysInMonth));
  }

  _onDaysOver(e) {
    const iso = e.target?.dataset?.iso;
    if (iso && this.start && !this.end && !this._isDisabledDate(iso)) {
      this._previewIso = iso;
    }
  }

  _onDaysLeave() {
    // Fall back to the keyboard-focused preview if the grid still has focus
    const active = this.shadowRoot.activeElement;
    this._previewIso = (this.start && !this.end && active?.dataset?.iso) || null;
  }

  _syncValidity() {
    const anchor = this.shadowRoot?.querySelector('input') ?? undefined;
    if (this.required && !(this.start && this.end)) {
      this._setValidity({ valueMissing: true }, 'Please select a date range.', anchor);
    } else {
      this._setValidity({});
    }
  }

  updated(changed) {
    super.updated(changed);
    if (changed.has('open')) {
      this.open ? this._position.show() : this._position.hide();
    }
    // The submitted value tracks `start`/`end`, not `value`, so the mixin's
    // value-watch never fires for this control; sync locally.
    if (changed.has('start') || changed.has('end')) {
      this._updateFormValue();
    }
    if (changed.has('start') || changed.has('end') || changed.has('required')) {
      this._syncValidity();
    }
    if (changed.has('open')) {
      if (this.open) {
        this._dismiss.activate();
        this.updateComplete.then(() => {
          this.shadowRoot.querySelector('.day[tabindex="0"]')?.focus();
        });
      } else {
        this._dismiss.deactivate();
      }
    }
  }

  _renderPanel(panel, tabStopIso, range, monthsLong, weekdays) {
    const days = this._buildPanelDays(panel.year, panel.month);
    const committed = Boolean(this.start && this.end);

    return html`
      <div
        class="panel"
        part="calendar"
        role="group"
        aria-label="${monthsLong[panel.month]} ${panel.year}"
      >
        <div class="panel-title" part="panel-title">
          ${monthsLong[panel.month]} ${panel.year}
        </div>
        <div class="weekdays">
          ${weekdays.map((d) => html`<span class="weekday">${d}</span>`)}
        </div>
        <div
          class="days"
          @keydown=${this._onDaysKeydown}
          @mouseover=${this._onDaysOver}
          @mouseleave=${this._onDaysLeave}
        >
          ${days.map((d) => {
            if (d.empty) return html`<span class="day empty" aria-hidden="true"></span>`;

            const isStart = d.iso === this.start;
            const isEnd = d.iso === this.end;
            const isLo = range && d.iso === range.lo;
            const isHi = range && d.iso === range.hi;
            const inRange = range && d.iso > range.lo && d.iso < range.hi;
            const selected = isStart || isEnd;
            const suffix = isStart
              ? ', range start'
              : isEnd
                ? ', range end'
                : !committed && (isLo || isHi) && range.lo !== range.hi
                  ? ', range end'
                  : '';

            return html`
              <button
                class="day ${d.today ? 'today' : ''} ${selected ? 'selected' : ''}
                  ${inRange ? 'in-range' : ''} ${isLo && range.lo !== range.hi ? 'range-start' : ''}
                  ${isHi && range.lo !== range.hi ? 'range-end' : ''} ${d.disabled ? 'disabled' : ''}"
                type="button"
                part="day"
                ?disabled=${d.disabled}
                tabindex=${d.iso === tabStopIso ? '0' : '-1'}
                data-iso=${d.iso}
                @click=${() => this._selectDay(d.iso)}
                aria-label="${this._dayAriaLabel(d.iso, suffix, monthsLong)}"
                aria-pressed=${selected ? 'true' : 'false'}
              >${d.day}</button>
            `;
          })}
        </div>
      </div>
    `;
  }

  render() {
    const locale = this.locale || undefined;
    const monthsLong = monthNames('long', locale);
    const weekdays = weekdayNames('short', locale, this._firstDay);
    const panels = this._visibleMonths();
    const allDays = panels
      .flatMap((p) => this._buildPanelDays(p.year, p.month))
      .filter((d) => !d.empty);
    const tabStopIso = this._getTabStopIso(allDays);
    const range = this._displayRange();
    const hasPresets = Array.isArray(this.presets) && this.presets.length > 0;

    return html`
      <div class="wrapper" part="base wrapper">
        ${this.label ? html`<label part="label">${this.label}</label>` : ''}

        <div class="input-wrapper" part="input-wrapper">
          <input
            part="input"
            type="text"
            readonly
            .value=${this._formatDisplay()}
            placeholder=${this.placeholder}
            ?disabled=${this.disabled}
            role="combobox"
            aria-haspopup="dialog"
            aria-expanded=${this.open ? 'true' : 'false'}
            aria-required=${this.required ? 'true' : 'false'}
            aria-label=${this.label || 'Choose date range'}
            @click=${this._toggleDropdown}
            @keydown=${this._onInputKeydown}
          />
          <span class="calendar-icon" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <rect x="2" y="3" width="12" height="11" rx="2" stroke="currentColor" stroke-width="1.4"/>
              <path d="M5 1.75v2.5M11 1.75v2.5M2 6.5h12" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
            </svg>
          </span>
        </div>

        <div class="sr-only" role="status" aria-live="polite">${this._announcement}</div>

        <div class="dropdown" part="panel" role="dialog" aria-label="Date range picker" ?inert=${!this.open}>
          ${
            this.open || this._hasOpened
              ? html`
            <div class="layout">
              ${
                hasPresets
                  ? html`
                <div class="presets" part="presets" role="group" aria-label="Quick ranges">
                  ${this.presets.map(
                    (p) => html`
                    <button class="preset" type="button" part="preset" @click=${() => this._applyPreset(p)}>
                      ${p.label}
                    </button>
                  `,
                  )}
                </div>
              `
                  : ''
              }

              <div class="calendars">
                <div class="calendar-header" part="header">
                  <button class="nav-btn" type="button" @click=${this._prevMonth} aria-label="Previous month">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path d="M10 4L6 8l4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                  </button>
                  <button class="nav-btn" type="button" @click=${this._nextMonth} aria-label="Next month">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path d="M6 4l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                  </button>
                </div>
                <div class="panels">
                  ${panels.map((p) => this._renderPanel(p, tabStopIso, range, monthsLong, weekdays))}
                </div>
              </div>
            </div>
          `
              : ''
          }
        </div>
      </div>
    `;
  }
}
