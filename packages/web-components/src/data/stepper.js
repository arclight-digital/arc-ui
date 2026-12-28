import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, int } from '../shared/props.js';

/**
 * Step indicator for multi-step workflows.
 *
 * @tag arc-stepper
 * @status stable
 * @child arc-step
 * @requires arc-step
 * @prop {number} active - Zero-indexed active step; steps before this index show as completed.
 *   Clamped to the range of rendered steps.
 * @prop {string} label - Accessible name for the stepper progress list.
 * @slot - `arc-step` elements. Read as data: the component renders its own copy of each, and the elements you author stay hidden. Target the rendered copy, by role and text, in tests.
 * @csspart base - The root element.
 * @csspart stepper
 * @csspart step
 * @csspart line
 * @csspart circle
 * @csspart label
 */
export class ArcStepper extends DeclaredPropsMixin(LitElement) {
  static properties = {
    active: int({ default: 0, min: 0, max: '_maxStep', clamp: 'toRange', reflect: true }),
    label: { type: String },
    _steps: { state: true },
  };

  /**
   * Upper bound for `active`; undefined while there are no steps to bound it.
   *
   * Returning 0 instead would clamp an `active="2"` set in markup down to 0
   * before the slot has populated, and clamping is destructive; the value
   * would not come back when the steps arrive. `bound()` ignores a non-number,
   * which is what makes the deferred case safe. Same shape as arc-tabs.
   */
  get _maxStep() {
    return this._steps?.length ? this._steps.length - 1 : undefined;
  }

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }

      .stepper {
        display: flex;
        align-items: flex-start;
        gap: var(--space-xs);
      }

      .step {
        display: flex;
        flex-direction: column;
        align-items: center;
        flex: 1;
        min-width: 0;
        position: relative;
        padding: 0 var(--space-sm);
      }

      .step__header {
        display: flex;
        align-items: center;
        width: 100%;
        position: relative;
      }

      .step__circle {
        width: 36px;
        height: 36px;
        border-radius: var(--radius-full);
        corner-shape: round;
        display: flex;
        align-items: center;
        justify-content: center;
        font-family: var(--font-label);
        font-size: var(--_text-sm);
        font-weight: 700;
        letter-spacing: var(--label-spacing);
        flex-shrink: 0;
        position: relative;
        z-index: 1;
        transition: background var(--transition-base),
                    color var(--transition-base),
                    border-color var(--transition-base),
                    box-shadow var(--transition-base);
        margin: 0 auto;
        box-sizing: border-box;
      }

      /* Upcoming (default) */
      .step__circle {
        background: var(--surface-overlay);
        color: var(--text-ghost);
        border: 1px solid var(--border-default);
      }

      /* Active */
      .step--active .step__circle {
        background: transparent;
        color: var(--accent-primary);
        border: 2px solid var(--accent-primary);
        box-shadow: var(--glow-md);
        animation: pulse 2s ease-in-out infinite;
      }

      @keyframes pulse {
        0%, 100% {
          box-shadow: var(--glow-md);
        }
        50% {
          box-shadow: 0 0 12px rgba(var(--accent-primary-rgb), 0.4);
        }
      }

      /* Completed */
      .step--completed .step__circle {
        background: var(--accent-primary);
        color: var(--on-accent);
        border: 2px solid var(--accent-primary);
        box-shadow: 0 0 16px rgba(var(--accent-primary-rgb), 0.3);
      }

      .step__check {
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      .step__line {
        position: absolute;
        top: 50%;
        height: 1px;
        background: var(--border-default);
        transform: translateY(-50%);
      }

      .step__line--left {
        inset-inline-start: calc(-1 * var(--space-sm) - var(--space-xs) / 2);
        inset-inline-end: calc(50% + 20px);
      }

      .step__line--right {
        inset-inline-start: calc(50% + 20px);
        inset-inline-end: calc(-1 * var(--space-sm) - var(--space-xs) / 2);
      }

      .step--completed .step__line--left,
      .step--active .step__line--left {
        background: var(--accent-primary);
      }

      .step--completed .step__line--right {
        background: var(--accent-primary);
      }

      .step__label {
        margin-top: var(--space-md);
        max-width: 100%;
        overflow-wrap: break-word;
        font-family: var(--font-label);
        font-size: var(--_text-xs);
        font-weight: var(--font-label-weight, 600);
        letter-spacing: var(--label-spacing);
        text-transform: uppercase;
        color: var(--text-muted);
        text-align: center;
        transition: color var(--transition-base);
      }

      .step--active .step__label {
        color: var(--text-primary);
      }

      .step--completed .step__label {
        color: var(--text-secondary);
      }

      .step__check {
        font-size: var(--_text-sm);
        line-height: var(--glyph-lh);
      }

      .stepper__slot-host { display: none; }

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

      @media (prefers-reduced-motion: reduce) {
        .step--active .step__circle {
          animation: none !important;
        }
      }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_onSlotChange' };

  constructor() {
    super();
    this.label = 'Progress';
    this._steps = [];
  }

  _onSlotChange(e) {
    this._steps = e.target
      .assignedElements({ flatten: true })
      .filter((el) => el.tagName === 'ARC-STEP');
  }

  _getStepState(index) {
    if (index < this.active) return 'completed';
    if (index === this.active) return 'active';
    return 'upcoming';
  }

  /** The slotchange DSD swallows; see shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    return html`
      <div class="stepper__slot-host">
        <slot @slotchange=${this._onSlotChange}></slot>
      </div>
      <div class="stepper" part="base stepper" role="list" aria-label=${this.label}>
        ${this._steps.map((step, i) => {
          const state = this._getStepState(i);
          const label = step.label || step.textContent?.trim() || '';
          const isFirst = i === 0;
          const isLast = i === this._steps.length - 1;

          return html`
            <div
              class="step step--${state}"
              part="step"
              role="listitem"
              aria-current=${state === 'active' ? 'step' : nothing}
            >
              <div class="step__header">
                ${!isFirst ? html`<span class="step__line step__line--left" part="line"></span>` : ''}
                <span class="step__circle" part="circle">
                  ${
                    state === 'completed'
                      ? html`<span class="step__check" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M3.5 8.5L6.5 11.5L12.5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="sr-only">Completed</span>`
                      : i + 1
                  }
                </span>
                ${!isLast ? html`<span class="step__line step__line--right" part="line"></span>` : ''}
              </div>
              <span class="step__label" part="label">${label}</span>
            </div>
          `;
        })}
      </div>
    `;
  }
}
