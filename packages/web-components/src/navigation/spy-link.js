import { LitElement, html, css } from 'lit';
import { DeclaredPropsMixin, int } from '../shared/props.js';

/**
 * Navigation anchor that highlights when its target section is in view.
 *
 * @tag arc-spy-link
 * @status stable
 * @prop {string} target - ID of the section to observe
 * @prop {number} level - Nesting depth for visual indentation. Level 0 links render at default size; level 1+ links are indented and use a smaller font size.
 * @slot - Default content.
 */
export class ArcSpyLink extends DeclaredPropsMixin(LitElement) {
  static properties = {
    target: { type: String, reflect: true },
    level: int({ default: 0, min: 0, clamp: 'toRange', reflect: true }),
  };

  static styles = css`
    :host { display: none; }
  `;

  constructor() {
    super();
    this.target = '';
  }

  /** @returns {string} */
  get label() {
    return this.textContent.trim();
  }

  updated(changed) {
    if (
      (changed.has('target') && changed.get('target') !== undefined) ||
      (changed.has('level') && changed.get('level') !== undefined)
    ) {
      const spy = this.closest?.('arc-scroll-spy');
      spy?._measure?.();
      spy?.requestUpdate?.();
    }
  }

  _onSlotChange() {
    if (this.hasUpdated) this.closest?.('arc-scroll-spy')?.requestUpdate?.();
  }

  render() {
    return html`<slot @slotchange=${this._onSlotChange}></slot>`;
  }
}
