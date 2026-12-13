import { LitElement, html, css } from 'lit';
import { resolveCarrierHref } from '../shared/anchor-adoption.js';

/**
 * An individual crumb inside a Breadcrumb trail. Each item represents one level of the page
 * hierarchy. Items with an `href` render as clickable links; the item without an `href` (typically
 * the last one) is treated as the current page and lifted to the primary text color.
 *
 * @tag arc-breadcrumb-item
 * @status stable
 * @prop {string} href - Navigation URL for this crumb. When provided, the crumb renders as a clickable link styled in muted text that brightens on hover. Omit this property on the final item to mark it as the current page; it will receive `aria-current="page"` and the primary text color automatically.
 * @slot - Default content.
 */
export class ArcBreadcrumbItem extends LitElement {
  static properties = {
    href: { type: String, reflect: true },
  };

  static styles = css`
    :host { display: none; }
  `;

  constructor() {
    super();
    this.href = '';
  }

  /**
   * Destination, preferring the explicit attribute over an anchor child.
   * Authoring `<arc-breadcrumb-item><a href="/docs">Docs</a></arc-breadcrumb-item>`
   * leaves a working trail in the pre-upgrade markup; arc-breadcrumb hides this
   * light DOM only once it has re-rendered it into shadow DOM.
   */
  get resolvedHref() {
    return resolveCarrierHref(this, this.href);
  }

  /** textContent already reaches through an anchor child, so this needs no special case. @returns {string} */
  get label() {
    return this.textContent.trim();
  }

  updated(changed) {
    if (changed.has('href') && changed.get('href') !== undefined) {
      this.closest?.('arc-breadcrumb')?.requestUpdate?.();
    }
  }

  _onSlotChange() {
    if (this.hasUpdated) this.closest?.('arc-breadcrumb')?.requestUpdate?.();
  }

  render() {
    return html`<slot @slotchange=${this._onSlotChange}></slot>`;
  }
}
