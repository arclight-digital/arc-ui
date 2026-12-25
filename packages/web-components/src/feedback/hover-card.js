import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { positionStyles } from '../shared/position-styles.js';
import { PositionController } from '../shared/position-controller.js';
import { DismissController } from '../shared/dismiss-controller.js';
import { setTriggerAria } from '../shared/trigger-aria.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, oneOf } from '../shared/props.js';

/**
 * Card that appears on hover with a delay.
 *
 * @tag arc-hover-card
 * @status stable
 * @prop {'bottom' | 'top' | 'left' | 'right'} position - Controls which side of the trigger the card appears on. The card is centered along the perpendicular axis using CSS transforms.
 * @prop {string} label - Accessible name for the hover card dialog region. Defaults to "Details".
 * @prop {number} openDelay - Milliseconds to wait after hover/focus before showing the card. Prevents accidental activation during fast cursor movement.
 * @prop {number} closeDelay - Milliseconds to wait after the cursor leaves the trigger before hiding the card. Moving into the card cancels this timer.
 * @fires {CustomEvent<void>} arc-open - Fired when the hover card becomes visible
 * @fires {CustomEvent<void>} arc-close - Fired when the hover card hides
 * @slot - Default content.
 * @slot content
 * @csspart base - The root element.
 * @csspart trigger
 * @csspart card
 */
export class ArcHoverCard extends DeclaredPropsMixin(LitElement) {
  static properties = {
    position: oneOf(['bottom', 'top', 'left', 'right']),
    label: { type: String },
    openDelay: { type: Number, attribute: 'open-delay' },
    closeDelay: { type: Number, attribute: 'close-delay' },
    _visible: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: inline-block;
        position: relative;
      }

      .hovercard__trigger {
        display: inline-block;
      }

      .hovercard__card {
        position: absolute;
        z-index: var(--z-dropdown);
        background: var(--surface-raised);
        border: 1px solid color-mix(in srgb, var(--border-default) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-lg) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-lg, none);
        padding: var(--space-md);
        box-shadow: var(--shadow-overlay);
        min-width: 200px;
        max-width: 360px;
        /* Out of layout while closed, not merely invisible: a
           visibility:hidden box still contributes scrollable overflow, and a
           panel anchored inside a trigger at the page's inline-end edge turns
           its min-width into a permanent horizontal scrollbar. Finding #95; the
           long version is in feedback/dropdown-menu.js. No @starting-style here:
           the enter animation for an adopted panel comes from
           managedPanelStyles, and the resting transform this would have to
           interpolate from is per-branch (see shared/position-styles.js). */
        display: none;
        opacity: 0;
        transform: scale(0.96);
        pointer-events: none;
        transition:
          opacity var(--transition-base),
          transform var(--transition-base),
          display var(--transition-base);
        transition-behavior: allow-discrete;
      }

      .hovercard__card::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--border-default);
        clip-path: var(--_sq-ring-lg, none);
      }

      .hovercard__card--visible {
        display: block;
        opacity: 1;
        transform: scale(1);
        pointer-events: auto;
      }
    `,
    positionStyles('hovercard__card', { scale: 0.96, openCls: 'hovercard__card--visible' }),
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_syncTriggerAria' };

  constructor() {
    super();
    this.label = '';
    this.openDelay = 400;
    this.closeDelay = 300;
    this._visible = false;
    this._openTimeout = null;
    this._closeTimeout = null;
    this._dismiss = new DismissController(this, {
      pointer: false,
      focus: false,
      escape: true,
      when: () => this._visible,
      onDismiss: () => this._hide(),
    });
    this._position = new PositionController(this, {
      anchor: () => this.shadowRoot?.querySelector('.hovercard__trigger'),
      floating: () => this.shadowRoot?.querySelector('.hovercard__card'),
      placement: () => this.position,
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearTimeout(this._openTimeout);
    clearTimeout(this._closeTimeout);
    this._openTimeout = null;
    this._closeTimeout = null;
  }

  updated(changed) {
    if (changed.has('_visible')) {
      this._syncTriggerAria();
      if (this._visible) {
        this._position.show();
        this._dismiss.activate();
      } else {
        this._position.hide();
        this._dismiss.deactivate();
      }
    }
    if (changed.has('position') && this._visible) this._position.show();
  }

  _syncTriggerAria() {
    setTriggerAria(this.shadowRoot.querySelector('.hovercard__trigger slot'), {
      'aria-expanded': this._visible ? 'true' : 'false',
    });
  }

  _scheduleOpen() {
    clearTimeout(this._closeTimeout);
    this._closeTimeout = null;
    if (this._visible) return;
    clearTimeout(this._openTimeout);
    this._openTimeout = setTimeout(() => {
      this._openTimeout = null;
      if (!this.isConnected || this._visible) return;
      this._visible = true;
      this.dispatchEvent(
        new CustomEvent('arc-open', {
          bubbles: true,
          composed: true,
        }),
      );
    }, this.openDelay);
  }

  _scheduleClose() {
    clearTimeout(this._openTimeout);
    this._openTimeout = null;
    if (!this._visible) return;
    clearTimeout(this._closeTimeout);
    this._closeTimeout = setTimeout(() => {
      this._closeTimeout = null;
      this._hide();
    }, this.closeDelay);
  }

  _cancelClose() {
    clearTimeout(this._closeTimeout);
    this._closeTimeout = null;
  }

  _hide() {
    clearTimeout(this._openTimeout);
    clearTimeout(this._closeTimeout);
    this._openTimeout = null;
    this._closeTimeout = null;
    if (!this._visible) return;
    if (
      !this.dispatchEvent(
        new CustomEvent('arc-close', {
          bubbles: true,
          composed: true,
          cancelable: true,
        }),
      )
    )
      return;
    this._visible = false;
  }

  /** The slotchange DSD swallows; see shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    return html`
      <div
        class="hovercard__trigger"
        @mouseenter=${this._scheduleOpen}
        @mouseleave=${this._scheduleClose}
        @focusin=${this._scheduleOpen}
        @focusout=${this._scheduleClose}
        part="base trigger"
      >
        <slot @slotchange=${this._syncTriggerAria}></slot>
      </div>
      <div
        class="hovercard__card ${this._visible ? 'hovercard__card--visible' : ''}"
        @mouseenter=${this._cancelClose}
        @mouseleave=${this._scheduleClose}
        @focusin=${this._cancelClose}
        @focusout=${this._scheduleClose}
        role="dialog"
        aria-label=${this.label || 'Details'}
        aria-hidden=${String(!this._visible)}
        part="card"
      >
        <slot name="content"></slot>
      </div>
    `;
  }
}
