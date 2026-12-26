import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, oneOf, num, int } from '../shared/props.js';

/**
 * Smooth count-up/down number animation with formatting options.
 *
 * @tag arc-animated-number
 * @status stable
 * @prop {number} value - Target number to animate to
 * @prop {number} duration - Animation duration in milliseconds
 * @prop {string} prefix - String prepended before the number (e.g., "$")
 * @prop {string} suffix - String appended after the number (e.g., "%")
 * @prop {number} decimals - Number of fixed decimal places
 * @prop {'number' | 'currency' | 'percent'} format - Controls how the number is formatted using Intl.NumberFormat. Use currency with a prefix like $ or percent with a suffix like %.
 * @prop {string} locale - BCP 47 locale tag passed to Intl.NumberFormat for locale-aware number formatting (thousands separators, decimal marks).
 * @slot none
 * @csspart base - The root element.
 * @csspart value
 */
export class ArcAnimatedNumber extends DeclaredPropsMixin(LitElement) {
  static properties = {
    value: num({ default: 0, reflect: true }),
    duration: num({ default: 1000, min: 0, clamp: 'toRange' }),
    format: oneOf(['number', 'currency', 'percent']),
    prefix: { type: String },
    suffix: { type: String },
    decimals: int({ default: 0, min: 0, max: 20, clamp: 'toRange' }),
    locale: { type: String },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: inline-block;
        font-family: var(--font-mono);
        font-variant-numeric: tabular-nums;
      }

      .value {
        white-space: nowrap;
      }

      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
        border: 0;
      }
    `,
  ];

  constructor() {
    super();
    this.prefix = '';
    this.suffix = '';
    this.locale = 'en-US';

    /** @private */
    this._displayValue = 0;
    /** @private */
    this._rafId = null;
    /** @private */
    this._formatterKey = '';
    /** @private */
    this._formatter = null;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this._rafId != null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  willUpdate(changed) {
    if (changed.has('value')) {
      const raw = this.value;
      const parsed =
        raw === null ||
        raw === undefined ||
        typeof raw === 'boolean' ||
        (typeof raw === 'string' && raw.trim() === '')
          ? NaN
          : Number(raw);
      const target = Number.isFinite(parsed) ? parsed : 0;
      const oldVal = changed.get('value');
      if (oldVal === undefined) {
        // Initial render / hydration: match the server value without an immediate 0->N jump.
        this._displayValue = target;
      } else {
        this._animate(this._displayValue, target);
      }
    }
  }

  /** Exponential ease-out curve: fast initial change with a long deceleration tail. */
  _easeOutExpo(t) {
    return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
  }

  /**
   * Check if the user prefers reduced motion.
   *
   * Guarded on `window` rather than assuming it: this is reachable from
   * willUpdate, which Lit also runs on the server. Treating the server as
   * "reduced motion" is the right default anyway; there is no animation to
   * run there, only a final value to render.
   */
  _prefersReducedMotion() {
    if (typeof window === 'undefined') return true;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }

  /** Animate from `from` to `to`. */
  _animate(from, to) {
    if (this._rafId != null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }

    const safeTo = Number.isFinite(to) ? to : 0;
    const safeFrom = Number.isFinite(from) ? from : safeTo;

    // Skip animation when motion is reduced or duration is zero
    if (this._prefersReducedMotion() || this.duration <= 0) {
      this._displayValue = safeTo;
      this.requestUpdate();
      return;
    }

    const start = performance.now();
    const delta = safeTo - safeFrom;

    const step = (now) => {
      const elapsed = Math.max(0, now - start);
      const progress = Math.min(elapsed / this.duration, 1);
      const eased = this._easeOutExpo(progress);

      this._displayValue = safeFrom + delta * eased;
      this.requestUpdate();

      if (progress < 1) {
        this._rafId = requestAnimationFrame(step);
      } else {
        this._displayValue = safeTo;
        this._rafId = null;
        this.requestUpdate();
      }
    };

    this._rafId = requestAnimationFrame(step);
  }

  _getFormatter() {
    const useCurrency = this.format === 'currency' && !this.prefix;
    const key = `${this.locale}|${useCurrency ? 'USD' : 'num'}|${this.decimals}`;
    if (this._formatterKey !== key) {
      this._formatterKey = key;
      const opts = {
        minimumFractionDigits: this.decimals,
        maximumFractionDigits: this.decimals,
      };
      if (useCurrency) {
        opts.style = 'currency';
        opts.currency = 'USD';
      }
      try {
        this._formatter = new Intl.NumberFormat(this.locale, opts);
      } catch {
        this._formatter = null;
      }
    }
    return this._formatter;
  }

  /** Format a numeric value using the memoized Intl.NumberFormat. */
  _formatValue(value) {
    const safeVal = Number.isFinite(value) ? value : 0;
    const fmt = this._getFormatter();
    const formatted = fmt ? fmt.format(safeVal) : safeVal.toFixed(this.decimals);

    // Build the full string with prefix/suffix
    const parts = [];
    if (this.prefix) parts.push(this.prefix);
    parts.push(formatted);
    if (this.format === 'percent' && !this.suffix) {
      parts.push('%');
    } else if (this.suffix) {
      parts.push(this.suffix);
    }

    return parts.join('');
  }

  render() {
    return html`
      <span class="value" part="base value" aria-hidden="true">${this._formatValue(this._displayValue)}</span>
      <span class="sr-only" role="status" aria-live="polite">${this._formatValue(this.value)}</span>
    `;
  }
}
