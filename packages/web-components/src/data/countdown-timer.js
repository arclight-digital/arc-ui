import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, flag } from '../shared/props.js';

/**
 * Live countdown to a target date/time with days, hours, minutes, and seconds segments.
 *
 * @tag arc-countdown-timer
 * @arc-group marketing
 * @status stable
 * @prop {string} target - ISO date string or parseable date for the countdown target
 * @prop {string} label - Optional label displayed above the countdown
 * @prop {string} expired - Text shown when the countdown reaches zero
 * @prop {boolean} hideZeroSegments - Hide leading segments that are zero
 * @fires {CustomEvent<void>} arc-expired - Fired when the countdown reaches zero
 * @slot none
 * @csspart base - The root element.
 * @csspart separator
 * @csspart segment
 * @csspart number
 * @csspart label
 * @csspart container
 */
export class ArcCountdownTimer extends DeclaredPropsMixin(LitElement) {
  static properties = {
    target: { type: String },
    label: { type: String },
    expired: { type: String },
    hideZeroSegments: flag(false, { attribute: 'hide-zero-segments' }),
    _days: { state: true },
    _hours: { state: true },
    _minutes: { state: true },
    _seconds: { state: true },
    _expired: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: inline-block; }

      .container {
        display: flex;
        align-items: center;
        gap: var(--space-md);
      }

      .top-label {
        display: block;
        font-family: var(--font-label);
        font-weight: var(--font-label-weight, 600);
        font-size: var(--_text-xs);
        letter-spacing: var(--label-spacing);
        text-transform: uppercase;
        text-align: center;
        margin-bottom: var(--space-md);
        background: var(--gradient-accent-text);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
      }

      .segment {
        position: relative;
        background: var(--surface-primary);
        border: 1px solid color-mix(in srgb, var(--border-subtle) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
        padding: var(--space-md) var(--space-lg);
        text-align: center;
        min-width: 72px;
        transition: box-shadow var(--transition-fast), transform var(--transition-fast);
      }

      .segment::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--border-subtle);
        clip-path: var(--_sq-ring-md, none);
      }

      .segment:hover {
        box-shadow: var(--interactive-hover);
      }

      .number {
        font-family: var(--font-mono);
        font-size: var(--numeral-size);
        font-weight: var(--numeral-weight, 200);
        font-variant-numeric: tabular-nums;
        line-height: var(--heading-lh);
        background: var(--gradient-accent-text);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
      }

      @media (forced-colors: active) {
        .top-label,
        .number {
          background: none;
          -webkit-text-fill-color: CanvasText;
          color: CanvasText;
        }
      }

      .segment-label {
        font-family: var(--font-label);
        font-weight: var(--font-label-weight, 600);
        font-size: var(--_text-xs);
        letter-spacing: var(--label-spacing);
        text-transform: uppercase;
        color: var(--text-ghost);
        margin-top: var(--space-xs);
      }

      .separator {
        color: var(--text-ghost);
        font-size: var(--_text-xl);
        font-weight: var(--numeral-weight, 200);
        user-select: none;
      }

      .expired-text {
        font-family: var(--font-label);
        font-weight: var(--font-label-weight, 600);
        font-size: var(--_text-xl);
        letter-spacing: var(--label-spacing);
        text-transform: uppercase;
        color: var(--text-muted);
      }
    `,
  ];

  constructor() {
    super();
    this.target = '';
    this.label = '';
    this.expired = 'Expired';
    this._days = 0;
    this._hours = 0;
    this._minutes = 0;
    this._seconds = 0;
    this._expired = false;
    this._intervalId = null;
  }

  connectedCallback() {
    super.connectedCallback();
    // Defer first client tick past SSR hydration so initial server markup matches.
    queueMicrotask(() => {
      if (this.isConnected) this._start();
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._stop();
  }

  updated(changed) {
    if (changed.has('target')) {
      this._expired = false;
      if (this.isConnected) this._start();
    }
  }

  _start() {
    this._stop();
    if (!this.target) return;
    const end = new Date(this.target).getTime();
    if (!Number.isFinite(end)) {
      this._days = 0;
      this._hours = 0;
      this._minutes = 0;
      this._seconds = 0;
      return;
    }
    this._tick();
    if (!this._expired) {
      this._intervalId = setInterval(() => this._tick(), 1000);
    }
  }

  _stop() {
    if (this._intervalId) {
      clearInterval(this._intervalId);
      this._intervalId = null;
    }
  }

  _tick() {
    if (!this.target) return;

    const now = Date.now();
    const end = new Date(this.target).getTime();
    if (!Number.isFinite(end)) {
      this._stop();
      return;
    }
    const diff = end - now;

    if (diff <= 0) {
      this._days = 0;
      this._hours = 0;
      this._minutes = 0;
      this._seconds = 0;
      this._stop();
      if (!this._expired) {
        this._expired = true;
        this.dispatchEvent(new CustomEvent('arc-expired', { bubbles: true, composed: true }));
      }
      return;
    }

    this._days = Math.floor(diff / 86400000);
    this._hours = Math.floor((diff % 86400000) / 3600000);
    this._minutes = Math.floor((diff % 3600000) / 60000);
    this._seconds = Math.floor((diff % 60000) / 1000);
  }

  _pad(n) {
    return String(n).padStart(2, '0');
  }

  _renderSegment(value, label, showSeparator) {
    return html`
      ${showSeparator ? html`<span class="separator" part="separator" aria-hidden="true">:</span>` : ''}
      <div class="segment" part="segment">
        <div class="number" part="number">${this._pad(value)}</div>
        <div class="segment-label" part="label">${label}</div>
      </div>
    `;
  }

  render() {
    const topLabel = this.label ? html`<div class="top-label">${this.label}</div>` : '';

    if (this._expired) {
      return html`
        ${topLabel}
        <div class="container" part="base container">
          <span class="expired-text" role="status" aria-live="polite">${this.expired}</span>
        </div>
      `;
    }

    // Build segments, hiding only leading zero segments and always keeping Sec visible
    const segments = [
      { value: this._days, label: 'Days' },
      { value: this._hours, label: 'Hours' },
      { value: this._minutes, label: 'Min' },
      { value: this._seconds, label: 'Sec' },
    ];

    let visibleCount = 0;

    return html`
      ${topLabel}
      <div class="container" part="base container">
        ${segments.map((seg, idx) => {
          if (
            this.hideZeroSegments &&
            idx < segments.length - 1 &&
            seg.value === 0 &&
            visibleCount === 0
          ) {
            return '';
          }
          const needsSep = visibleCount > 0;
          visibleCount++;
          return this._renderSegment(seg.value, seg.label, needsSep);
        })}
      </div>
    `;
  }
}
