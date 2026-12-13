import { LitElement, html, css } from 'lit';
import { DeclaredPropsMixin, flag } from '../shared/props.js';

/**
 * Node within a TreeView. Can nest for sub-trees.
 *
 * @tag arc-tree-item
 * @status stable
 * @child arc-tree-item
 * @prop {string} label - Item label text
 * @prop {string} value - Optional stable identifier reported on `arc-select`. Falls back to `label`.
 * @prop {string} icon - Icon or emoji
 * @prop {boolean} expanded - Expand child items
 * @slot - Nested `arc-tree-item` elements, the children of this branch.
 */
export class ArcTreeItem extends DeclaredPropsMixin(LitElement) {
  static properties = {
    label: { type: String, reflect: true },
    value: { type: String, reflect: true },
    icon: { type: String },
    expanded: flag(false),
  };

  static styles = css`
    :host { display: contents; }
  `;

  constructor() {
    super();
    this.label = '';
    this.value = '';
    this.icon = '';
  }

  /** Nested arc-tree-item children */
  get items() {
    return [...this.querySelectorAll(':scope > arc-tree-item')];
  }

  get hasChildren() {
    return this.items.length > 0;
  }

  updated(changed) {
    const keys = ['label', 'value', 'icon', 'expanded'];
    if (keys.some((k) => changed.has(k) && changed.get(k) !== undefined)) {
      const tree = this.closest?.('arc-tree-view');
      if (changed.has('expanded')) tree?._syncItemExpanded?.(this);
      else tree?.requestUpdate?.();
    }
  }

  _onSlotChange() {
    if (this.hasUpdated) this.closest?.('arc-tree-view')?.requestUpdate?.();
  }

  render() {
    return html`<slot @slotchange=${this._onSlotChange}></slot>`;
  }
}
