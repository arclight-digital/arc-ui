import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { PositionController } from '../shared/position-controller.js';
import { managedPanelStyles } from '../shared/position-styles.js';
import { setTriggerAria } from '../shared/trigger-aria.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, oneOf } from '../shared/props.js';

/**
 * Contextual hint that appears on hover or focus, providing supplementary information without
 * cluttering the UI. Supports four placement positions and a configurable show delay.
 *
 * @tag arc-tooltip
 * @status stable
 * @prop {string} content - The plain-text string displayed inside the tooltip popup. Keep this concise: one short phrase that describes the trigger element or provides a supplementary hint. HTML is not supported; for formatted content, use the Popover component instead.
 * @prop {'top' | 'bottom' | 'left' | 'right'} position - Controls which side of the trigger the tooltip appears on. Top is the most common default. Switch to bottom, left, or right when the trigger sits near a viewport edge or when the surrounding layout makes another direction more natural.
 * @prop {number} delay - Time in milliseconds to wait after mouseenter or focusin before the tooltip becomes visible. The default of 200 ms prevents accidental activation during casual pointer movement. Increase to 400-600 ms in dense toolbars; avoid setting to 0 as it creates a jittery experience.
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart trigger
 * @csspart popup
 */
export class ArcTooltip extends DeclaredPropsMixin(LitElement) {
  static properties = {
    content: { type: String },
    position: oneOf(['top', 'bottom', 'left', 'right']),
    delay: { type: Number },
    _visible: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: inline-block;
        position: relative;
      }

      .tooltip__trigger {
        display: inline-block;
      }

      .tooltip__popup {
        position: absolute;
        z-index: var(--z-tooltip);
        background: var(--surface-overlay);
        border: 1px solid var(--border-default);
        border-radius: var(--radius-sm);
        padding: var(--space-xs) var(--space-sm);
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        color: var(--text-primary);
        white-space: nowrap;
        pointer-events: none;
        opacity: 0;
        transition: opacity var(--transition-fast);
        box-shadow: var(--shadow-overlay);
      }

      .tooltip__popup::before {
        content: '';
        position: absolute;
        top: 0;
        inset-inline-start: 0;
        inset-inline-end: 0;
        height: 1px;
        border-radius: var(--radius-sm) var(--radius-sm) 0 0;
        background: var(--divider-glow);
      }

      :host .tooltip__popup.is-visible {
        opacity: 1;
        pointer-events: auto;
      }

      /* No-JS fallback for the static HTML export: reveal on hover/focus.
         The component adds .is-managed at runtime (never in the template, so
         it can't leak into the export), which disables this rule and leaves
         the configured show delay in charge. */
      .tooltip__trigger:hover + .tooltip__popup:not(.is-managed),
      .tooltip__trigger:focus-within + .tooltip__popup:not(.is-managed) {
        opacity: 1;
      }

      /* Arrow */
      .tooltip__arrow {
        position: absolute;
        width: 8px;
        height: 8px;
        background: var(--surface-overlay);
        border: 1px solid var(--border-default);
        transform: rotate(45deg);
      }

      /* Positions: the resting fallback, for a popup PositionController has
         not adopted: the static HTML export and anything pre-upgrade. Scoped
         off managed popups because the controller writes fixed viewport
         coordinates, which the translateX(-50%) centring here would shift the
         popup half its own width away from. */
      :host(:not([position="bottom"]):not([position="left"]):not([position="right"])) .tooltip__popup:not([data-managed]),
      :host([position="top"]) .tooltip__popup:not([data-managed]) {
        bottom: calc(100% + 8px);
        left: 50%;
        transform: translateX(-50%);
      }
      :host(:not([position="bottom"]):not([position="left"]):not([position="right"])) .tooltip__popup:not([data-managed]) .tooltip__arrow,
      :host([position="top"]) .tooltip__popup:not([data-managed]) .tooltip__arrow {
        bottom: -5px;
        left: 50%;
        transform: translateX(-50%) rotate(45deg);
        border-top: none;
        border-inline-start: none;
      }

      :host([position="bottom"]) .tooltip__popup:not([data-managed]) {
        top: calc(100% + 8px);
        left: 50%;
        transform: translateX(-50%);
      }
      :host([position="bottom"]) .tooltip__popup:not([data-managed]) .tooltip__arrow {
        top: -5px;
        left: 50%;
        transform: translateX(-50%) rotate(45deg);
        border-bottom: none;
        border-inline-end: none;
      }

      :host([position="left"]) .tooltip__popup:not([data-managed]) {
        right: calc(100% + 8px);
        top: 50%;
        transform: translateY(-50%);
      }
      :host([position="left"]) .tooltip__popup:not([data-managed]) .tooltip__arrow {
        right: -5px;
        top: 50%;
        transform: translateY(-50%) rotate(45deg);
        border-bottom: none;
        border-left: none;
      }

      :host([position="right"]) .tooltip__popup:not([data-managed]) {
        left: calc(100% + 8px);
        top: 50%;
        transform: translateY(-50%);
      }
      :host([position="right"]) .tooltip__popup:not([data-managed]) .tooltip__arrow {
        left: -5px;
        top: 50%;
        transform: translateY(-50%) rotate(45deg);
        border-top: none;
        border-right: none;
      }

      /* Arrow for a managed popup. Keyed on data-placement (the side the
         popup actually landed on), so the arrow follows a flip instead of
         pointing at nothing. Physical left/right edges match physical
         data-placement values in both LTR and RTL. */
      .tooltip__popup[data-managed][data-placement="top"] .tooltip__arrow {
        bottom: -5px;
        left: 50%;
        transform: translateX(-50%) rotate(45deg);
        border-top: none;
        border-inline-start: none;
      }
      .tooltip__popup[data-managed][data-placement="bottom"] .tooltip__arrow {
        top: -5px;
        left: 50%;
        transform: translateX(-50%) rotate(45deg);
        border-bottom: none;
        border-inline-end: none;
      }
      .tooltip__popup[data-managed][data-placement="top"] .tooltip__arrow:dir(rtl),
      .tooltip__popup[data-managed][data-placement="bottom"] .tooltip__arrow:dir(rtl),
      :host(:not([position="bottom"]):not([position="left"]):not([position="right"])) .tooltip__popup:not([data-managed]) .tooltip__arrow:dir(rtl),
      :host([position="top"]) .tooltip__popup:not([data-managed]) .tooltip__arrow:dir(rtl),
      :host([position="bottom"]) .tooltip__popup:not([data-managed]) .tooltip__arrow:dir(rtl) {
        transform: translateX(-50%) rotate(-45deg);
      }
      .tooltip__popup[data-managed][data-placement="left"] .tooltip__arrow {
        right: -5px;
        top: 50%;
        transform: translateY(-50%) rotate(45deg);
        border-bottom: none;
        border-left: none;
      }
      .tooltip__popup[data-managed][data-placement="right"] .tooltip__arrow {
        left: -5px;
        top: 50%;
        transform: translateY(-50%) rotate(45deg);
        border-top: none;
        border-right: none;
      }
    `,
    // scale: 1; a tooltip cross-fades rather than scaling, but it still needs
    // the allow-discrete treatment or the fade is lost to display:none in the
    // top layer.
    managedPanelStyles('tooltip__popup', {
      openCls: 'is-visible',
      scale: 1,
      duration: 'var(--duration-fast)',
    }),
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_syncTriggerAria' };

  constructor() {
    super();
    this.content = '';
    this.delay = 200;
    this._visible = false;
    this._showTimeout = null;
    this._hideTimeout = null;
    this._onKeyDown = this._onKeyDown.bind(this);
    this._position = new PositionController(this, {
      anchor: () => this.shadowRoot?.querySelector('.tooltip__trigger'),
      floating: () => this.shadowRoot?.querySelector('.tooltip__popup'),
      placement: () => this.position,
      fallbackPlacement: 'top',
    });
  }

  connectedCallback() {
    super.connectedCallback();
    if (this._visible) document.addEventListener('keydown', this._onKeyDown);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener('keydown', this._onKeyDown);
    clearTimeout(this._showTimeout);
    clearTimeout(this._hideTimeout);
    this._showTimeout = null;
    this._hideTimeout = null;
  }

  _onKeyDown(e) {
    if (e.defaultPrevented) return;
    if (e.key === 'Escape' && this._visible) {
      e.preventDefault();
      e.stopPropagation();
      this._hide();
    }
  }

  updated(changed) {
    if (changed.has('content')) {
      this._syncTriggerAria();
      if (!this.content && this._visible) this._hide();
    }
    // Re-added after every render: the popup's class attribute binding
    // rewrites the whole attribute and would otherwise drop the marker.
    this.shadowRoot.querySelector('.tooltip__popup')?.classList.add('is-managed');

    if (changed.has('_visible')) {
      if (this._visible) {
        this._position.show();
        document.addEventListener('keydown', this._onKeyDown);
      } else {
        this._position.hide();
        document.removeEventListener('keydown', this._onKeyDown);
      }
    }
    // Content changes resize the popup, which can change which side it fits on.
    if ((changed.has('content') || changed.has('position')) && this._visible) {
      this._position.show();
    }
  }

  /**
   * The tooltip text lives in this component's shadow root, so an
   * aria-describedby id reference from the slotted (light-DOM) trigger cannot
   * cross the shadow boundary. Instead, forward the tooltip text itself as
   * aria-description on the slotted trigger element.
   */
  _syncTriggerAria() {
    setTriggerAria(this.shadowRoot.querySelector('.tooltip__trigger slot'), {
      'aria-description': this.content || null,
    });
  }

  _show() {
    clearTimeout(this._hideTimeout);
    this._hideTimeout = null;
    if (!this.content || this._visible) return;
    clearTimeout(this._showTimeout);
    this._showTimeout = setTimeout(() => {
      this._showTimeout = null;
      if (this.content && this.isConnected) this._visible = true;
    }, this.delay);
  }

  _scheduleHide() {
    clearTimeout(this._showTimeout);
    this._showTimeout = null;
    if (!this._visible) return;
    clearTimeout(this._hideTimeout);
    this._hideTimeout = setTimeout(() => {
      this._hideTimeout = null;
      this._visible = false;
    }, 100);
  }

  _cancelHide() {
    clearTimeout(this._hideTimeout);
    this._hideTimeout = null;
  }

  _hide() {
    clearTimeout(this._showTimeout);
    clearTimeout(this._hideTimeout);
    this._showTimeout = null;
    this._hideTimeout = null;
    this._visible = false;
  }

  /** The slotchange DSD swallows; see shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    return html`
      <div
        class="tooltip__trigger"
        @mouseenter=${this._show}
        @mouseleave=${this._scheduleHide}
        @focusin=${this._show}
        @focusout=${this._hide}
        part="base trigger"
      >
        <slot @slotchange=${this._syncTriggerAria}></slot>
      </div>
      <div
        class="tooltip__popup ${this._visible ? 'is-visible' : ''}"
        role="tooltip"
        aria-hidden=${this._visible ? 'false' : 'true'}
        @mouseenter=${this._cancelHide}
        @mouseleave=${this._scheduleHide}
        part="popup"
      >
        ${this.content}
        <div class="tooltip__arrow"></div>
      </div>
    `;
  }
}
