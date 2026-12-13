import { LitElement, html, css } from 'lit';
import { requestOwnerUpdate } from '../shared/hydrate-slots.js';

/**
 * An individual collapsible section inside an Accordion. The question attribute supplies the
 * clickable header text, and slotted children become the expandable body content.
 *
 * @tag arc-accordion-item
 * @status stable
 * @prop {string} question - The heading text displayed on the trigger button. Should be a concise, scannable label or question.
 * @slot - Default content.
 */
export class ArcAccordionItem extends LitElement {
  static properties = {
    question: { type: String, reflect: true },
  };

  static styles = css`
    :host { display: none; }
  `;

  constructor() {
    super();
    this.question = '';
  }

  /**
   * Answer content from slotted children.
   *
   * @returns {string}
   */
  get answer() {
    return this.textContent.trim();
  }

  updated() {
    requestOwnerUpdate(this, 'arc-accordion');
  }

  _onSlotChange() {
    requestOwnerUpdate(this, 'arc-accordion');
  }

  render() {
    return html`<slot @slotchange=${this._onSlotChange}></slot>`;
  }
}
