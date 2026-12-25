import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';

/**
 * Auto-detects online/offline via navigator API. Offline triggers a persistent warning bar with
 * amber glow pulse. Reconnection auto-dismisses with success flash.
 *
 * @tag arc-connection-status
 * @status stable
 * @fires {CustomEvent<void>} arc-online - Fired when the browser regains network connectivity
 * @fires {CustomEvent<void>} arc-offline - Fired when the browser loses network connectivity
 * @slot none
 * @csspart base - The root element.
 * @csspart status
 * @csspart dot
 * @csspart label
 */
export class ArcConnectionStatus extends LitElement {
  static properties = {
    _online: { state: true },
    _visible: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }

      .connection-status {
        display: flex;
        align-items: center;
        gap: var(--space-sm);
        padding: 0 var(--space-sm);
        border-bottom: 0 solid transparent;
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        transition:
          max-height var(--transition-base),
          padding-block var(--transition-base),
          opacity var(--transition-base),
          visibility var(--transition-base);
        overflow: hidden;
        max-height: 0;
        opacity: 0;
        visibility: hidden;
      }

      .connection-status.is-visible {
        padding-block: var(--space-sm);
        border-bottom-width: 1px;
        max-height: 48px;
        opacity: 1;
        visibility: visible;
      }

      .connection-status.is-offline {
        background: rgba(var(--color-warning-rgb), 0.08);
        border-bottom-color: rgba(var(--color-warning-rgb), 0.2);
        color: var(--color-warning);
      }

      .connection-status.is-online {
        background: rgba(var(--color-success-rgb), 0.08);
        border-bottom-color: rgba(var(--color-success-rgb), 0.2);
        color: var(--color-success);
      }

      .connection-status__dot {
        width: 8px;
        height: 8px;
        border-radius: var(--radius-full);
        corner-shape: round;
        flex-shrink: 0;
      }

      .connection-status.is-offline .connection-status__dot {
        background: var(--color-warning);
        animation: cs-pulse 2s ease-in-out infinite;
      }

      .connection-status.is-online .connection-status__dot {
        background: var(--color-success);
      }

      @keyframes cs-pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.4; }
      }

      @media (prefers-reduced-motion: reduce) {
        .connection-status { transition: none; }
        .connection-status__dot { animation: none; }
      }
    `,
  ];

  constructor() {
    super();
    // Optimistic default rather than `navigator.onLine`, because the
    // constructor also runs on the server, where there is no navigator; it
    // was the one place in the library that threw under SSR. connectedCallback
    // reads the real value, and does so on the first client render, which is
    // the earliest moment the answer exists.
    this._online = true;
    this._visible = false;
    this._onOnline = this._onOnline.bind(this);
    this._onOffline = this._onOffline.bind(this);
    this._hideTimer = null;
  }

  /**
   * Whether the browser currently reports network connectivity.
   *
   * @returns {boolean}
   */
  get online() {
    return this._online;
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('online', this._onOnline);
    window.addEventListener('offline', this._onOffline);

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this._online = false;
      this._visible = true;
    } else {
      this._online = true;
      this._visible = false;
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('online', this._onOnline);
    window.removeEventListener('offline', this._onOffline);
    if (this._hideTimer) {
      clearTimeout(this._hideTimer);
      this._hideTimer = null;
    }
    if (this._online) this._visible = false;
  }

  _onOnline() {
    this._online = true;
    this._visible = true;
    this.dispatchEvent(new CustomEvent('arc-online', { bubbles: true, composed: true }));

    if (this._hideTimer) clearTimeout(this._hideTimer);
    this._hideTimer = setTimeout(() => {
      this._hideTimer = null;
      this._visible = false;
    }, 3000);
  }

  _onOffline() {
    this._online = false;
    this._visible = true;
    if (this._hideTimer) {
      clearTimeout(this._hideTimer);
      this._hideTimer = null;
    }
    this.dispatchEvent(new CustomEvent('arc-offline', { bubbles: true, composed: true }));
  }

  render() {
    const stateClass = this._online ? 'is-online' : 'is-offline';
    const visibleClass = this._visible ? 'is-visible' : '';
    // Retain the label text while collapsing so the bar doesn't empty on frame 0
    // before its 200ms exit transition finishes.
    const label = this._online ? 'Connection restored' : 'You are offline';

    return html`
      <div
        class="connection-status ${stateClass} ${visibleClass}"
        role="status"
        aria-live="polite"
        aria-hidden=${this._visible ? 'false' : 'true'}
        part="base status"
      >
        <span class="connection-status__dot" aria-hidden="true" part="dot"></span>
        <span part="label">${label}</span>
      </div>
    `;
  }
}
