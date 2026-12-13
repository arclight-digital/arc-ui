import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { positionStyles } from '../shared/position-styles.js';
import { PositionController } from '../shared/position-controller.js';
import { DismissController } from '../shared/dismiss-controller.js';
import { setTriggerAria, deepActiveElement } from '../shared/trigger-aria.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, flag, oneOf } from '../shared/props.js';

/**
 * Floating content panel anchored to a trigger element, with four placement positions and
 * automatic outside-click dismissal.
 *
 * @tag arc-popover
 * @status stable
 * @prop {boolean} open - Whether the popover panel is currently visible. Reflected as an attribute.
 * @prop {'top' | 'bottom' | 'left' | 'right'} position - Placement of the panel relative to the trigger element.
 * @prop {string} label - Accessible name for the popover dialog region. Defaults to "Popover".
 * @prop {string} trigger - Deprecated, and has no effect: it was reserved for trigger modes that were never built, and v5 removes it. For a panel that opens on hover, use `arc-hover-card`.
 * @fires {CustomEvent<void>} arc-open - Fired when the popover opens.
 * @fires {CustomEvent<void>} arc-close - Fired when the popover closes.
 * @slot trigger
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart trigger
 * @csspart panel
 */
export class ArcPopover extends DeclaredPropsMixin(LitElement) {
  static properties = {
    open: flag(false),
    position: oneOf(['top', 'bottom', 'left', 'right'], { default: 'bottom' }),
    label: { type: String },
    trigger: { type: String },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: inline-block;
        position: relative;
      }

      .popover__trigger {
        display: inline-block;
        cursor: pointer;
      }

      .popover__panel {
        position: absolute;
        z-index: var(--z-dropdown);
        min-width: 200px;
        background: var(--surface-raised);
        border: 1px solid var(--border-default);
        border-radius: var(--radius-md);
        padding: var(--space-md);
        box-shadow: var(--shadow-overlay);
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
        transform: scale(0.95);
        transition:
          opacity var(--transition-base),
          transform var(--transition-base),
          display var(--transition-base);
        transition-behavior: allow-discrete;
        pointer-events: none;
      }

      :host([open]) .popover__panel {
        display: block;
        opacity: 1;
        transform: scale(1);
        pointer-events: auto;
      }
    `,
    positionStyles('popover__panel'),
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { trigger: '_syncTriggerAria' };

  constructor() {
    super();
    this.label = '';
    this.trigger = '';
    this._openedFrom = null;
    this._onKeyDown = this._onKeyDown.bind(this);
    this._dismiss = new DismissController(this, {
      // _close(false): the pointer chose a new target, so don't yank focus back
      // to the trigger.
      onDismiss: () => this._close(false),
    });
    this._position = new PositionController(this, {
      anchor: () => this.shadowRoot?.querySelector('.popover__trigger'),
      floating: () => this.shadowRoot?.querySelector('.popover__panel'),
      placement: () => this.position,
    });
  }

  connectedCallback() {
    super.connectedCallback();
    if (this.open) {
      document.addEventListener('keydown', this._onKeyDown);
    }
  }

  updated(changed) {
    if (changed.has('open') || changed.has('position')) {
      this.open ? this._position.show() : this._position.hide();
    }
    if (changed.has('open')) {
      this._syncTriggerAria();
      if (this.open) {
        this._openedFrom = deepActiveElement();
        this._dismiss.activate();
        document.addEventListener('keydown', this._onKeyDown);
        if (changed.get('open') === false) {
          this.dispatchEvent(
            new CustomEvent('arc-open', {
              bubbles: true,
              composed: true,
            }),
          );
        }
      } else {
        this._dismiss.deactivate();
        document.removeEventListener('keydown', this._onKeyDown);
      }
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener('keydown', this._onKeyDown);
  }

  _syncTriggerAria() {
    setTriggerAria(this.shadowRoot.querySelector('slot[name="trigger"]'), {
      'aria-haspopup': 'dialog',
      'aria-expanded': this.open ? 'true' : 'false',
    });
  }

  _onKeyDown(e) {
    if (e.defaultPrevented) return;
    if (e.key === 'Escape' && this.open) {
      e.preventDefault();
      e.stopPropagation();
      this._close();
    }
  }

  _toggle() {
    if (this.open) {
      this._close();
      return;
    }
    this.open = true;
  }

  _close(restoreFocus = true) {
    if (!this.open) return;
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
    this.open = false;
    if (restoreFocus && this._openedFrom && this._openedFrom.isConnected) {
      this._openedFrom.focus();
    }
    this._openedFrom = null;
  }

  /** The slotchange DSD swallows; see shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    return html`
      <div
        class="popover__trigger"
        @click=${this._toggle}
        part="base trigger"
      >
        <slot name="trigger" @slotchange=${this._syncTriggerAria}></slot>
      </div>
      <div
        class="popover__panel"
        role="dialog"
        aria-label=${this.label || 'Popover'}
        aria-hidden=${this.open ? 'false' : 'true'}
        part="panel"
      >
        <slot></slot>
      </div>
    `;
  }
}
