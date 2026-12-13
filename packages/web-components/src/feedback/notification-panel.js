import { LitElement, html, css } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import { tokenStyles } from '../shared-styles.js';
import { PositionController } from '../shared/position-controller.js';
import { DismissController } from '../shared/dismiss-controller.js';
import { setTriggerAria, deepActiveElement } from '../shared/trigger-aria.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, flag, oneOf } from '../shared/props.js';
import { sanitizeCssValue } from '../shared/sanitize-markup.js';

/**
 * Notification dropdown panel triggered by a button.
 *
 * @tag arc-notification-panel
 * @status stable
 * @prop {boolean} open - Controls whether the notification panel is visible. Toggle this programmatically or let the built-in trigger click handler manage it.
 * @prop {'top-right' | 'top-left'} position - Horizontal alignment of the panel relative to the trigger element. Use top-right when the trigger is near the right edge of the viewport.
 * @prop {string} maxHeight - Maximum height of the scrollable body area. Prevents long notification lists from overflowing the viewport.
 * @prop {string} label - Accessible name for the notifications dialog panel. Defaults to `"Notifications"`.
 * @fires {CustomEvent<void>} arc-open - Fired when the notification panel opens
 * @fires {CustomEvent<void>} arc-close - Fired when the notification panel closes. Cancelable: `preventDefault()` vetoes the close.
 * @slot trigger
 * @slot header
 * @slot - Default content.
 * @slot footer
 * @csspart base - The root element.
 * @csspart trigger
 * @csspart panel
 * @csspart header
 * @csspart body
 * @csspart footer
 */
export class ArcNotificationPanel extends DeclaredPropsMixin(LitElement) {
  static properties = {
    open: flag(false),
    position: oneOf(['top-right', 'top-left']),
    maxHeight: { type: String, attribute: 'max-height' },
    label: { type: String },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: inline-block;
        position: relative;
        box-sizing: border-box;
      }

      .trigger {
        cursor: pointer;
      }

      /* ---- Panel shell ---- */
      .panel {
        position: absolute;
        top: calc(100% + var(--space-sm));
        background: var(--surface-raised);
        border: 1px solid var(--border-default);
        border-radius: var(--radius-lg);
        box-shadow: var(--shadow-overlay);
        z-index: var(--z-dropdown);
        min-width: min(340px, calc(100vw - var(--space-md) * 2));
        max-width: min(400px, calc(100vw - var(--space-md) * 2));
        display: none;
        flex-direction: column;

        /* closed state */
        opacity: 0;
        transform: translateY(-6px) scale(0.97);
        transform-origin: top right;
        pointer-events: none;

        /* closing transition, slightly faster.
           display and overlay ride along with allow-discrete so the panel keeps
           painting through the close both in normal flow and when
           PositionController has promoted it to the top layer. */
        transition:
          opacity 120ms var(--ease-in),
          transform 120ms var(--ease-in),
          display 120ms,
          overlay 120ms;
        transition-behavior: allow-discrete;
      }

      :host([position='top-left']) .panel {
        transform-origin: top left;
      }

      :host([open]) .panel {
        display: flex;
        opacity: 1;
        transform: translateY(0) scale(1);
        pointer-events: auto;

        /* opening transition, cubic overshoot for a pop feel */
        transition:
          opacity 180ms var(--ease-standard),
          transform 250ms var(--ease-spring),
          display 180ms,
          overlay 180ms;
        transition-behavior: allow-discrete;
      }

      /* Opening from display:none has no previous style to interpolate from;
         @starting-style supplies one so the pop still plays. */
      @starting-style {
        :host([open]) .panel {
          opacity: 0;
          transform: translateY(-6px) scale(0.97);
        }
      }

      :host([position='top-right']) .panel {
        inset-inline-end: 0;
      }

      :host([position='top-left']) .panel {
        inset-inline-start: 0;
      }

      /* ---- Header ---- */
      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        border-bottom: 1px solid var(--divider);
        padding: var(--space-md);
        font-family: var(--font-body);
        font-weight: var(--font-label-weight, 600);
        font-size: var(--_text-sm);
        color: var(--text-primary);
      }

      /* ---- Scrollable body ---- */
      .panel-body {
        overflow-y: auto;
        max-height: var(--max-height);
        overscroll-behavior: contain;
        scrollbar-width: thin;
        scrollbar-color: var(--border-default) transparent;
      }

      .panel-body::-webkit-scrollbar {
        width: 4px;
      }

      .panel-body::-webkit-scrollbar-track {
        background: transparent;
      }

      .panel-body::-webkit-scrollbar-thumb {
        background: var(--border-default);
        border-radius: var(--radius-xs);
      }

      /* ---- Footer ---- */
      .footer {
        border-top: 1px solid var(--divider);
        padding: var(--space-sm);
        text-align: center;
      }

      /* ---- Reduced motion ---- */
      @media (prefers-reduced-motion: reduce) {
        .panel,
        :host([open]) .panel {
          transition-duration: 0.01ms !important;
          transform: none;
        }
      }
    `,
  ];

  constructor() {
    super();
    this.maxHeight = '400px';
    this.label = '';
    this._openedFrom = null;
    this._onKeyDown = this._onKeyDown.bind(this);
    this._dismiss = new DismissController(this, {
      onDismiss: () => this._close(false),
    });
    this._position = new PositionController(this, {
      anchor: () => this.shadowRoot?.querySelector('.trigger'),
      floating: () => this.shadowRoot?.querySelector('.panel'),
      // This component's `position` names a corner rather than a side: the panel
      // always hangs below the trigger, and top-left/top-right choose which of
      // its edges lines up. Anything unrecognized aligns like top-right, the
      // same fallback the CSS gives.
      align: () => (this.position === 'top-left' ? 'start' : 'end'),
      fallbackAlign: 'end',
    });
  }

  connectedCallback() {
    super.connectedCallback();
    if (this.open) {
      document.addEventListener('keydown', this._onKeyDown);
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener('keydown', this._onKeyDown);
  }

  firstUpdated() {
    hydrateSlots(this);
  }

  _syncTriggerAria() {
    setTriggerAria(this.shadowRoot?.querySelector('slot[name="trigger"]'), {
      'aria-haspopup': 'dialog',
      'aria-expanded': this.open ? 'true' : 'false',
    });
  }

  _onKeyDown(e) {
    if (e.defaultPrevented) return;
    if (e.key === 'Escape' && this.open) {
      e.preventDefault();
      e.stopPropagation();
      this._close(true);
    }
  }

  _close(restoreFocus = true) {
    if (!this.open) return;
    if (
      !this.dispatchEvent(
        new CustomEvent('arc-close', { bubbles: true, composed: true, cancelable: true }),
      )
    )
      return;
    this.open = false;
    if (restoreFocus && this._openedFrom && this._openedFrom.isConnected) {
      this._openedFrom.focus();
    }
    this._openedFrom = null;
  }

  updated(changedProperties) {
    // Also on the host, where it has always been; the template carries it for
    // the server's render.
    const safeMaxHeight = sanitizeCssValue(this.maxHeight) || '400px';
    this.style.setProperty('--max-height', safeMaxHeight);
    if (changedProperties.has('open') || changedProperties.has('position')) {
      this.open ? this._position.show() : this._position.hide();
    }

    if (changedProperties.has('open')) {
      this._syncTriggerAria();
      if (this.open) {
        this._openedFrom = deepActiveElement();
        this._dismiss.activate();
        document.addEventListener('keydown', this._onKeyDown);
        this.dispatchEvent(new CustomEvent('arc-open', { bubbles: true, composed: true }));
      } else {
        this._dismiss.deactivate();
        document.removeEventListener('keydown', this._onKeyDown);
      }
    }
  }

  _onTriggerClick() {
    if (this.open) {
      this._close(false);
      return;
    }
    this.open = true;
  }

  render() {
    const safeMaxHeight = sanitizeCssValue(this.maxHeight) || '400px';
    return html`
      <div class="trigger" part="base trigger" @click="${this._onTriggerClick}">
        <slot name="trigger" @slotchange=${this._syncTriggerAria}></slot>
      </div>
      <div
        class="panel"
        part="panel"
        role="dialog"
        aria-label=${this.label || 'Notifications'}
        aria-hidden=${this.open ? 'false' : 'true'}
        style=${styleMap({ '--max-height': safeMaxHeight })}
      >
        <div class="header" part="header">
          <slot name="header"></slot>
        </div>
        <div class="panel-body" part="body">
          <slot></slot>
        </div>
        <div class="footer" part="footer">
          <slot name="footer"></slot>
        </div>
      </div>
    `;
  }
}
