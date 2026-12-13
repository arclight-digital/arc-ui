import { LitElement, html, css } from 'lit';
import { requestOwnerUpdate } from '../shared/hydrate-slots.js';

/**
 * Individual step within a Stepper.
 *
 * @tag arc-step
 * @status stable
 * @prop {string} label - Step label text
 * @slot - Default content.
 */
export class ArcStep extends LitElement {
  static properties = {
    label: { type: String, reflect: true },
  };

  static styles = css`
    :host { display: none; }
  `;

  constructor() {
    super();
    this.label = '';
  }

  updated() {
    requestOwnerUpdate(this, 'arc-stepper');
  }

  _onSlotChange() {
    requestOwnerUpdate(this, 'arc-stepper');
  }

  render() {
    return html`<slot @slotchange=${this._onSlotChange}></slot>`;
  }
}
