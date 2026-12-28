import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { FormControlMixin } from '../shared/form-control-mixin.js';
import { DeclaredPropsMixin, oneOf } from '../shared/props.js';

let sliderIdCounter = 0;

/**
 * Range input slider with a label, live numeric value display, accent-primary fill track, and
 * customisable min/max/step.
 *
 * @tag arc-slider
 * @status stable
 * @prop {number} value - Current slider value. Reflected as an attribute and updated on user interaction.
 * @prop {number} min - Minimum allowed value at the left edge of the track.
 * @prop {number} max - Maximum allowed value at the right edge of the track.
 * @prop {number} step - Increment granularity. The value snaps to multiples of this number.
 * @prop {string} label - Label text displayed above the slider with the current value shown on the right.
 * @prop {boolean} disabled - Disables interaction, blocks pointer events, and reduces opacity to 50%.
 * @prop {boolean} readonly - Prevents dragging and arrow-key changes while the thumb stays focusable and the value still submits.
 * @prop {'sm' | 'md' | 'lg'} size - Control size. `md` is the default; `sm` and `lg` scale the track and thumb.
 * @fires {CustomEvent<{ value: number }>} arc-input - Fired continuously as the user drags the thumb. Use for real-time preview updates like adjusting opacity, volume, or a CSS property live.
 * @fires {CustomEvent<{ value: number }>} arc-change - Fired once when the user releases the thumb, indicating the final committed value. Use for persisting the value to a database or triggering an expensive operation.
 * @slot none
 * @csspart base - The root element.
 * @csspart slider
 * @csspart header
 * @csspart label
 * @csspart value
 * @csspart track
 * @csspart input
 */
export class ArcSlider extends DeclaredPropsMixin(FormControlMixin(LitElement)) {
  static properties = {
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),

    value: { type: Number, reflect: true },
    min: { type: Number },
    max: { type: Number },
    step: { type: Number },
    name: { type: String, reflect: true },
    // NOT flag(): a form-associated custom element whose `disabled` content
    // attribute is merely *present* is "actually disabled" per the HTML spec,
    // so the platform calls formDisabledCallback(true) and the mixin sets the
    // property back. `disabled="false"` is a disabled control here for exactly
    // the reason it is on a native <input>. Native semantics win; see
    // shared/props.js.
    disabled: { type: Boolean, reflect: true },
    label: { type: String },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }
      :host([disabled]) { pointer-events: none; opacity: 0.5; }

      .slider {
        display: flex;
        flex-direction: column;
        gap: var(--space-sm);
      }

      .slider__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }

      .slider__label {
        font-family: var(--font-label);
        font-size: var(--_text-xs);
        font-weight: var(--font-label-weight, 600);
        letter-spacing: var(--label-spacing);
        text-transform: uppercase;
        color: var(--text-muted);
        user-select: none;
      }

      .slider__value {
        font-family: var(--font-mono);
        font-size: var(--code-size);
        color: var(--interactive);
        font-weight: var(--font-label-weight, 600);
        /* Updates on every pointermove; proportional digits would change its
           width each frame and shift the label beside it. */
        font-variant-numeric: tabular-nums;
      }

      .slider__track {
        position: relative;
        width: 100%;
        display: flex;
        align-items: center;
      }

      input[type="range"] {
        -webkit-appearance: none;
        appearance: none;
        width: 100%;
        height: 6px;
        border-radius: var(--radius-full);
        corner-shape: round;
        background: linear-gradient(
          to right,
          var(--interactive) 0%,
          var(--interactive) var(--fill-percent, 0%),
          var(--border-default) var(--fill-percent, 0%),
          var(--border-default) 100%
        );
        outline: none;
        cursor: pointer;
        margin: 0;
        padding: 0;
        transition: filter var(--transition-fast);
      }

      input[type="range"]:hover,
      input[type="range"]:focus-visible {
        filter: drop-shadow(0 0 6px rgba(var(--interactive-rgb), 0.4));
      }

      input[type="range"]::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 20px;
        height: 20px;
        border-radius: var(--radius-full);
        corner-shape: round;
        background: var(--interactive);
        border: 2px solid var(--surface-primary);
        cursor: pointer;
        transition: box-shadow var(--transition-fast);
        box-shadow: var(--glow-xs);
      }

      input[type="range"]::-moz-range-thumb {
        width: 20px;
        height: 20px;
        border-radius: var(--radius-full);
        corner-shape: round;
        background: var(--interactive);
        border: 2px solid var(--surface-primary);
        cursor: pointer;
        transition: box-shadow var(--transition-fast);
        box-shadow: var(--glow-xs);
      }

      /* Sizes: the track thickness and the thumb, since a slider has no text
         to scale. md is the base rule above. The two thumb pseudo-elements
         cannot be combined into one selector: a browser that doesn't recognize
         one drops the whole rule. */
      :host([size="sm"]) input[type="range"] { height: 4px; }
      :host([size="sm"]) input[type="range"]::-webkit-slider-thumb { width: 16px; height: 16px; }
      :host([size="sm"]) input[type="range"]::-moz-range-thumb { width: 16px; height: 16px; }
      :host([size="lg"]) input[type="range"] { height: 8px; }
      :host([size="lg"]) input[type="range"]::-webkit-slider-thumb { width: 26px; height: 26px; }
      :host([size="lg"]) input[type="range"]::-moz-range-thumb { width: 26px; height: 26px; }

      input[type="range"]:hover::-webkit-slider-thumb,
      input[type="range"]:focus-visible::-webkit-slider-thumb {
        box-shadow: var(--interactive-focus-thumb);
      }

      input[type="range"]:hover::-moz-range-thumb,
      input[type="range"]:focus-visible::-moz-range-thumb {
        box-shadow: var(--interactive-focus-thumb);
      }

      input[type="range"]:focus-visible {
        outline: none;
      }

      input[type="range"]:focus-visible::-webkit-slider-thumb {
        box-shadow: var(--interactive-focus-ring), var(--interactive-focus-thumb);
      }

      input[type="range"]:focus-visible::-moz-range-thumb {
        box-shadow: var(--interactive-focus-ring), var(--interactive-focus-thumb);
      }

      input[type="range"]::-moz-range-track {
        height: 6px;
        border-radius: var(--radius-full);
        corner-shape: round;
        background: transparent;
      }

      @media (prefers-reduced-motion: reduce) {
        input[type="range"],
        input[type="range"]::-webkit-slider-thumb,
        input[type="range"]::-moz-range-thumb { transition: none; }
      }
    `,
  ];

  constructor() {
    super();
    this.value = 0;
    this.min = 0;
    this.max = 100;
    this.step = 1;
    this.name = '';
    this.disabled = false;
    this.label = '';
    this._fieldId = `arc-slider-${++sliderIdCounter}`;
  }

  _formValue() {
    return this.value == null ? null : String(this.value);
  }

  get _clampedValue() {
    const v = Number.isFinite(this.value) ? this.value : this.min;
    return Math.min(this.max, Math.max(this.min, v));
  }

  get _fillPercent() {
    const range = this.max - this.min;
    if (!Number.isFinite(range) || range <= 0) return 0;
    return Math.min(100, Math.max(0, ((this._clampedValue - this.min) / range) * 100));
  }

  _onInput(e) {
    // Native range inputs ignore the readonly attribute, so snap the thumb back.
    if (this.readonly) {
      e.target.value = String(this.value);
      return;
    }
    this.value = Number(e.target.value);
    this._updateFormValue();
    this.dispatchEvent(
      new CustomEvent('arc-input', {
        detail: { value: this.value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _onChange(e) {
    if (this.readonly) {
      e.target.value = String(this.value);
      return;
    }
    this.value = Number(e.target.value);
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
    const clamped = this._clampedValue;
    return html`
      <div class="slider" part="base slider">
        ${
          this.label
            ? html`
          <div class="slider__header" part="header">
            <label class="slider__label" for=${id} part="label">${this.label}</label>
            <span class="slider__value" part="value">${this.value}</span>
          </div>
        `
            : ''
        }
        <div class="slider__track" part="track">
          <input
            id=${id}
            type="range"
            min=${this.min}
            max=${this.max}
            step=${this.step}
            .value=${String(clamped)}
            ?disabled=${this.disabled}
            aria-label=${this.label || 'Slider'}
            aria-valuemin=${this.min}
            aria-valuemax=${this.max}
            aria-valuenow=${clamped}
            aria-readonly=${this.readonly ? 'true' : 'false'}
            style="--fill-percent: ${this._fillPercent}%"
            @input=${this._onInput}
            @change=${this._onChange}
            part="input"
          />
        </div>
      </div>
    `;
  }
}
