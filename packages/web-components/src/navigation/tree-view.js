import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';

/**
 * Hierarchical tree structure with expandable/collapsible nodes, selection tracking, keyboard
 * navigation, and indentation guide lines.
 *
 * @tag arc-tree-view
 * @status stable
 * @child arc-tree-item
 * @requires arc-tree-item
 * @prop {string} label - Accessible name for the tree (`aria-label`). Defaults to `"Tree"`.
 * @fires {CustomEvent<{ item: { label: string, icon: string }, path: string[], expanded: boolean }>} arc-toggle - Fired when a tree node is expanded or collapsed. `path` is the node's label chain from the root and is what identifies it: two nodes may share a label.
 * @fires {CustomEvent<{ value: string, item: { label: string, icon: string }, path: string[] }>} arc-select - Fired when a tree item is selected. `path` is the node's label chain from the root, matching `arc-toggle`.
 * @slot - `arc-tree-item` elements. Read as data: the component renders its own copy of each, and the elements you author stay hidden. Target the rendered copy, by role and text, in tests.
 * @csspart base - The root element.
 * @csspart tree - The root list. The nested lists at deeper levels are `group`.
 * @csspart group - A nested list under an expanded branch.
 * @csspart item
 * @csspart row
 */
export class ArcTreeView extends LitElement {
  static properties = {
    label: { type: String },
    _items: { state: true },
    _selected: { state: true },
    _focusedKey: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
        font-family: var(--font-body);
        color: var(--text-primary);
      }

      .tree {
        list-style: none;
        margin: 0;
        padding: 0;
      }

      .tree__group {
        list-style: none;
        margin: 0;
        padding: 0;
        animation: tree-reveal var(--duration-fast) var(--ease-out) backwards;
      }

      @keyframes tree-reveal {
        from {
          opacity: 0;
          transform: translateY(-2px);
        }
      }

      .tree__item {
        position: relative;
      }

      .tree__row {
        display: flex;
        align-items: center;
        gap: var(--space-xs);
        width: 100%;
        text-align: start;
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        color: var(--text-secondary);
        background: none;
        border: none;
        padding-block: var(--space-xs);
        padding-inline: var(--nav-row-inset) var(--space-sm);
        border-radius: var(--radius-sm);
        cursor: pointer;
        transition: background var(--transition-fast), color var(--transition-fast);
        white-space: nowrap;
      }

      .tree__row:hover {
        color: var(--text-primary);
        background: rgba(var(--interactive-rgb), 0.04);
      }

      .tree__row--selected {
        color: var(--interactive);
        background: rgba(var(--interactive-rgb), 0.1);
      }

      .tree__row:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
      }

      .tree__chevron {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 16px;
        height: 16px;
        flex-shrink: 0;
        transition: transform var(--duration-base) var(--ease-out);
      }

      .tree__chevron--expanded {
        transform: rotate(90deg);
      }

      .tree__chevron--placeholder {
        visibility: hidden;
      }

      .tree__icon {
        display: inline-flex;
        flex-shrink: 0;
        font-size: var(--_text-sm);
      }

      .tree__label {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .tree__line {
        position: absolute;
        inset-inline-start: 11px;
        top: 0;
        bottom: 0;
        width: 1px;
        background: var(--divider);
      }

      .tree__slot-host { display: none; }

      @media (prefers-reduced-motion: reduce) {
        .tree__group { animation: none; }
        .tree__chevron { transition: none; }
      }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_onSlotChange' };

  constructor() {
    super();
    this.label = '';
    this._items = [];
    this._selected = null;
    this._focusedKey = null;
    this._expandedSet = new Set();
  }

  _onSlotChange(e) {
    this._items = e.target
      .assignedElements({ flatten: true })
      .filter((el) => el.tagName === 'ARC-TREE-ITEM');
  }

  /** Called by a child `arc-tree-item` when its `expanded` property flips programmatically. */
  _syncItemExpanded(targetItem) {
    const key = this._findKeyForItem(this._items, targetItem);
    if (key) {
      if (targetItem.expanded) {
        this._expandedSet.add(key);
        this._expandedSet.delete(`collapsed:${key}`);
      } else {
        this._expandedSet.delete(key);
        this._expandedSet.add(`collapsed:${key}`);
      }
    }
    this.requestUpdate();
  }

  _findKeyForItem(items, target, parentKey = '') {
    for (let idx = 0; idx < (items?.length ?? 0); idx++) {
      const item = items[idx];
      const key = this._nodeKey(parentKey, idx, item);
      if (item === target) return key;
      const found = this._findKeyForItem(item.items, target, key);
      if (found) return found;
    }
    return null;
  }

  /**
   * Unique identity key for a node, disambiguated by sibling index so even two
   * sibling nodes with identical labels never collide on selection, expansion,
   * or roving focus. Event payloads keep the human-readable label `path`.
   */
  _nodeKey(parentKey, idx, item) {
    const seg = `${idx}:${item.label}`;
    return parentKey ? `${parentKey}\u001F${seg}` : seg;
  }

  /** Stable DOM-safe ID suffix for `aria-owns` / `id`. */
  _groupId(key) {
    return `tree-grp-${key.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  }

  _isExpanded(item, key) {
    if (this._expandedSet.has(key)) return true;
    return item.expanded === true && !this._expandedSet.has(`collapsed:${key}`);
  }

  _toggleExpand(item, path, key, e) {
    e?.stopPropagation?.();
    const wasExpanded = this._isExpanded(item, key);

    if (wasExpanded) {
      this._expandedSet.delete(key);
      this._expandedSet.add(`collapsed:${key}`);
    } else {
      this._expandedSet.add(key);
      this._expandedSet.delete(`collapsed:${key}`);
    }

    this.dispatchEvent(
      new CustomEvent('arc-toggle', {
        // `path` carries the identity, as the arc-select detail always did.
        // The two events used to disagree about what names a node, so a
        // consumer could not tell which of two same-named branches had moved
        // (#23). No apostrophes in here: event-conventions.js balances quotes
        // across the argument text and does not skip comments, so one turns
        // every later dispatch in the file invisible to it.
        detail: { item: { label: item.label, icon: item.icon }, path, expanded: !wasExpanded },
        bubbles: true,
        composed: true,
      }),
    );

    this.requestUpdate();
  }

  _selectItem(item, path, key) {
    this._selected = key;

    this.dispatchEvent(
      new CustomEvent('arc-select', {
        detail: {
          value: item.value || item.label,
          item: { label: item.label, icon: item.icon },
          path,
        },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _focusByKey(key) {
    const rows = [...(this.shadowRoot?.querySelectorAll('.tree__row') ?? [])];
    const target = rows.find((r) => r.dataset.key === key);
    target?.focus();
  }

  _onKeyDown(e, item, path, key, parentKey, siblings, hasChildren) {
    const rows = [...this.shadowRoot.querySelectorAll('.tree__row')];
    const idx = rows.indexOf(e.target);
    switch (e.key) {
      case 'ArrowRight': {
        e.preventDefault();
        if (hasChildren) {
          if (!this._isExpanded(item, key)) {
            this._toggleExpand(item, path, key, e);
          } else if (idx >= 0 && idx < rows.length - 1) {
            rows[idx + 1].focus();
          }
        }
        break;
      }
      case 'ArrowLeft': {
        e.preventDefault();
        if (hasChildren && this._isExpanded(item, key)) {
          this._toggleExpand(item, path, key, e);
        } else if (parentKey) {
          this._focusByKey(parentKey);
        }
        break;
      }
      case 'ArrowDown':
      case 'ArrowUp': {
        e.preventDefault();
        if (e.key === 'ArrowDown' && idx < rows.length - 1) rows[idx + 1].focus();
        if (e.key === 'ArrowUp' && idx > 0) rows[idx - 1].focus();
        break;
      }
      case 'Home': {
        e.preventDefault();
        rows[0]?.focus();
        break;
      }
      case 'End': {
        e.preventDefault();
        rows[rows.length - 1]?.focus();
        break;
      }
      case '*': {
        e.preventDefault();
        let changed = false;
        siblings.forEach((sib, sIdx) => {
          if (sib.items.length > 0) {
            const sibKey = this._nodeKey(parentKey, sIdx, sib);
            if (!this._isExpanded(sib, sibKey)) {
              this._expandedSet.add(sibKey);
              this._expandedSet.delete(`collapsed:${sibKey}`);
              changed = true;
            }
          }
        });
        if (changed) this.requestUpdate();
        break;
      }
      case 'Enter':
      case ' ':
        e.preventDefault();
        this._selectItem(item, path, key);
        break;
      default: {
        if (!e.altKey && !e.ctrlKey && !e.metaKey && e.key.length === 1 && rows.length > 1) {
          const ch = e.key.toLowerCase();
          for (let offset = 1; offset <= rows.length; offset++) {
            const row = rows[(Math.max(0, idx) + offset) % rows.length];
            const text = (row.querySelector('.tree__label')?.textContent ?? '')
              .trim()
              .toLowerCase();
            if (text.startsWith(ch)) {
              e.preventDefault();
              row.focus();
              break;
            }
          }
        }
        break;
      }
    }
  }

  _collectVisibleKeys(items, parentKey = '', keys = []) {
    (items || []).forEach((item, idx) => {
      const key = this._nodeKey(parentKey, idx, item);
      keys.push(key);
      if (item.items.length > 0 && this._isExpanded(item, key)) {
        this._collectVisibleKeys(item.items, key, keys);
      }
    });
    return keys;
  }

  _renderItems(items, level = 0, parentPath = [], parentKey = '', focusKey = null, groupId = null) {
    const list = items || [];
    return html`
      <ul
        id=${groupId || nothing}
        class="${level === 0 ? 'tree' : 'tree__group'}"
        role="${level === 0 ? 'tree' : 'group'}"
        aria-label=${level === 0 ? this.label || 'Tree' : nothing}
        part="${level === 0 ? 'base tree' : 'group'}"
      >
        ${list.map((item, idx) => {
          const children = item.items;
          const hasChildren = children.length > 0;
          const path = [...parentPath, item.label];
          const key = this._nodeKey(parentKey, idx, item);
          const expanded = this._isExpanded(item, key);
          const isSelected = this._selected === key;
          const childGroupId = hasChildren && expanded ? this._groupId(key) : null;

          return html`
            <li class="tree__item" role="none" part="item">
              ${level > 0 ? html`<div class="tree__line" style="inset-inline-start: ${level * 16 + 3}px"></div>` : ''}
              <button
                type="button"
                class="tree__row ${isSelected ? 'tree__row--selected' : ''}"
                data-key=${key}
                style="padding-inline-start: calc(var(--nav-row-inset) + ${level * 16}px)"
                role="treeitem"
                aria-level=${level + 1}
                aria-setsize=${list.length}
                aria-posinset=${idx + 1}
                aria-owns=${childGroupId || nothing}
                aria-expanded=${hasChildren ? String(expanded) : nothing}
                aria-selected=${isSelected ? 'true' : 'false'}
                tabindex=${focusKey ? (key === focusKey ? '0' : '-1') : level === 0 && idx === 0 ? '0' : '-1'}
                @focus=${() => {
                  this._focusedKey = key;
                }}
                @click=${(e) => {
                  this._selectItem(item, path, key);
                  if (hasChildren) this._toggleExpand(item, path, key, e);
                }}
                @keydown=${(e) => this._onKeyDown(e, item, path, key, parentKey, list, hasChildren)}
                part="row"
              >
                <span class="tree__chevron ${hasChildren ? (expanded ? 'tree__chevron--expanded' : '') : 'tree__chevron--placeholder'}">
                  ${
                    hasChildren
                      ? html`
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                      <path d="M3 1.5L7 5L3 8.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                  `
                      : ''
                  }
                </span>
                ${item.icon ? html`<span class="tree__icon" aria-hidden="true">${item.icon}</span>` : ''}
                <span class="tree__label">${item.label}</span>
              </button>
              ${hasChildren && expanded ? this._renderItems(children, level + 1, path, key, focusKey, childGroupId) : ''}
            </li>
          `;
        })}
      </ul>
    `;
  }

  /** The slotchange DSD swallows: see shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    const visibleKeys = this._collectVisibleKeys(this._items);
    const focusKey = visibleKeys.includes(this._focusedKey) ? this._focusedKey : null;
    return html`
      <div class="tree__slot-host">
        <slot @slotchange=${this._onSlotChange}></slot>
      </div>
      ${this._renderItems(this._items, 0, [], '', focusKey, null)}
    `;
  }
}
