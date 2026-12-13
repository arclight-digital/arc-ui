import { LitElement, html, css } from 'lit';

/**
 * Action item inside a CommandPalette.
 *
 * @tag arc-command-item
 * @status stable
 * @prop {string} label - Display text for the command item. Falls back to slotted text content when unset.
 * @prop {string} shortcut - Keyboard shortcut hint
 * @prop {string} icon - Name of the icon to display before the item label.
 * @prop {string} keywords - Extra space-separated terms the search filter matches against but never displays, e.g. keywords="dialog popup" on a Modal item.
 * @prop {string} description - Secondary line shown under the label and matched by search. Use it for the sentence that tells two similar results apart; a docs site can put the matching passage here so a query finds page content rather than only page titles.
 * @prop {string} value - Stable identifier carried on the arc-select detail. Defaults to the label, which is fine until two items share one; give anything a handler must act on its own value rather than matching against display text.
 * @slot - Default content.
 */
export class ArcCommandItem extends LitElement {
  static properties = {
    label: { type: String, noAccessor: true },
    shortcut: { type: String, reflect: true },
    icon: { type: String },
    keywords: { type: String },
    description: { type: String },
    value: { type: String },
  };

  static styles = css`
    :host { display: none; }
  `;

  constructor() {
    super();
    this._label = undefined;
    this.shortcut = '';
    this.icon = '';
    this.keywords = '';
    this.description = '';
    this.value = '';
  }

  /**
   * Display label. Settable via property or attribute, falling back to slotted
   * text content when empty.
   *
   * @returns {string}
   */
  get label() {
    return this._label || this.textContent.trim();
  }

  set label(val) {
    const prev = this.hasUpdated ? (this._label ?? '') : this._label;
    const next = val == null ? '' : String(val);
    if (next === this._label) return;
    this._label = next;
    this.requestUpdate('label', prev);
  }

  /**
   * What arc-select reports. Falls back to the label so an item that never sets
   * `value` behaves as it always did.
   *
   * @returns {string}
   */
  get selectionValue() {
    return this.value || this.label;
  }

  updated(changed) {
    const keys = ['label', 'shortcut', 'icon', 'keywords', 'description', 'value'];
    if (keys.some((k) => changed.has(k) && changed.get(k) !== undefined)) {
      this._notifyPalette();
    }
  }

  _onSlotChange() {
    if (this.hasUpdated) this._notifyPalette();
  }

  _notifyPalette() {
    this.closest?.('arc-command-palette')?._invalidateItems?.();
  }

  render() {
    return html`<slot @slotchange=${this._onSlotChange}></slot>`;
  }
}
