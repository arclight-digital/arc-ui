import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { FormControlMixin } from '../shared/form-control-mixin.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { isOptionDisabled } from '../shared/option.js';
import { DeclaredPropsMixin, oneOf } from '../shared/props.js';

/**
 * Single-select option group with arrow-key navigation and ARIA radiogroup semantics. Ideal for
 * pricing tiers, settings panels, and any context where exactly one choice must be made from a
 * visible set of options.
 *
 * @tag arc-radio-group
 * @status stable
 * @child arc-radio
 * @requires arc-radio
 * @prop {string} value - The currently selected value. Must match one of the child arc-radio value attributes. Setting this property programmatically updates the visual selection and the internal aria-checked state.
 * @prop {string} name - The form field name submitted with the selected value. Required for native form integration: without it, the selection will not appear in FormData.
 * @prop {boolean} disabled - When true, disables all options in the group. The component becomes non-interactive: arrow-key navigation is suppressed, click events are ignored, and the group is excluded from the Tab order.
 * @prop {'vertical' | 'horizontal'} orientation - Controls the layout direction of the radio options. Vertical stacks options top-to-bottom and maps Arrow Up/Down to navigation. Horizontal places options in a row and maps Arrow Left/Right.
 * @prop {'sm' | 'md' | 'lg'} size - Controls the radio button and label size.
 * @fires {CustomEvent<{ value: string }>} arc-change - Fired when the selected radio value changes
 * @slot - `arc-radio` elements. Read as data: the component renders its own copy of each, and the elements you author stay hidden. Target the rendered copy, by role and text, in tests.
 * @csspart base - The root element.
 * @csspart group
 * @csspart circle
 * @csspart label
 */
export class ArcRadioGroup extends DeclaredPropsMixin(FormControlMixin(LitElement)) {
  static properties = {
    value: { type: String, reflect: true },
    name: { type: String, reflect: true },
    // NOT flag(): a form-associated custom element whose `disabled` content
    // attribute is merely *present* is "actually disabled" per the HTML spec,
    // so the platform calls formDisabledCallback(true) and the mixin sets the
    // property back. `disabled="false"` is a disabled control here for exactly
    // the reason it is on a native <input>. Native semantics win; see
    // shared/props.js.
    disabled: { type: Boolean, reflect: true },
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),

    orientation: oneOf(['vertical', 'horizontal']),

    _radios: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }
      :host([disabled]) { pointer-events: none; opacity: 0.5; }

      .radio-group {
        display: flex;
        flex-direction: column;
        gap: var(--space-sm);
      }

      :host([orientation="horizontal"]) .radio-group {
        flex-direction: row;
        gap: var(--space-lg);
      }

      .radio {
        display: inline-flex;
        align-items: center;
        gap: var(--space-sm);
        cursor: pointer;
        min-height: var(--touch-min);
      }

      .radio__circle {
        position: relative;
        width: 18px;
        height: 18px;
        border-radius: var(--radius-full);
        corner-shape: round;
        border: 1px solid var(--border-bright);
        background: var(--surface-primary);
        transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .radio__dot {
        width: 8px;
        height: 8px;
        border-radius: var(--radius-full);
        corner-shape: round;
        background: var(--interactive);
        opacity: 0;
        transform: scale(0);
        transition: opacity var(--transition-fast), transform var(--transition-fast);
      }

      /* One disabled option in an otherwise live group; the host rule above
         covers the whole group. */
      .radio[aria-disabled="true"] {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .radio:not([aria-disabled="true"]):hover .radio__circle {
        box-shadow: 0 0 8px rgba(var(--interactive-rgb), 0.1);
        border-color: var(--text-muted);
      }

      .radio[aria-checked="true"] .radio__circle {
        border-color: var(--interactive);
        box-shadow: var(--glow-sm);
      }

      .radio[aria-checked="true"] .radio__dot {
        opacity: 1;
        transform: scale(1);
      }

      .radio__label {
        font-family: var(--font-body);
        font-size: var(--body-size);
        color: var(--text-secondary);
        user-select: none;
      }

      .radio:focus-visible {
        outline: none;
      }

      .radio:focus-visible .radio__circle {
        box-shadow: var(--interactive-focus);
      }

      /* Sizes */
      :host([size="sm"]) .radio__circle { width: 14px; height: 14px; }
      :host([size="sm"]) .radio__dot { width: 6px; height: 6px; }
      :host([size="sm"]) .radio__label { font-size: var(--_text-sm); }
      :host([size="lg"]) .radio__circle { width: 22px; height: 22px; }
      :host([size="lg"]) .radio__dot { width: 10px; height: 10px; }
      :host([size="lg"]) .radio__label { font-size: var(--_text-md); }

      @media (forced-colors: active) {
        .radio__circle {
          border-color: CanvasText;
        }
        .radio[aria-checked="true"] .radio__circle {
          border-color: Highlight;
        }
        .radio[aria-checked="true"] .radio__dot {
          background: Highlight;
          forced-color-adjust: none;
        }
      }

      .radio-group__slot-host { display: none; }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_onSlotChange' };

  constructor() {
    super();
    this.value = '';
    this.name = '';
    this.disabled = false;
    this._radios = [];
  }

  _onSlotChange(e) {
    this._radios = e.target
      .assignedElements({ flatten: true })
      .filter((el) => el.tagName === 'ARC-RADIO');
  }

  /**
   * The next enabled index walking `step` from `from`, wrapping, or
   * `undefined` when every option is disabled. A disabled native radio is
   * skipped by the arrow keys, so a disabled arc-radio is too.
   */
  _seek(from, step) {
    const n = this._radios.length;
    for (let i = 1; i <= n; i += 1) {
      const candidate = (from + step * i + n * i) % n;
      if (!isOptionDisabled(this._radios[candidate])) return candidate;
    }
    return undefined;
  }

  /** The index that holds the group's single Tab stop. */
  _tabStop() {
    if (this.disabled) return -1;
    const selected = this._radios.findIndex(
      (opt) => opt.value === this.value && !isOptionDisabled(opt),
    );
    if (selected !== -1) return selected;
    return this._radios.findIndex((opt) => !isOptionDisabled(opt));
  }

  _select(val) {
    if (this.disabled || this.readonly) return;
    const option = this._radios.find((opt) => opt.value === val);
    if (option && isOptionDisabled(option)) return;
    this.value = val;
    this._updateFormValue();
    this.dispatchEvent(
      new CustomEvent('arc-change', {
        detail: { value: this.value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _handleKeydown(e, index) {
    if (this.disabled || this.readonly) return;
    const opts = this._radios;
    let next;

    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = this._seek(index, 1);
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = this._seek(index, -1);
    else if (e.key === ' ') {
      e.preventDefault();
      this._select(opts[index].value);
      return;
    } else return;

    e.preventDefault();
    if (next === undefined) return;
    this._select(opts[next].value);
    this.updateComplete.then(() => {
      const radios = this.shadowRoot.querySelectorAll('.radio');
      radios[next]?.focus();
    });
  }

  /** The slotchange DSD swallows; see shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    const tabStop = this._tabStop();
    return html`
      <div part="base" class="radio-group__slot-host">
        <slot @slotchange=${this._onSlotChange}></slot>
      </div>
      <div
        class="radio-group"
        role="radiogroup"
        aria-label=${this.name || nothing}
        aria-disabled=${this.disabled ? 'true' : nothing}
        part="group"
      >
        ${this._radios.map(
          (opt, i) => html`
          <div
            class="radio"
            role="radio"
            aria-checked=${opt.value === this.value ? 'true' : 'false'}
            aria-disabled=${this.disabled || isOptionDisabled(opt) ? 'true' : nothing}
            tabindex=${i === tabStop ? '0' : '-1'}
            @click=${() => this._select(opt.value)}
            @keydown=${(e) => this._handleKeydown(e, i)}
          >
            <div class="radio__circle" part="circle">
              <div class="radio__dot"></div>
            </div>
            <span class="radio__label" part="label">${opt.label}</span>
          </div>
        `,
        )}
      </div>
    `;
  }
}
