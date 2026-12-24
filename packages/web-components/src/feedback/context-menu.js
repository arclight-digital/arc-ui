import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { deepActiveElement } from '../shared/trigger-aria.js';
import { PositionController } from '../shared/position-controller.js';
import { DismissController } from '../shared/dismiss-controller.js';
import { managedPanelStyles } from '../shared/position-styles.js';
import { MENU_CHILD_TAGS, menuSections } from '../shared/menu-label.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, flag } from '../shared/props.js';

/**
 * Right-click context menu with keyboard shortcuts.
 *
 * @tag arc-context-menu
 * @status stable
 * @child arc-menu-item
 * @child arc-menu-divider
 * @child arc-menu-label
 * @requires arc-divider
 * @requires arc-icon
 * @requires arc-menu-item
 * @requires arc-menu-divider
 * @requires arc-menu-label
 * @prop {boolean} open - Controls the visibility of the context menu. Set to true when the contextmenu event fires; set to false when the user selects an item, clicks the backdrop, or presses Escape.
 * @fires {CustomEvent<void>} arc-open - Fired when the context menu opens
 * @fires {CustomEvent<void>} arc-close - Fired when the context menu closes
 * @fires {CustomEvent<{ value: string, item: { label: string, shortcut: string, value: string } }>} arc-select - Fired when a menu item is selected
 * @slot - `arc-menu-item`, `arc-menu-divider` and `arc-menu-label` elements. A label heads the items after it as one named group. Read as data: the component renders its own copy of each, and the elements you author stay hidden. Target the rendered copy, by role and text, in tests.
 * @slot content
 * @csspart base - The root element.
 * @csspart menu
 * @csspart divider
 * @csspart group - The items under one `arc-menu-label`.
 * @csspart label - A group heading, drawn from `arc-menu-label`.
 */
export class ArcContextMenu extends DeclaredPropsMixin(LitElement) {
  static properties = {
    open: flag(false),
    _activeIndex: { state: true },
    _children: { state: true },
  };
  // _x/_y are not reactive state: PositionController writes the
  // menu's coordinates to its inline style, and a re-render driven by them would
  // rewrite the whole style attribute and wipe what the controller just wrote.

  static styles = [
    tokenStyles,
    css`
      :host { display: contents; }

      .menu {
        position: fixed;
        z-index: var(--z-max);
        min-width: 180px;
        max-width: 280px;
        background: var(--surface-raised);
        border: 1px solid var(--border-default);
        border-radius: var(--radius-md);
        box-shadow: var(--shadow-overlay);
        padding: var(--space-xs) 0;
        overflow-y: auto;
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        outline: none;
        display: none;
        opacity: 0;
        transform: scale(0.96);
        transition:
          opacity var(--duration-fast) var(--ease-in),
          transform var(--duration-fast) var(--ease-in),
          display var(--duration-fast) var(--ease-in);
        transition-behavior: allow-discrete;
      }

      :host([open]) .menu {
        display: block;
        opacity: 1;
        transform: none;
        transition:
          opacity var(--duration-fast) var(--ease-out),
          transform var(--duration-fast) var(--ease-out),
          display var(--duration-fast) var(--ease-out);
        transition-behavior: allow-discrete;
      }

      @starting-style {
        :host([open]) .menu {
          opacity: 0;
          transform: scale(0.96);
        }
      }

      .menu-item {
        display: flex;
        align-items: center;
        gap: var(--space-sm);
        padding: var(--touch-pad) var(--space-md);
        min-height: var(--touch-min);
        color: var(--text-secondary);
        cursor: pointer;
        transition: background var(--transition-fast), color var(--transition-fast);
        border: none;
        background: none;
        width: 100%;
        text-align: start;
        font-family: inherit;
        font-size: inherit;
        line-height: var(--ui-lh);
      }

      .menu-item:hover,
      .menu-item.active {
        background: var(--surface-hover);
        color: var(--text-primary);
      }

      .menu-item:focus-visible {
        outline: none;
        background: var(--surface-hover);
        color: var(--text-primary);
      }

      .menu-item.disabled {
        color: var(--text-muted);
        opacity: 0.5;
        cursor: default;
      }

      .menu-item.disabled:hover {
        background: none;
        color: var(--text-muted);
      }

      .item-icon {
        flex-shrink: 0;
        width: 16px;
        text-align: center;
        font-size: var(--_text-sm);
      }

      .item-label {
        flex: 1;
      }

      .item-shortcut {
        flex-shrink: 0;
        font-size: var(--_text-sm);
        color: var(--text-muted);
        font-family: var(--font-mono);
      }

      arc-divider {
        margin: var(--space-xs) 0;
      }

      .menu-label {
        padding: var(--space-sm) var(--space-md) var(--space-xs);
        font-family: var(--font-label);
        font-size: var(--label-size);
        font-weight: var(--label-weight);
        letter-spacing: var(--label-spacing);
        text-transform: uppercase;
        color: var(--text-muted);
      }

      .slot-host { display: none; }

      @media (prefers-reduced-motion: reduce) {
        .menu { transition: none; }
      }
    `,
    managedPanelStyles('menu', { scale: 0.96, duration: 'var(--duration-fast)' }),
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_onSlotChange' };

  constructor() {
    super();
    this._x = 0;
    this._y = 0;
    this._activeIndex = -1;
    this._children = [];
    this._returnFocus = null;
    this._typeahead = '';
    this._typeaheadTimer = null;

    this._handleContextMenu = this._handleContextMenu.bind(this);
    this._parentRef = null;
    this._dismiss = new DismissController(this, {
      // _close(false): the pointer chose a new target, so don't yank focus back
      // to whatever opened the menu.
      onDismiss: () => this._close(false),
    });
    this._position = new PositionController(this, {
      // A context menu has no anchor element; it hangs off the pointer, so the
      // anchor is a zero-size box at the click.
      anchor: () => ({ x: this._x, y: this._y }),
      floating: () => this.shadowRoot?.querySelector('.menu'),
      // Down and to the right of the cursor, as a context menu does; flip turns
      // it upward or leftward near an edge rather than sliding it off the click.
      align: () => 'start',
      offset: 0,
      constrainSize: true,
    });
  }

  connectedCallback() {
    super.connectedCallback();
    this._parentRef = this.parentElement || this.parentNode;
    if (this._parentRef?.addEventListener) {
      this._parentRef.addEventListener('contextmenu', this._handleContextMenu);
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this._parentRef?.removeEventListener) {
      this._parentRef.removeEventListener('contextmenu', this._handleContextMenu);
      this._parentRef = null;
    }
    this._clearTypeahead();
  }

  _clearTypeahead() {
    this._typeahead = '';
    if (this._typeaheadTimer) {
      clearTimeout(this._typeaheadTimer);
      this._typeaheadTimer = null;
    }
  }

  updated(changed) {
    if (changed.has('open')) {
      this.open ? this._position.show() : this._position.hide();
      // The 2.4d dismissal contract, adopted here in V4-PLAN 4.4. This was the
      // last `open`-declaring overlay with neither central contract: it caught
      // outside clicks with a full-viewport invisible `<div class="backdrop">`,
      // which is the third mechanism DismissController exists to replace. That
      // div covered the page whenever the menu was open, so the click that
      // dismissed the menu never reached what it was aimed at, and a keyboard
      // user tabbing away was not covered at all, because a backdrop cannot
      // observe focus.
      this.open ? this._dismiss.activate() : this._dismiss.deactivate();
      if (!this.open) this._clearTypeahead();
    }
    // Items arriving from the slot resize the menu, which changes where it has
    // to sit to stay on screen.
    if (changed.has('_children') && this.open) this._position.show();
    if (changed.has('_activeIndex') && this.open && this._activeIndex >= 0) {
      this.shadowRoot
        ?.getElementById(`ctx-item-${this._activeIndex}`)
        ?.scrollIntoView?.({ block: 'nearest' });
    }
  }

  _onSlotChange(e) {
    this._children = e.target
      .assignedElements({ flatten: true })
      .filter((el) => MENU_CHILD_TAGS.has(el.tagName));
  }

  get _menuItems() {
    return this._children.filter((el) => el.tagName === 'ARC-MENU-ITEM' && !el.disabled);
  }

  get _selectableItems() {
    return this._menuItems.map((item) => ({ item, index: this._children.indexOf(item) }));
  }

  _handleContextMenu(e) {
    const menuEl = this.shadowRoot?.querySelector('.menu');
    if (menuEl && typeof e.composedPath === 'function' && e.composedPath().includes(menuEl)) {
      return;
    }
    e.preventDefault();

    const wasOpen = this.open;
    if (!wasOpen) this._returnFocus = deepActiveElement();
    this._x = e.clientX;
    this._y = e.clientY;
    this._activeIndex = -1;

    this.open = true;

    // A second right-click while the menu is already open changes nothing Lit
    // can see: `open` is unchanged, and `_x`/`_y` are not reactive
    // state (see the note by the property declarations), so `updated()` never
    // ran and the menu stayed at the first click, now pointing at the wrong
    // target (finding #31). Reposition explicitly; the menu is already
    // rendered, so there is nothing to wait for.
    if (wasOpen) this._position.show();

    this.dispatchEvent(
      new CustomEvent('arc-open', {
        bubbles: true,
        composed: true,
      }),
    );

    // PositionController measures and writes coordinates from updated(), before
    // the browser paints, so there is no longer a first frame at the wrong place
    // to hide behind a visibility gate.
    this.updateComplete.then(() => {
      this.shadowRoot.querySelector('.menu')?.focus();
    });
  }

  _close(restoreFocus = true) {
    if (!this.open) return;
    if (
      !this.dispatchEvent(
        new CustomEvent('arc-close', {
          bubbles: true,
          composed: true,
          cancelable: true,
        }),
      )
    )
      return;
    this.open = false;
    this._activeIndex = -1;
    this._clearTypeahead();

    if (restoreFocus && this._returnFocus && this._returnFocus.isConnected) {
      this._returnFocus.focus();
    }
    this._returnFocus = null;
  }

  _selectItem(item, index) {
    if (item.disabled || item.tagName === 'ARC-MENU-DIVIDER') return;

    this.dispatchEvent(
      new CustomEvent('arc-select', {
        detail: {
          value: item.selectionValue,
          item: {
            label: item.displayLabel,
            shortcut: item.shortcut,
            icon: item.icon,
            value: item.selectionValue,
          },
          index,
        },
        bubbles: true,
        composed: true,
      }),
    );

    this._close();
  }

  _handleKeydown(e) {
    // Escape first, and before the arrow-key guard below. That guard returns
    // early when there is nothing to move between, which also swallowed
    // Escape, so an empty menu could be opened and not dismissed by the
    // keyboard at all (finding #85). Dismissal does not depend on there being
    // anything to select.
    if (e.key === 'Escape') {
      e.preventDefault();
      this._close();
      return;
    }

    const selectable = this._selectableItems;
    if (selectable.length === 0) return;

    const currentSelectableIdx = selectable.findIndex((s) => s.index === this._activeIndex);

    switch (e.key) {
      case 'ArrowDown': {
        e.preventDefault();
        const next = currentSelectableIdx < selectable.length - 1 ? currentSelectableIdx + 1 : 0;
        this._activeIndex = selectable[next].index;
        break;
      }
      case 'ArrowUp': {
        e.preventDefault();
        const prev = currentSelectableIdx > 0 ? currentSelectableIdx - 1 : selectable.length - 1;
        this._activeIndex = selectable[prev].index;
        break;
      }
      case 'Home': {
        e.preventDefault();
        this._activeIndex = selectable[0].index;
        break;
      }
      case 'End': {
        e.preventDefault();
        this._activeIndex = selectable[selectable.length - 1].index;
        break;
      }
      case 'Enter':
      case ' ': {
        e.preventDefault();
        if (this._activeIndex >= 0) {
          this._selectItem(this._children[this._activeIndex], this._activeIndex);
        }
        break;
      }
      default: {
        if (!e.altKey && !e.ctrlKey && !e.metaKey && e.key.length === 1 && e.key !== ' ') {
          if (this._typeaheadTimer) clearTimeout(this._typeaheadTimer);
          this._typeahead += e.key.toLowerCase();
          this._typeaheadTimer = setTimeout(() => {
            this._typeahead = '';
            this._typeaheadTimer = null;
          }, 500);
          const count = selectable.length;
          const start = currentSelectableIdx >= 0 ? (currentSelectableIdx + 1) % count : 0;
          const findMatch = (prefix, from) => {
            for (let offset = 0; offset < count; offset++) {
              const entry = selectable[(from + offset) % count];
              const label = String(entry.item.displayLabel ?? '')
                .trim()
                .toLowerCase();
              if (label.startsWith(prefix)) return entry.index;
            }
            return -1;
          };
          let match = findMatch(
            this._typeahead,
            this._typeahead.length === 1 ? start : Math.max(0, currentSelectableIdx),
          );
          if (match === -1 && this._typeahead.length > 1) {
            this._typeahead = e.key.toLowerCase();
            match = findMatch(this._typeahead, start);
          }
          if (match !== -1) {
            e.preventDefault();
            this._activeIndex = match;
          }
        }
        break;
      }
    }
  }

  _renderChild(child, i) {
    if (child.tagName === 'ARC-MENU-DIVIDER') {
      return html`<arc-divider variant="line" part="divider"></arc-divider>`;
    }

    return html`
      <button
        id="ctx-item-${i}"
        class="menu-item ${child.disabled ? 'disabled' : ''} ${i === this._activeIndex ? 'active' : ''}"
        role="menuitem"
        ?disabled=${child.disabled}
        aria-disabled=${child.disabled ? 'true' : 'false'}
        tabindex="-1"
        @click=${() => this._selectItem(child, i)}
        @pointerenter=${() => {
          if (!child.disabled) this._activeIndex = i;
        }}
      >
        ${child.icon ? html`<arc-icon name=${child.icon} size="16" class="item-icon" aria-hidden="true"></arc-icon>` : ''}
        <span class="item-label">${child.displayLabel}</span>
        ${child.shortcut ? html`<span class="item-shortcut">${child.shortcut}</span>` : ''}
      </button>
    `;
  }

  /** The slotchange DSD swallows; see shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    return html`
      <div part="base" class="slot-host"><slot @slotchange=${this._onSlotChange}></slot></div>
      <slot name="content"></slot>
      <div
        class="menu"
        part="menu"
        role="menu"
        tabindex="-1"
        ?inert=${!this.open}
        aria-activedescendant=${this.open && this._activeIndex >= 0 ? `ctx-item-${this._activeIndex}` : nothing}
        @keydown=${this._handleKeydown}
      >
        ${menuSections(this._children).map(({ label, entries }) => {
          const items = entries.map(({ child, index: i }) => this._renderChild(child, i));
          if (!label) return items;
          // Visual heading; the group carries the same text as its name. See
          // arc-dropdown-menu, which draws labels the same way.
          return html`
            <div role="group" aria-label=${label.displayLabel} part="group">
              <div class="menu-label" aria-hidden="true" part="label">${label.displayLabel}</div>
              ${items}
            </div>
          `;
        })}
      </div>
    `;
  }
}
