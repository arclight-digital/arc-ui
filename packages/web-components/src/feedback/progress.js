import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, flag, num, oneOf } from '../shared/props.js';

/**
 * Progress indicator as a bar or spinner, with determinate and indeterminate modes. Shows
 * completion state for uploads, installations, and long-running operations.
 *
 * @tag arc-progress
 * @status stable
 * @prop {number} value - Current completion percentage from 0 to 100. Only meaningful in determinate mode. The bar fills proportionally and aria-valuenow updates to match, giving screen readers a live reading.
 * @prop {'bar' | 'spinner'} variant - Selects the visual shape. Bar renders a horizontal track with a fill that grows from left to right, best for wide containers and known percentages. Spinner renders a circular indicator suited to compact inline or button contexts.
 * @prop {'sm' | 'md' | 'lg'} size - Controls the thickness of the bar track or the diameter of the spinner. Small (sm) fits inside table cells and tight layouts. Medium (md) is the standard default. Large (lg) is appropriate for page-level or hero loading states.
 * @prop {boolean} indeterminate - When true, the bar pulses or the spinner loops without a fixed endpoint. Use this when the total work is unknown. Switch to determinate (indeterminate=false) and set a value as soon as real progress data becomes available.
 * @prop {string} label - Accessible label text applied as aria-label on the underlying progressbar role element. This is the only way screen readers can convey the purpose of the indicator. Always provide a meaningful label such as "Uploading report.pdf" rather than a generic "Loading".
 * @prop {boolean} showValue - Displays the current percentage value next to the label.
 * @slot none
 * @csspart base - The root element.
 * @csspart progress
 * @csspart label
 * @csspart spinner
 * @csspart value
 * @csspart track
 * @csspart fill
 */
export class ArcProgress extends DeclaredPropsMixin(LitElement) {
  static properties = {
    value: num({ default: 0, min: 0, max: 100, clamp: 'toRange' }),
    variant: oneOf(['bar', 'spinner']),
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),
    indeterminate: flag(false),
    showValue: flag(false, { attribute: 'show-value' }),
    label: { type: String },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }

      .progress__label {
        font-family: var(--font-label);
        font-weight: var(--font-label-weight, 600);
        font-size: var(--label-inline-size);
        letter-spacing: var(--label-inline-spacing);
        text-transform: uppercase;
        color: var(--text-muted);
        margin-bottom: var(--space-xs);
        display: block;
      }

      /* Bar */
      .progress__track {
        width: 100%;
        border-radius: var(--radius-full);
        background: var(--border-subtle);
        overflow: hidden;
      }

      :host([size="sm"]) .progress__track { height: 4px; }
      :host(:not([size="lg"]):not([size="sm"])) .progress__track,
      :host([size="md"]) .progress__track { height: 8px; }
      :host([size="lg"]) .progress__track { height: 12px; }

      .progress__fill {
        height: 100%;
        border-radius: var(--radius-full);
        background: var(--gradient-accent-text);
        transition: width var(--transition-base);
        box-shadow: var(--glow-sm);
      }

      :host([indeterminate]) .progress__fill {
        width: 30% !important;
        animation: progress-indeterminate 1.5s ease-in-out infinite;
      }

      /* Spinner */
      .progress__spinner {
        display: inline-block;
      }

      :host([size="sm"]) .progress__spinner { width: 20px; height: 20px; }
      :host(:not([size="lg"]):not([size="sm"])) .progress__spinner,
      :host([size="md"]) .progress__spinner { width: 32px; height: 32px; }
      :host([size="lg"]) .progress__spinner { width: 48px; height: 48px; }

      .progress__spinner svg {
        width: 100%;
        height: 100%;
        transform: rotate(-90deg);
      }

      :host([indeterminate]) .progress__spinner svg {
        transform: none;
        animation: spinner-rotate 1.4s linear infinite;
      }

      .progress__spinner-track {
        fill: none;
        stroke: var(--border-subtle);
        stroke-width: 3;
      }

      .progress__spinner-fill {
        fill: none;
        stroke: var(--accent-primary);
        stroke-width: 3;
        stroke-linecap: round;
        transition: stroke-dashoffset var(--transition-base);
      }

      :host([indeterminate]) .progress__spinner-fill {
        stroke-dasharray: 80, 200;
        stroke-dashoffset: 0;
        transition: none;
        animation: spinner-dash 1.4s ease-in-out infinite;
      }

      .progress__header {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: var(--space-sm);
        margin-bottom: var(--space-xs);
      }

      .progress__header .progress__label {
        margin-bottom: 0;
      }

      .progress__value {
        font-family: var(--font-mono);
        font-size: var(--_text-xs);
        color: var(--text-muted);
      }

      @keyframes progress-indeterminate {
        0%   { transform: translateX(-100%); }
        100% { transform: translateX(400%); }
      }

      @keyframes spinner-rotate {
        100% { transform: rotate(360deg); }
      }

      @keyframes spinner-dash {
        0%   { stroke-dasharray: 1, 200; stroke-dashoffset: 0; }
        50%  { stroke-dasharray: 80, 200; stroke-dashoffset: -35; }
        100% { stroke-dasharray: 80, 200; stroke-dashoffset: -125; }
      }

      @media (prefers-reduced-motion: reduce) {
        .progress__fill,
        .progress__spinner svg,
        .progress__spinner-fill {
          animation: none;
        }
      }
    `,
  ];

  constructor() {
    super();
    this.label = '';
  }

  render() {
    // Kept as a local for readability; `value` is now clamped on the state by
    // its declaration, so this no longer has to defend the render.
    const clampedValue = this.value;

    const hasHeader = this.label || (this.showValue && !this.indeterminate);
    const header = hasHeader
      ? html`
          <div class="progress__header">
            ${this.label ? html`<span class="progress__label" part="label">${this.label}</span>` : html`<span></span>`}
            ${this.showValue && !this.indeterminate ? html`<span class="progress__value" part="value">${clampedValue}%</span>` : ''}
          </div>
        `
      : '';

    if (this.variant === 'spinner') {
      const circumference = +(2 * Math.PI * 20).toFixed(2);
      const offset = +(circumference * (1 - clampedValue / 100)).toFixed(2);
      const fillStyle = this.indeterminate
        ? nothing
        : `stroke-dasharray: ${circumference}; stroke-dashoffset: ${offset}`;
      return html`
        <div part="base progress">
          ${header}
          <div
            class="progress__spinner"
            role="progressbar"
            aria-valuenow=${this.indeterminate ? nothing : clampedValue}
            aria-valuemin="0"
            aria-valuemax="100"
            aria-label=${this.label || 'Loading'}
            part="spinner"
          >
            <svg viewBox="0 0 44 44" aria-hidden="true">
              <circle class="progress__spinner-track" cx="22" cy="22" r="20"></circle>
              <circle
                class="progress__spinner-fill"
                cx="22"
                cy="22"
                r="20"
                style=${fillStyle}
              ></circle>
            </svg>
          </div>
        </div>
      `;
    }

    return html`
      <div part="base progress">
        ${header}
        <div
          class="progress__track"
          role="progressbar"
          aria-valuenow=${this.indeterminate ? nothing : clampedValue}
          aria-valuemin="0"
          aria-valuemax="100"
          aria-label=${this.label || 'Progress'}
          part="track"
        >
          <div
            class="progress__fill"
            style="width: ${this.indeterminate ? '30' : clampedValue}%"
            part="fill"
          ></div>
        </div>
      </div>
    `;
  }
}
