import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { MenuKeyboardController } from '../shared/menu-keyboard.js';
import { DismissController } from '../shared/dismiss-controller.js';
import { PositionController } from '../shared/position-controller.js';
import { managedPanelStyles } from '../shared/position-styles.js';
import { observeResize } from '../shared/subscriptions.js';
import { isEditingTarget } from '../shared/editing-target.js';
import '../content/icon.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, flag, oneOf } from '../shared/props.js';

/**
 * Horizontal toolbar with prefix, center, and suffix slots.
 *
 * @tag arc-toolbar
 * @status stable
 * @requires arc-icon
 * @prop {boolean} sticky - When set, the toolbar uses position: sticky with top: 0 and z-index: 50, keeping it visible as the user scrolls through content below.
 * @prop {'sm' | 'md' | 'lg'} size - Controls the toolbar height. `md`, the default, is 48px for primary toolbars; `sm` is 36px for secondary or nested toolbars; `lg` is 60px.
 * @prop {boolean} border - Renders a subtle bottom border (--border-subtle) to visually separate the toolbar from the content below. Enabled by default.
 * @prop {boolean} overflow - Enables responsive overflow collapse. A ResizeObserver measures available width; slotted items that do not fit are collapsed (hidden via the reversible hidden attribute) from the end of the item list, and a "More" trigger opens a menu of proxy items that re-dispatch clicks to the hidden originals. Note: because slotted nodes cannot be moved into the overflow panel, complex custom content is represented in the menu only by its text label (or the label attribute on arc-button / arc-icon-button).
 * @prop {string} label - Accessible name for the toolbar landmark (`aria-label`). Defaults to `"Toolbar"`.
 * @fires {CustomEvent<{ hiddenCount: number }>} arc-overflow-change - Fired when the set of collapsed items changes (only with the overflow prop). detail: { hiddenCount: number }.
 * @slot prefix - Content pinned to the inline-start edge of the bar.
 * @slot - Default content.
 * @slot suffix - Content pinned to the inline-end edge of the bar.
 * @csspart more
 * @csspart overflow-panel
 * @csspart overflow-item
 * @csspart base
 * @csspart prefix
 * @csspart center
 * @csspart suffix
 */
export class ArcToolbar extends DeclaredPropsMixin(LitElement) {
  static properties = {
    sticky: flag(false),
    // Canonical members and order (V4-PLAN 4.3). It declared ['md', 'sm']:
    // right default, reversed order, and no `lg` at all, so a toolbar could not
    // be made taller while every other control in the library could. The
    // explicit default keeps `md` the default now that `sm` is first.
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),
    border: flag(true, { negative: 'no-border' }),
    overflow: flag(false),
    label: { type: String },
    _overflowItems: { state: true },
    _menuOpen: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
        font-family: var(--font-body);
      }

      :host([sticky]) {
        position: sticky;
        top: 0;
        z-index: 50;
      }

      .toolbar {
        display: flex;
        align-items: center;
        height: 48px;
        min-width: 0;
        padding: 0 var(--space-md);
        background: var(--surface-raised);
        gap: var(--space-sm);
      }

      :host([size='sm']) .toolbar {
        height: 36px;
        padding: 0 var(--space-sm);
      }

      /* The default is 48px with --space-md padding, from the base rule above,
         and sm steps down to 36. lg steps up by the same 12px. */
      :host([size='lg']) .toolbar {
        height: 60px;
        padding: 0 var(--space-lg);
      }

      :host([border]) .toolbar {
        border-bottom: 1px solid var(--divider);
      }

      .toolbar__start {
        display: flex;
        align-items: center;
        gap: var(--space-sm);
        flex-shrink: 0;
      }

      .toolbar__center {
        display: flex;
        align-items: center;
        gap: var(--space-sm);
        flex: 1;
        min-width: 0;
        overflow: hidden;
        justify-content: center;
        justify-content: safe center;
      }

      .toolbar__end {
        display: flex;
        align-items: center;
        gap: var(--space-sm);
        flex-shrink: 0;
        margin-inline-start: auto;
      }

      /* Overflow collapse prevents slotted items from forcing the row wider */
      :host([overflow]) .toolbar {
        overflow: hidden;
      }

      .toolbar__overflow {
        position: relative;
        flex-shrink: 0;
        display: flex;
        align-items: center;
      }

      .overflow__more {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 32px;
        height: 32px;
        border: 1px solid transparent;
        border-radius: var(--radius-md);
        background: transparent;
        color: var(--text-secondary);
        cursor: pointer;
        transition: background var(--transition-fast), color var(--transition-fast), border-color var(--transition-fast);
      }

      :host([size='sm']) .overflow__more {
        width: 28px;
        height: 28px;
      }

      :host([size='lg']) .overflow__more {
        width: 40px;
        height: 40px;
      }

      .overflow__more:hover {
        background: var(--surface-hover);
        color: var(--text-primary);
      }

      .overflow__more:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
      }

      .overflow__panel {
        position: absolute;
        z-index: var(--z-dropdown);
        top: calc(100% + var(--space-xs));
        inset-inline-end: 0;
        /* Sizes to its widest collapsed action rather than to the width available
           from a narrow positioned ancestor (a toolbar in a sidebar is exactly
           the case that squeezed it). See the note in navigation/menubar.js. */
        width: max-content;
        min-width: 200px;
        max-width: var(--menu-max-width, min(420px, calc(100vw - 2 * var(--space-md))));
        overflow-y: auto;
        display: none;
        flex-direction: column;
        background: var(--surface-raised);
        border: 1px solid var(--border-default);
        border-radius: var(--radius-md);
        padding: var(--space-xs) 0;
        box-shadow: var(--shadow-overlay);
        opacity: 0;
        transform: translateY(-4px);
        transition:
          opacity var(--transition-base),
          transform var(--transition-base),
          display var(--transition-base),
          overlay var(--transition-base);
        transition-behavior: allow-discrete;
      }

      .overflow__panel.is-open {
        display: flex;
        opacity: 1;
        transform: translateY(0);
      }

      @starting-style {
        .overflow__panel.is-open {
          opacity: 0;
          transform: translateY(-4px);
        }
      }

      .overflow__item {
        display: flex;
        align-items: center;
        gap: var(--space-sm);
        width: 100%;
        padding: var(--touch-pad) var(--space-md);
        min-height: var(--touch-min);
        border: none;
        background: transparent;
        color: var(--text-secondary);
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        cursor: pointer;
        text-align: start;
        transition: background var(--transition-fast), color var(--transition-fast);
        outline: none;
      }

      .overflow__item:hover,
      .overflow__item.is-focused {
        background: var(--surface-hover);
        color: var(--text-primary);
      }

      .overflow__item:focus-visible {
        box-shadow: inset var(--interactive-focus);
      }
    `,
    managedPanelStyles('overflow__panel', { openCls: 'is-open' }),
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = {
    prefix: '_onSlotChange',
    '': '_onSlotChange',
    suffix: '_onSlotChange',
  };

  constructor() {
    super();
    this.label = '';
    this._overflowItems = [];
    this._menuOpen = false;
    this._widthCache = new WeakMap();
    this._raf = 0;
    this._menuAttachRaf = 0;
    this._pendingFocus = null;
    this._lastFocusedIndex = -1;
    this._menuKb = new MenuKeyboardController(this, {
      getItemCount: () => this._overflowItems.length,
      getItemLabel: (i) => this._itemLabel(this._overflowItems[i], i),
      onSelect: (i) => this._activateItem(i),
      onClose: () => this._closeMenu(true),
    });
    this._dismiss = new DismissController(this, {
      onDismiss: () => this._closeMenu(false),
      when: () => this._menuOpen,
    });
    this._position = new PositionController(this, {
      anchor: () => this.shadowRoot?.querySelector('.overflow__more'),
      floating: () => this.shadowRoot?.querySelector('.overflow__panel'),
      align: () => 'end',
      fallbackAlign: 'end',
      offset: 4,
      constrainSize: true,
    });
    observeResize(
      this,
      () => (this.overflow ? this : null),
      () => this._scheduleMeasure(),
    );
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = 0;
    }
    if (this._menuAttachRaf) {
      cancelAnimationFrame(this._menuAttachRaf);
      this._menuAttachRaf = 0;
    }
  }

  updated(changed) {
    if (changed.has('overflow')) {
      if (this.overflow) {
        this._scheduleMeasure();
      } else {
        this._restoreAll();
      }
    }

    if (changed.has('_menuOpen')) {
      this._menuOpen ? this._position.show() : this._position.hide();
      if (this._menuAttachRaf) {
        cancelAnimationFrame(this._menuAttachRaf);
        this._menuAttachRaf = 0;
      }
      if (this._menuOpen) {
        this._menuKb.reset();
        if (this._overflowItems.length > 0) {
          this._menuKb.focusedIndex =
            this._pendingFocus === 'last' ? this._overflowItems.length - 1 : 0;
        }
        this._pendingFocus = null;
        this._menuAttachRaf = requestAnimationFrame(() => {
          this._menuAttachRaf = 0;
          if (!this._menuOpen || !this.isConnected) return;
          this._menuKb.attach();
          this._dismiss.activate();
        });
      } else {
        this._pendingFocus = null;
        this._menuKb.detach();
        this._dismiss.deactivate();
      }
    } else if (changed.has('_overflowItems') && this._menuOpen) {
      this._position.show();
    }

    // Roving focus: move real focus to the highlighted proxy item.
    const idx = this._menuOpen ? this._menuKb.focusedIndex : -1;
    if (idx >= 0 && idx !== this._lastFocusedIndex) {
      this.shadowRoot.querySelector(`#overflow-item-${idx}`)?.focus();
    }
    this._lastFocusedIndex = idx;
  }

  /** Slotted elements across prefix/center/suffix slots, in visual order. Skips items the consumer hid themselves. */
  get _slottedItems() {
    const slots = this.shadowRoot?.querySelectorAll('slot') || [];
    const items = [];
    for (const slot of slots) {
      for (const el of slot.assignedElements()) {
        if (el.hasAttribute('hidden') && !el.hasAttribute('data-arc-overflow-hidden')) continue;
        items.push(el);
      }
    }
    return items;
  }

  _onSlotChange() {
    if (this.overflow) this._scheduleMeasure();
  }

  _scheduleMeasure() {
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = requestAnimationFrame(() => {
      this._raf = 0;
      this._measure();
    });
  }

  _measure() {
    if (!this.overflow || !this.isConnected) return;
    const toolbar = this.shadowRoot.querySelector('.toolbar');
    if (!toolbar) return;

    const items = this._slottedItems;
    // Widths of currently-collapsed items are 0, so cache each item's width while visible.
    for (const el of items) {
      if (!el.hasAttribute('hidden')) this._widthCache.set(el, el.offsetWidth);
    }

    const cs = getComputedStyle(toolbar);
    const gap = parseFloat(cs.columnGap) || 0;
    // Account for the 2 inter-slot flex gaps between start/center/end wrappers.
    const avail = Math.max(
      0,
      toolbar.clientWidth -
        (parseFloat(cs.paddingLeft) || 0) -
        (parseFloat(cs.paddingRight) || 0) -
        gap * 2,
    );
    const widths = items.map((el) => this._widthCache.get(el) || 0);
    const totalOf = (n) => widths.slice(0, n).reduce((a, w) => a + w, 0) + gap * Math.max(0, n - 1);

    let visibleCount = items.length;
    if (totalOf(items.length) > avail) {
      const moreEl = this.shadowRoot.querySelector('.toolbar__overflow');
      const reserve = (moreEl?.offsetWidth || 36) + gap;
      while (visibleCount > 0 && totalOf(visibleCount) + reserve > avail) visibleCount -= 1;
    }

    this._applyHidden(items, items.slice(visibleCount));
  }

  _applyHidden(items, hiddenItems) {
    const toHide = new Set(hiddenItems);
    let changed =
      hiddenItems.length !== this._overflowItems.length ||
      hiddenItems.some((el, i) => el !== this._overflowItems[i]);
    for (const el of items) {
      const collapsedByUs = el.hasAttribute('data-arc-overflow-hidden');
      if (toHide.has(el) && !collapsedByUs) {
        // We never own slotted light DOM, so we hide via the reversible `hidden`
        // attribute (plus a data marker so we only ever un-hide what we hid),
        // never style.display, which would clobber consumer inline styles.
        el.setAttribute('data-arc-overflow-hidden', '');
        el.setAttribute('hidden', '');
        changed = true;
      } else if (!toHide.has(el) && collapsedByUs) {
        el.removeAttribute('hidden');
        el.removeAttribute('data-arc-overflow-hidden');
        changed = true;
      }
    }
    if (!changed) return;

    this._overflowItems = hiddenItems;
    if (hiddenItems.length === 0 && this._menuOpen) this._closeMenu(false);
    this.dispatchEvent(
      new CustomEvent('arc-overflow-change', {
        detail: { hiddenCount: hiddenItems.length },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _restoreAll() {
    this._applyHidden(this._slottedItems, []);
  }

  /** Label shown for a collapsed item's proxy menu entry. */
  _itemLabel(el, index) {
    const tag = el.tagName;
    if (tag === 'ARC-BUTTON' || tag === 'ARC-ICON-BUTTON') {
      const label = el.getAttribute('label');
      if (label) return label;
    }
    return (
      el.textContent.trim() ||
      el.getAttribute('aria-label') ||
      el.getAttribute('title') ||
      `Item ${index + 1}`
    );
  }

  _toggleMenu() {
    this._menuOpen = !this._menuOpen;
  }

  _onMoreKeydown(e) {
    if (this._menuOpen) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      this._pendingFocus = e.key === 'ArrowUp' ? 'last' : 'first';
      this._menuOpen = true;
    }
  }

  _onToolbarKeydown(e) {
    if (this._menuOpen || isEditingTarget(e)) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') {
      return;
    }
    const controls = [
      ...this._slottedItems.filter((el) => !el.hasAttribute('hidden') && !el.disabled),
    ];
    const moreBtn = this.shadowRoot?.querySelector('.overflow__more');
    if (moreBtn) controls.push(moreBtn);
    if (controls.length < 2) return;

    const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
    const idx = controls.findIndex((el) => path.includes(el));
    if (idx === -1) return;

    const rtl = getComputedStyle(this).direction === 'rtl';
    let next = idx;
    if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = controls.length - 1;
    else {
      const delta = (e.key === 'ArrowRight') !== rtl ? 1 : -1;
      next = (idx + delta + controls.length) % controls.length;
    }
    if (next !== idx) {
      e.preventDefault();
      controls[next].focus?.();
    }
  }

  _closeMenu(restoreFocus = true) {
    if (!this._menuOpen) return;
    this._menuOpen = false;
    if (restoreFocus) {
      this.shadowRoot?.querySelector('.overflow__more')?.focus?.();
    }
  }

  _activateItem(index) {
    const original = this._overflowItems[index];
    this._closeMenu(true);
    // Proxy pattern: the hidden original stays slotted in the light DOM
    // (nodes can't be reparented into our shadow overlay), so the panel shows
    // a text-label proxy and re-dispatches the click to the real element.
    // Limitation: complex custom content is represented only by its text label.
    original?.click();
  }

  _renderOverflow() {
    if (!this.overflow || this._overflowItems.length === 0) return null;
    const iconSize = this.size === 'sm' ? 'xs' : this.size === 'lg' ? 'md' : 'sm';
    return html`
      <div class="toolbar__overflow">
        <button
          class="overflow__more"
          type="button"
          aria-label="More actions"
          aria-haspopup="menu"
          aria-expanded=${this._menuOpen ? 'true' : 'false'}
          aria-controls="toolbar-overflow-menu"
          part="more"
          @click=${this._toggleMenu}
          @keydown=${this._onMoreKeydown}
        >
          <arc-icon name="dots-three" size=${iconSize} aria-hidden="true"></arc-icon>
        </button>
        <div
          id="toolbar-overflow-menu"
          class="overflow__panel ${this._menuOpen ? 'is-open' : ''}"
          role="menu"
          aria-hidden=${this._menuOpen ? 'false' : 'true'}
          part="overflow-panel"
        >
          ${this._overflowItems.map(
            (el, i) => html`
            <button
              id="overflow-item-${i}"
              class="overflow__item ${i === this._menuKb.focusedIndex ? 'is-focused' : ''}"
              role="menuitem"
              tabindex=${i === this._menuKb.focusedIndex ? '0' : '-1'}
              part="overflow-item"
              @click=${() => this._activateItem(i)}
              @mouseenter=${() => {
                this._menuKb.focusedIndex = i;
                this.requestUpdate();
              }}
            >${this._itemLabel(el, i)}</button>
          `,
          )}
        </div>
      </div>
    `;
  }

  /** The slotchange DSD swallows. See shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    return html`
      <div
        class="toolbar"
        part="base"
        role="toolbar"
        aria-label=${this.label || 'Toolbar'}
        @keydown=${this._onToolbarKeydown}
      >
        <div class="toolbar__start" part="prefix">
          <slot name="prefix" @slotchange=${this._onSlotChange}></slot>
        </div>
        <div class="toolbar__center" part="center">
          <slot @slotchange=${this._onSlotChange}></slot>
        </div>
        <div class="toolbar__end" part="suffix">
          <slot name="suffix" @slotchange=${this._onSlotChange}></slot>
        </div>
        ${this._renderOverflow()}
      </div>
    `;
  }
}
