import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, num, oneOf } from '../shared/props.js';

/**
 * Resizable split layout with two panes.
 *
 * @tag arc-split-pane
 * @status stable
 * @prop {'horizontal' | 'vertical'} orientation - Controls the split direction. Horizontal places panes side by side with a vertical divider. Vertical stacks panes top and bottom with a horizontal divider.
 * @prop {number} ratio - The proportion of space allocated to the primary pane, clamped to
 *   `minRatio`..`maxRatio` on every path, including assignment from script. From 0 to 1. A value of 0.4 gives the primary pane 40% of the available width (or height in vertical mode).
 * @prop {number} minRatio - Minimum allowed ratio. The divider cannot be dragged below this value, preventing the primary pane from collapsing.
 * @prop {number} maxRatio - Maximum allowed ratio. The divider cannot be dragged above this value, preventing the secondary pane from collapsing.
 * @prop {string} label - Accessible name for the divider, applied as `aria-label`. Defaults to "Resize panes".
 * @fires {CustomEvent<{ value: number, ratio: number }>} arc-resize - Fired on every step of a divider drag and on every keyboard step, with the new ratio on both `detail.value` and `detail.ratio`.
 * @slot primary
 * @slot secondary
 * @csspart base
 * @csspart primary
 * @csspart handle
 * @csspart secondary
 */
export class ArcSplitPane extends DeclaredPropsMixin(LitElement) {
  static properties = {
    orientation: oneOf(['horizontal', 'vertical']),
    ratio: num({ default: 0.5, min: 'minRatio', max: 'maxRatio', clamp: 'toRange' }),
    minRatio: num({ default: 0.15, min: 0, max: 1, clamp: 'toRange', attribute: 'min-ratio' }),
    maxRatio: num({ default: 0.85, min: 0, max: 1, clamp: 'toRange', attribute: 'max-ratio' }),
    label: { type: String },
  };

  /** Keyboard step, and the larger Shift step: the same 5-and-20 as arc-resizable. */
  static STEP = 0.05;
  static STEP_LARGE = 0.2;

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
        height: 100%;
      }

      .split-pane {
        display: flex;
        height: 100%;
        width: 100%;
        overflow: hidden;
      }

      :host([orientation='vertical']) .split-pane {
        flex-direction: column;
      }

      .split-pane__primary,
      .split-pane__secondary {
        overflow: auto;
        min-width: 0;
        min-height: 0;
      }

      .split-pane__secondary {
        flex: 1;
      }

      .split-pane__handle {
        position: relative;
        flex-shrink: 0;
        background: var(--divider);
        transition: background var(--transition-fast);
        user-select: none;
        touch-action: none;
      }

      /* Expand hit area for touch and pointer grabbing, matching arc-resizable */
      .split-pane__handle::before {
        content: '';
        position: absolute;
      }

      :host([orientation='horizontal']) .split-pane__handle::before {
        top: 0;
        bottom: 0;
        inset-inline-start: -4px;
        inset-inline-end: -4px;
      }

      :host([orientation='vertical']) .split-pane__handle::before {
        inset-inline-start: 0;
        inset-inline-end: 0;
        top: -4px;
        bottom: -4px;
      }

      .split-pane__handle:hover,
      .split-pane__handle--dragging {
        background: var(--border-bright);
      }

      /* The handle is a tab stop now (finding #33), so it needs a focus ring:
         a 4px bar with no visible focus is a stop a keyboard user cannot see. */
      .split-pane__handle:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
        background: var(--interactive);
      }

      :host([orientation='horizontal']) .split-pane__handle {
        width: 4px;
        cursor: col-resize;
      }

      :host([orientation='vertical']) .split-pane__handle {
        height: 4px;
        cursor: row-resize;
      }

      :host .split-pane--dragging {
        user-select: none;
      }
    `,
  ];

  constructor() {
    super();
    this.label = '';
    this._dragging = false;
    this._stopDrag = null;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._stopDrag?.();
  }

  _clamp(value) {
    if (!Number.isFinite(value)) return this.ratio;
    const hi = Math.max(this.minRatio, this.maxRatio);
    return Math.min(hi, Math.max(this.minRatio, value));
  }

  /** Move the divider, and announce it only if it actually moved. */
  _setRatio(next) {
    const clamped = this._clamp(next);
    if (clamped === this.ratio) return;
    this.ratio = clamped;
    this.dispatchEvent(
      new CustomEvent('arc-resize', {
        detail: { value: this.ratio, ratio: this.ratio },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _onPointerDown(e) {
    if (this._dragging) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    this._dragging = true;
    const container = this.shadowRoot.querySelector('.split-pane');
    const handle = e.currentTarget;
    const pointerId = e.pointerId;
    const rtl = getComputedStyle(this).direction === 'rtl';
    try {
      handle.setPointerCapture?.(pointerId);
    } catch {
      /* Synthetic pointer events in tests carry an unregistered pointerId. */
    }

    const onMove = (ev) => {
      if (pointerId !== undefined && ev.pointerId !== pointerId) return;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (this.orientation === 'horizontal') {
        if (rect.width <= 0) return;
        const offset = rtl ? rect.right - ev.clientX : ev.clientX - rect.left;
        this._setRatio(offset / rect.width);
      } else {
        if (rect.height <= 0) return;
        this._setRatio((ev.clientY - rect.top) / rect.height);
      }
    };

    const cleanupDrag = () => {
      this._dragging = false;
      this._stopDrag = null;
      try {
        if (handle.hasPointerCapture?.(pointerId)) handle.releasePointerCapture(pointerId);
      } catch {
        /* ignore */
      }
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onUp);
      handle.removeEventListener('pointercancel', onUp);
      handle.removeEventListener('lostpointercapture', cleanupDrag);
      this.requestUpdate();
    };

    const onUp = (ev) => {
      if (pointerId !== undefined && ev.pointerId !== pointerId) return;
      cleanupDrag();
    };

    this._stopDrag = cleanupDrag;
    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
    handle.addEventListener('pointercancel', onUp);
    handle.addEventListener('lostpointercapture', cleanupDrag);
    this.requestUpdate();
  }

  _onKeydown(e) {
    const step = e.shiftKey ? ArcSplitPane.STEP_LARGE : ArcSplitPane.STEP;
    const inline = this.orientation === 'horizontal';
    const rtl = inline && getComputedStyle(this).direction === 'rtl';
    let delta;

    if (e.key === (inline ? 'ArrowRight' : 'ArrowDown')) delta = rtl ? -step : step;
    else if (e.key === (inline ? 'ArrowLeft' : 'ArrowUp')) delta = rtl ? step : -step;
    else if (e.key === 'Home') delta = this.minRatio - this.ratio;
    else if (e.key === 'End') delta = this.maxRatio - this.ratio;
    else return;

    // Claimed whether or not the divider can still move that way, or the page
    // scrolls under a separator that correctly refused.
    e.preventDefault();
    this._setRatio(this.ratio + delta);
  }

  render() {
    const primarySize = `${this.ratio * 100}%`;
    const draggingClass = this._dragging ? 'split-pane--dragging' : '';
    const handleDragging = this._dragging ? 'split-pane__handle--dragging' : '';

    return html`
      <div class="split-pane ${draggingClass}" part="base">
        <div
          class="split-pane__primary"
          part="primary"
          style="${
            this.orientation === 'horizontal' ? `width: ${primarySize}` : `height: ${primarySize}`
          }"
        >
          <slot name="primary"></slot>
        </div>
        <div
          class="split-pane__handle ${handleDragging}"
          part="handle"
          role="separator"
          tabindex="0"
          aria-orientation=${this.orientation === 'horizontal' ? 'vertical' : 'horizontal'}
          aria-valuenow=${Math.round(this.ratio * 100)}
          aria-valuemin=${Math.round(this.minRatio * 100)}
          aria-valuemax=${Math.round(this.maxRatio * 100)}
          aria-label=${this.label || 'Resize panes'}
          @pointerdown=${this._onPointerDown}
          @keydown=${this._onKeydown}
        ></div>
        <div class="split-pane__secondary" part="secondary">
          <slot name="secondary"></slot>
        </div>
      </div>
    `;
  }
}
