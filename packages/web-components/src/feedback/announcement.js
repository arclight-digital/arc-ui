import { LitElement, html, css } from 'lit';
import { DeclaredPropsMixin, oneOf } from '../shared/props.js';

/**
 * ARIA live-region wrapper with no visual output. Announces dynamic content changes to screen
 * readers.
 *
 * @tag arc-announcement
 * @status stable
 * @prop {'polite' | 'assertive'} politeness - Controls the ARIA live region politeness level. Polite waits for the screen reader to finish before announcing; assertive interrupts immediately.
 * @prop {string} message - The text to announce to screen readers. Each time this property changes, a new announcement is triggered.
 * @slot none
 * @csspart base - The root element.
 * @csspart region
 */
export class ArcAnnouncement extends DeclaredPropsMixin(LitElement) {
  static properties = {
    politeness: oneOf(['polite', 'assertive']),
    message: { type: String },
    _politeText: { state: true },
    _assertiveText: { state: true },
  };

  static styles = [
    css`
      :host {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip: rect(0,0,0,0);
        clip-path: inset(50%);
        white-space: nowrap;
      }
    `,
  ];

  constructor() {
    super();
    this.message = '';
    this._politeText = '';
    this._assertiveText = '';
    this._announceTimer = null;
    this._pendingAnnounce = false;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this._announceTimer) {
      clearTimeout(this._announceTimer);
      this._announceTimer = null;
    }
    this._pendingAnnounce = false;
  }

  willUpdate(changed) {
    super.willUpdate?.(changed);
    if (changed.has('message') || changed.has('politeness')) {
      if (this._pendingAnnounce) {
        this._pendingAnnounce = false;
        return;
      }
      if (this._announceTimer) {
        clearTimeout(this._announceTimer);
        this._announceTimer = null;
      }
      if (this.politeness === 'assertive') {
        this._politeText = '';
        this._assertiveText = this.message;
      } else {
        this._assertiveText = '';
        this._politeText = this.message;
      }
    }
  }

  /**
   * Programmatically announce a message, clearing first so identical
   * consecutive announcements are reliably re-read by screen readers.
   *
   * @param {string} message - Text to announce.
   * @param {'polite' | 'assertive'} [politeness] - Politeness override; defaults to `this.politeness`.
   * @returns {void}
   */
  announce(message, politeness = this.politeness) {
    const level = politeness === 'assertive' ? 'assertive' : 'polite';
    const text = String(message ?? '');
    if (this._announceTimer) {
      clearTimeout(this._announceTimer);
      this._announceTimer = null;
    }
    this._pendingAnnounce = level !== this.politeness || text !== this.message;
    this.politeness = level;
    this.message = text;
    this._politeText = '';
    this._assertiveText = '';
    this._announceTimer = setTimeout(() => {
      this._announceTimer = null;
      this._pendingAnnounce = false;
      if (!this.isConnected) return;
      if (level === 'assertive') {
        this._assertiveText = text;
      } else {
        this._politeText = text;
      }
    }, 0);
  }

  render() {
    const assertive = this.politeness === 'assertive';
    return html`
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        part=${assertive ? 'region' : 'base region'}
      >${this._politeText}</div>
      <div
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
        part=${assertive ? 'base region' : 'region'}
      >${this._assertiveText}</div>
    `;
  }
}
