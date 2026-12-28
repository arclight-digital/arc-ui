import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, flag } from '../shared/props.js';

/**
 * Drag-and-drop reorderable list with grip handles, keyboard reordering support, and visual
 * insertion indicators.
 *
 * @tag arc-sortable-list
 * @status stable
 * @prop {boolean} disabled - Disables interaction, blocks pointer events, and reduces opacity to 50%.
 * @fires {CustomEvent<{ value: number[], order: number[] }>} arc-change - Fired when a drag or keyboard move is dropped, with updated order in detail. Escape during a keyboard move restores the order from pick-up and fires nothing.
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart list
 * @csspart item
 * @csspart handle
 * @csspart content
 */
export class ArcSortableList extends DeclaredPropsMixin(LitElement) {
  static properties = {
    disabled: flag(false),
    _items: { state: true },
    /**
     * What the live region says. Removing `aria-grabbed` (finding #42) left the
     * keyboard reorder protocol announced by nothing at all; the attribute was
     * dead, but it was the only ARIA state the rows carried. arc-kanban is the
     * library's reference for this exact protocol and announces every step, so
     * this component does now too.
     */
    _announcement: { state: true },
    _dragIndex: { state: true },
    _overIndex: { state: true },
    _kbSelected: { state: true },
    _kbMoving: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }
      :host([disabled]) { pointer-events: none; opacity: 0.5; }

      .sortable {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .sortable__item {
        display: flex;
        align-items: center;
        gap: var(--space-sm);
        padding: var(--space-sm);
        background: var(--surface-raised, var(--surface-primary));
        --_bdr: var(--border-subtle);
        border: 1px solid color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
        transition: box-shadow var(--transition-fast),
                    opacity var(--transition-fast),
                    background var(--transition-fast),
                    border-color var(--transition-fast);
        cursor: default;
        user-select: none;
        position: relative;
      }

      .sortable__item:not(.sortable__item--over-after)::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--_bdr);
        clip-path: var(--_sq-ring-md, none);
        transition: background var(--transition-fast);
      }

      .sortable__item--over-before,
      .sortable__item--over-after {
        clip-path: none;
      }

      .sortable__item:focus-visible {
        outline: none;
        --_bdr: var(--interactive);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--interactive-focus-ring);
      }

      .sortable__item--dragging {
        opacity: 0.5;
        box-shadow: var(--shadow-lg);
      }

      .sortable__item--kb-selected {
        --_bdr: var(--interactive);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: 0 0 0 1px var(--interactive);
      }

      .sortable__item--kb-moving {
        --_bdr: var(--interactive);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: 0 0 0 2px var(--interactive), var(--shadow-md);
        background: var(--surface-overlay);
      }

      .sortable__item--over-before::before,
      .sortable__item--over-after::after {
        content: '';
        position: absolute;
        inset-inline-start: var(--space-sm);
        inset-inline-end: var(--space-sm);
        height: 2px;
        background: var(--interactive);
        border-radius: var(--radius-full);
      }

      .sortable__item--over-before::before { top: -2px; }
      .sortable__item--over-after::after   { bottom: -2px; }

      .sortable__handle {
        display: flex;
        flex-direction: column;
        gap: 2px;
        cursor: grab;
        padding: var(--space-xs);
        flex-shrink: 0;
        color: var(--text-ghost);
        transition: color var(--transition-fast);
      }

      .sortable__handle:hover { color: var(--text-muted); }
      .sortable__handle:active { cursor: grabbing; }

      .sortable__grip-row {
        display: flex;
        gap: 2px;
      }

      .sortable__grip-dot {
        width: 3px;
        height: 3px;
        border-radius: var(--radius-full);
        corner-shape: round;
        background: currentColor;
      }

      .sortable__content {
        flex: 1;
        min-width: 0;
      }

      /* Hidden default slot for collecting children */
      .sortable__slot-host { display: none; }

      .sortable__sr {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0 0 0 0);
        white-space: nowrap;
        border: 0;
      }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_onSlotChange' };

  constructor() {
    super();
    this._items = [];
    this._nextIndex = 0;
    this._announcement = '';
    this._dragIndex = -1;
    this._overIndex = -1;
    this._kbSelected = -1;
    this._kbMoving = false;
    /** The row order when the current keyboard move was picked up, for Escape. */
    this._kbOrigin = null;
  }

  /* ---- Slot management ---- */

  /**
   * Adopt children into per-row slots so their markup renders.
   *
   * Rendering `item.node.textContent` flattened everything inside an item (an
   * avatar, a badge, a link, a nested arc-* component) to a bare string
   * (finding #41). The per-index slots follow `arc-virtual-list`, except that
   * there the consumer writes `slot="item-N"` and here the component assigns
   * it, because the consumer authors an ordinary list and this component is
   * what reorders it.
   *
   * That makes the handler additive. Naming a child takes it out of the
   * default slot, so the very next `slotchange` reports an empty assignment;
   * rebuilding `_items` from it would empty the list one frame after filling it.
   */
  _onSlotChange(e) {
    const tracked = new Set(this._items.map((item) => item.node));
    const additions = [];

    // Adopt direct children already carrying `slot="item-N"` (from SSR
    // writeBackLightDom or pre-slotted markup), preserving their numeric order.
    const preSlotted = [];
    for (const child of this.children ?? []) {
      if (tracked.has(child)) continue;
      const m = /^item-(\d+)$/.exec(child.getAttribute?.('slot') ?? '');
      if (!m) continue;
      const idx = Number(m[1]);
      preSlotted.push({ node: child, originalIndex: idx });
      tracked.add(child);
      if (idx >= this._nextIndex) this._nextIndex = idx + 1;
    }
    preSlotted.sort((a, b) => a.originalIndex - b.originalIndex);
    additions.push(...preSlotted);

    // Adopt newly added unassigned children from the default collector slot.
    const incoming = e.target.assignedElements({ flatten: true }).filter((el) => !tracked.has(el));
    for (const el of incoming) {
      const idx = this._nextIndex++;
      el.slot = `item-${idx}`;
      additions.push({ node: el, originalIndex: idx });
      tracked.add(el);
    }

    if (additions.length > 0) {
      this._items = [...this._items, ...additions];
    }

    this._pruneRemoved();
  }

  /**
   * A row whose child has left the light DOM.
   *
   * The default slot cannot report this: the child sits in a *named* slot by
   * then, so removing it fires slotchange on that row's slot and not on the
   * collector. Each row listens, which is also the only event that arrives when
   * a child is removed while nothing else changes.
   */
  _onRowSlotChange() {
    this._pruneRemoved();
  }

  _pruneRemoved() {
    const live = this._items.filter((item) => item.node.parentElement === this);
    if (live.length !== this._items.length) this._items = live;
  }

  /** Row text, for the announcements. */
  _labelAt(index) {
    return this._items[index]?.node?.textContent?.trim() || `Item ${index + 1}`;
  }

  _announce(message) {
    this._announcement = message;
  }

  /** Each arrow step, worded as arc-kanban words it. */
  _announceStep(index) {
    this._announce(`${this._labelAt(index)}, position ${index + 1} of ${this._items.length}.`);
  }

  _announcePlaced(index) {
    this._announce(
      `${this._labelAt(index)} dropped. Position ${index + 1} of ${this._items.length}.`,
    );
  }

  /* ---- Drag and drop ---- */

  _onDragStart(e, index) {
    if (this.disabled) return;
    this._dragIndex = index;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  }

  _onDragOver(e, index) {
    if (this.disabled) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (index === this._dragIndex) {
      this._overIndex = -1;
      return;
    }
    this._overIndex = index;
  }

  _onDragLeave() {
    if (this.disabled) return;
    this._overIndex = -1;
  }

  _onDrop(e, dropIndex) {
    if (this.disabled) return;
    e.preventDefault();
    this._overIndex = -1;
    const from = this._dragIndex;
    if (from < 0 || from === dropIndex) return;
    this._moveItem(from, dropIndex);
  }

  _onDragEnd() {
    this._dragIndex = -1;
    this._overIndex = -1;
  }

  /* ---- Keyboard reorder ---- */

  _onKeydown(e, index) {
    if (this.disabled || e.target !== e.currentTarget) return;

    switch (e.key) {
      case ' ':
      case 'Space':
        e.preventDefault();
        if (this._kbMoving) {
          // Confirm placement
          this._kbMoving = false;
          this._kbOrigin = null;
          this._announcePlaced(index);
          this._kbSelected = -1;
          this._fireOrderChange();
        } else {
          // Select item for moving
          this._kbSelected = index;
          this._kbMoving = false;
          this._announce(`${this._labelAt(index)} selected. Press Enter to pick it up.`);
        }
        break;

      case 'Enter':
        if (this._kbSelected === index && !this._kbMoving) {
          e.preventDefault();
          this._kbMoving = true;
          this._kbOrigin = this._items;
          this._announce(`${this._labelAt(index)} picked up. Use the arrow keys to move it.`);
        } else if (this._kbMoving) {
          e.preventDefault();
          this._kbMoving = false;
          this._kbOrigin = null;
          this._announcePlaced(index);
          this._kbSelected = -1;
          this._fireOrderChange();
        }
        break;

      case 'Escape':
        e.preventDefault();
        // Silent about *where* it landed: Escape abandons the move
        // and the original order is restored, so there is nothing to report
        // and no arc-change. The arrows reorder `_items` as they go, so the
        // restore is real work; it used to be only this comment, and the rows
        // stayed where the arrows had put them.
        if (this._kbMoving || this._kbSelected >= 0) this._announce('Move cancelled.');
        if (this._kbMoving) this._restoreKbOrigin();
        this._kbMoving = false;
        this._kbSelected = -1;
        break;

      case 'ArrowUp':
        e.preventDefault();
        if (this._kbMoving && this._kbSelected > 0) {
          const from = this._kbSelected;
          this._moveItemInPlace(from, from - 1);
          this._kbSelected = from - 1;
          this._focusItem(this._kbSelected);
          this._announceStep(this._kbSelected);
        }
        break;

      case 'ArrowDown':
        e.preventDefault();
        if (this._kbMoving && this._kbSelected < this._items.length - 1) {
          const from = this._kbSelected;
          this._moveItemInPlace(from, from + 1);
          this._kbSelected = from + 1;
          this._focusItem(this._kbSelected);
          this._announceStep(this._kbSelected);
        }
        break;

      default:
        break;
    }
  }

  /* ---- Reordering helpers ---- */

  _moveItem(from, to) {
    const items = [...this._items];
    const [moved] = items.splice(from, 1);
    items.splice(to, 0, moved);
    this._items = items;
    this._dragIndex = -1;
    this._fireOrderChange();
  }

  _moveItemInPlace(from, to) {
    const items = [...this._items];
    const [moved] = items.splice(from, 1);
    items.splice(to, 0, moved);
    this._items = items;
  }

  /**
   * Put the rows back in the order they had at pick-up, and focus the moved
   * row where it lands. Rows added during the move keep their place after the
   * restored ones; rows removed during it stay gone.
   */
  _restoreKbOrigin() {
    const origin = this._kbOrigin;
    this._kbOrigin = null;
    if (!origin) return;
    const moved = this._items[this._kbSelected];
    const current = new Set(this._items);
    const kept = new Set(origin);
    this._items = [
      ...origin.filter((item) => current.has(item)),
      ...this._items.filter((item) => !kept.has(item)),
    ];
    const home = this._items.indexOf(moved);
    if (home >= 0) this._focusItem(home);
  }

  _fireOrderChange() {
    this.dispatchEvent(
      new CustomEvent('arc-change', {
        detail: {
          value: this._items.map((item) => item.originalIndex),
          order: this._items.map((item) => item.originalIndex),
        },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _focusItem(index) {
    this.updateComplete.then(() => {
      const items = this.shadowRoot.querySelectorAll('.sortable__item');
      items[index]?.focus();
    });
  }

  /* ---- Render ---- */

  _renderGripDots() {
    // 3 rows x 2 dots = 6-dot grip icon
    return html`
      ${[0, 1, 2].map(
        () => html`
        <div class="sortable__grip-row">
          <span class="sortable__grip-dot"></span>
          <span class="sortable__grip-dot"></span>
        </div>
      `,
      )}
    `;
  }

  /** The slotchange DSD swallows; see shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    return html`
      <div part="base" class="sortable__slot-host">
        <slot @slotchange=${this._onSlotChange}></slot>
      </div>
      <div class="sortable__sr" role="status" aria-live="polite">${this._announcement}</div>
      <div
        class="sortable"
        part="list"
        role="listbox"
        aria-roledescription="sortable list"
        aria-label="Sortable list"
      >
        ${this._items.map((item, i) => {
          const isDragging = i === this._dragIndex;
          const isOverBefore = i === this._overIndex && this._dragIndex > i;
          const isOverAfter = i === this._overIndex && this._dragIndex < i;
          const isKbSelected = i === this._kbSelected && !this._kbMoving;
          const isKbMoving = i === this._kbSelected && this._kbMoving;

          return html`
            <div
              class="sortable__item
                ${isDragging ? 'sortable__item--dragging' : ''}
                ${isOverBefore ? 'sortable__item--over-before' : ''}
                ${isOverAfter ? 'sortable__item--over-after' : ''}
                ${isKbSelected ? 'sortable__item--kb-selected' : ''}
                ${isKbMoving ? 'sortable__item--kb-moving' : ''}"
              part="item"
              role="option"
              tabindex=${this.disabled ? '-1' : '0'}
              aria-disabled=${this.disabled ? 'true' : nothing}
              aria-roledescription="sortable item"
              draggable=${this.disabled ? 'false' : 'true'}
              @dragstart=${(e) => this._onDragStart(e, i)}
              @dragover=${(e) => this._onDragOver(e, i)}
              @dragleave=${this._onDragLeave}
              @drop=${(e) => this._onDrop(e, i)}
              @dragend=${this._onDragEnd}
              @keydown=${(e) => this._onKeydown(e, i)}
            >
              <div class="sortable__handle" part="handle" aria-hidden="true">
                ${this._renderGripDots()}
              </div>
              <div class="sortable__content" part="content">
                <slot
                  name="item-${item.originalIndex}"
                  @slotchange=${this._onRowSlotChange}
                ></slot>
              </div>
            </div>
          `;
        })}
      </div>
    `;
  }
}
