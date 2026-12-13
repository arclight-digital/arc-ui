import { LitElement, html, css } from 'lit';
import { requestOwnerUpdate } from '../shared/hydrate-slots.js';

/**
 * Individual event within a Timeline.
 *
 * @tag arc-timeline-item
 * @status stable
 * @prop {string} heading - Event heading
 * @prop {string} date - Date string to display
 * @slot - Default content.
 */
export class ArcTimelineItem extends LitElement {
  static properties = {
    heading: { type: String, reflect: true },
    date: { type: String, reflect: true },
  };

  static styles = css`
    :host { display: none; }
  `;

  constructor() {
    super();
    this.heading = '';
    this.date = '';
  }

  /**
   * Description from slotted text content.
   *
   * @returns {string}
   */
  get description() {
    return this.textContent.trim();
  }

  updated() {
    requestOwnerUpdate(this, 'arc-timeline');
  }

  _onSlotChange() {
    requestOwnerUpdate(this, 'arc-timeline');
  }

  render() {
    return html`<slot @slotchange=${this._onSlotChange}></slot>`;
  }
}
