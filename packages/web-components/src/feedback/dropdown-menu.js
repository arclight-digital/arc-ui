import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { MenuKeyboardController } from '../shared/menu-keyboard.js';
import { PositionController } from '../shared/position-controller.js';
import { DismissController } from '../shared/dismiss-controller.js';
import { managedPanelStyles } from '../shared/position-styles.js';
import { setTriggerAria, deepActiveElement } from '../shared/trigger-aria.js';
import { MENU_CHILD_TAGS, menuSections } from '../shared/menu-label.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, flag } from '../shared/props.js';

/**
 * Menu dropdown triggered by a button with keyboard navigation.
 *
 * @tag arc-dropdown-menu
 * @status stable
 * @child arc-menu-item
 * @child arc-menu-divider
 * @child arc-menu-label
 * @requires arc-divider
 * @requires arc-icon
 * @requires arc-menu-item
 * @requires arc-menu-divider
 * @requires arc-menu-label
 * @prop {boolean} open - Controls whether the menu panel is visible. Toggled by clicking the trigger. Set to false when the user selects an item, clicks outside, or presses Escape.
 * @fires {CustomEvent<void>} arc-close - Fired when the dropdown closes
 * @fires {CustomEvent<{ value: string, item: { label: string, shortcut: string, value: string, icon: string } }>} arc-select - Fired when a menu item is selected
 * @slot - `arc-menu-item`, `arc-menu-divider` and `arc-menu-label` elements. A label heads the items after it as one named group. Read as data: the component renders its own copy of each, and the elements you author stay hidden. Target the rendered copy, by role and text, in tests.
 * @slot trigger - The element that opens the menu. It is shrink-to-fit by default; give the host a width, or `display: block`, and the trigger fills it.
 * @csspart base - The root element.
 * @csspart divider
 * @csspart group - The items under one `arc-menu-label`.
 * @csspart label - A group heading, drawn from `arc-menu-label`.
 * @csspart item
 * @csspart shortcut
 * @csspart trigger
 * @csspart panel
 */
export class ArcDropdownMenu extends DeclaredPropsMixin(LitElement) {
  static properties = {
    open: flag(false),
    _children: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: inline-block;
        position: relative;
      }

      /* Block inside an inline-block host, so it shrinks to its content by
         default and fills the host when the host is given a width. As
         inline-block it stayed shrink-to-fit inside a full-width host, and a
         trigger meant to span a sidebar needed ::part(trigger) to get there
         (finding #114). */
      .dropdown__trigger {
        display: block;
        cursor: pointer;
      }

      /* Resting position for a panel PositionController hasn't adopted: the
         static HTML export and anything pre-upgrade. Once managed the panel is
         in the top layer at fixed viewport coordinates, and flips above the
         trigger when there's no room below. */
      .dropdown__panel {
        position: absolute;
        z-index: var(--z-dropdown);
        top: calc(100% + var(--space-xs));
        inset-inline-start: 0;
        /* max-content rather than shrink-to-fit: an abspos panel otherwise sizes
           against the width available from its positioned ancestor, so a narrow
           container squeezes it to min-width and the items truncate. See the
           longer note in navigation/menubar.js. */
        width: max-content;
        min-width: 200px;
        max-width: var(--menu-max-width, min(420px, calc(100vw - 2 * var(--space-md))));
        background: var(--surface-raised);
        border: 1px solid var(--border-default);
        border-radius: var(--radius-md);
        padding: var(--space-xs) 0;
        box-shadow: var(--shadow-overlay);
        /* display, not visibility alone. A visibility:hidden box still takes
           part in layout and still contributes scrollable overflow, so a closed
           panel anchored to the inline-start edge of a trigger at the inline-end
           edge of a full-width row hangs its min-width past the document and the
           page gains a permanent horizontal scrollbar, with nothing visibly
           off-screen to explain it. Finding #95; see test/closed-overflow.js.

           display is a discrete property, so animating out of it needs the same
           allow-discrete + @starting-style pairing the managed panels have
           carried since they moved to the top layer (shared/position-styles.js
           has the long version). Without it the panel pops instead of fading:
           an element entering the rendered tree has no before-change style to
           interpolate from. */
        display: none;
        opacity: 0;
        overflow-y: auto;
        transform: translateY(-4px);
        transition:
          opacity var(--transition-base),
          transform var(--transition-base),
          display var(--transition-base);
        transition-behavior: allow-discrete;
      }

      :host([open]) .dropdown__panel {
        display: block;
        opacity: 1;
        transform: translateY(0);
      }

      @starting-style {
        :host([open]) .dropdown__panel {
          opacity: 0;
          transform: translateY(-4px);
        }
      }

      .dropdown__item {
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

      .dropdown__item:hover,
      .dropdown__item.is-focused {
        background: var(--surface-hover);
        color: var(--text-primary);
      }

      .dropdown__item:focus-visible {
        box-shadow: inset var(--interactive-focus);
      }

      /* Disabled items looked and behaved exactly like enabled ones, so people
         clicked them, and the click selected (finding #117). Same treatment as
         arc-context-menu. */
      .dropdown__item[disabled] {
        color: var(--text-muted);
        opacity: 0.5;
        cursor: default;
      }

      .dropdown__item[disabled]:hover {
        background: none;
        color: var(--text-muted);
      }

      .dropdown__label {
        padding: var(--space-sm) var(--space-md) var(--space-xs);
        font-family: var(--font-label);
        font-size: var(--label-size);
        font-weight: var(--label-weight);
        letter-spacing: var(--label-spacing);
        text-transform: uppercase;
        color: var(--text-muted);
      }

      .dropdown__item-label {
        flex: 1;
      }

      .dropdown__item-shortcut {
        font-family: var(--font-mono);
        font-size: var(--_text-sm);
        color: var(--text-muted);
        opacity: 0.6;
      }

      arc-divider {
        margin: var(--space-xs) 0;
      }

      .dropdown__slot-host { display: none; }
    `,
    // The menu slides down rather than scaling; closedTransform keeps that
    // entrance instead of normalizing it to the default scale.
    managedPanelStyles('dropdown__panel', { closedTransform: 'translateY(-4px)' }),
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_onSlotChange', trigger: '_syncTriggerAria' };

  constructor() {
    super();
    this._children = [];
    this._openedFrom = null;
    this._lastFocusedIndex = -1;
    this._attachRaf = 0;
    this._pendingFocus = null;
    this._dismiss = new DismissController(this, {
      // _close(false): the pointer chose a new target, so don't yank focus back.
      onDismiss: () => this._close(false),
    });
    this._menuKb = new MenuKeyboardController(this, {
      getItemCount: () => this._menuItems.length,
      getItemLabel: (i) => this._menuItems[i]?.displayLabel ?? '',
      // The child's position, as the click path and arc-context-menu report
      // it. This path used to pass the keyboard index, so the same item carried
      // two different `index` values depending on how it was chosen.
      onSelect: (i) =>
        this._selectItem(this._menuItems[i], this._children.indexOf(this._menuItems[i])),
      onClose: () => this._close(),
    });
    this._position = new PositionController(this, {
      anchor: () => this.shadowRoot?.querySelector('.dropdown__trigger'),
      floating: () => this.shadowRoot?.querySelector('.dropdown__panel'),
      // Left-aligned with the trigger, matching the resting CSS (left: 0).
      align: () => 'start',
      offset: 4,
      constrainSize: true,
    });
  }

  connectedCallback() {
    super.connectedCallback();
    if (this.open && this._pendingAttach && !this._attachRaf) {
      this._attachRaf = requestAnimationFrame(() => {
        this._attachRaf = 0;
        this._pendingAttach = false;
        if (this.open && this.isConnected) this._menuKb.attach();
      });
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this._attachRaf) {
      cancelAnimationFrame(this._attachRaf);
      this._attachRaf = 0;
    }
  }

  _onSlotChange(e) {
    this._children = e.target
      .assignedElements({ flatten: true })
      .filter((el) => MENU_CHILD_TAGS.has(el.tagName));
  }

  /** What the keyboard reaches: enabled items only, as in arc-context-menu. */
  get _menuItems() {
    return this._children.filter((el) => el.tagName === 'ARC-MENU-ITEM' && !el.disabled);
  }

  updated(changed) {
    if (changed.has('open')) {
      this.open ? this._position.show() : this._position.hide();
    }
    // Items arriving from the slot change the panel's height, and with it
    // whether the panel still fits below the trigger.
    if (changed.has('_children') && this.open) this._position.show();
    if (changed.has('open')) {
      this._syncTriggerAria();
      if (this._attachRaf) {
        cancelAnimationFrame(this._attachRaf);
        this._attachRaf = 0;
      }
      if (this.open) {
        this._openedFrom = deepActiveElement();
        this._menuKb.reset();
        if (this._pendingFocus && this._menuItems.length > 0) {
          this._menuKb.focusedIndex =
            this._pendingFocus === 'last' ? this._menuItems.length - 1 : 0;
        }
        this._pendingFocus = null;
        this._dismiss.activate();
        // The keyboard controller still waits a frame: it attaches a keydown
        // listener, and the Enter or Space that opened the menu would otherwise
        // arrive at the freshly opened menu as an item activation.
        this._pendingAttach = true;
        this._attachRaf = requestAnimationFrame(() => {
          this._attachRaf = 0;
          this._pendingAttach = false;
          if (this.open && this.isConnected) this._menuKb.attach();
        });
      } else {
        this._pendingAttach = false;
        this._pendingFocus = null;
        this._dismiss.deactivate();
        this._menuKb.detach();
      }
    }

    // Roving focus: move real focus to the highlighted item as the
    // keyboard controller's index changes.
    const idx = this.open ? this._menuKb.focusedIndex : -1;
    if (idx >= 0 && idx !== this._lastFocusedIndex) {
      const target = this.shadowRoot.querySelector(`#dropdown-item-${idx}`);
      target?.focus();
      target?.scrollIntoView?.({ block: 'nearest' });
    }
    this._lastFocusedIndex = idx;
  }

  _syncTriggerAria() {
    setTriggerAria(this.shadowRoot.querySelector('slot[name="trigger"]'), {
      'aria-haspopup': 'menu',
      'aria-expanded': this.open ? 'true' : 'false',
    });
  }

  _toggle() {
    if (this.open) {
      this._close();
      return;
    }
    this.open = true;
  }

  _onTriggerKeydown(e) {
    if (this.open) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      this._pendingFocus = e.key === 'ArrowUp' ? 'last' : 'first';
      this.open = true;
    }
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
    if (restoreFocus && this._openedFrom && this._openedFrom.isConnected) {
      this._openedFrom.focus();
    }
    this._openedFrom = null;
  }

  _selectItem(item, index) {
    if (!item || item.disabled) return;
    this.dispatchEvent(
      new CustomEvent('arc-select', {
        detail: {
          value: item.selectionValue,
          item: {
            label: item.displayLabel,
            shortcut: item.shortcut,
            value: item.selectionValue,
            icon: item.icon || '',
          },
          index,
        },
        bubbles: true,
        composed: true,
      }),
    );
    this._close();
  }

  _renderChild(child, globalIndex) {
    if (child.tagName === 'ARC-MENU-DIVIDER') {
      return html`<arc-divider variant="line" part="divider"></arc-divider>`;
    }

    const icon = child.icon
      ? html`<arc-icon name=${child.icon} size="sm" aria-hidden="true"></arc-icon>`
      : nothing;

    if (child.disabled) {
      return html`
        <button class="dropdown__item" type="button" role="menuitem" disabled aria-disabled="true" tabindex="-1" part="item">
          ${icon}
          <span class="dropdown__item-label">${child.displayLabel || ''}</span>
          ${child.shortcut ? html`<span class="dropdown__item-shortcut" part="shortcut">${child.shortcut}</span>` : ''}
        </button>
      `;
    }

    const selectableIndex = this._menuItems.indexOf(child);

    return html`
      <button
        id="dropdown-item-${selectableIndex}"
        class="dropdown__item ${selectableIndex === this._menuKb.focusedIndex ? 'is-focused' : ''}"
        type="button"
        role="menuitem"
        tabindex=${selectableIndex === this._menuKb.focusedIndex ? '0' : '-1'}
        @click=${() => this._selectItem(child, globalIndex)}
        @mouseenter=${() => {
          this._menuKb.focusedIndex = selectableIndex;
          this.requestUpdate();
        }}
        part="item"
      >
        ${icon}
        <span class="dropdown__item-label">${child.displayLabel || ''}</span>
        ${child.shortcut ? html`<span class="dropdown__item-shortcut" part="shortcut">${child.shortcut}</span>` : ''}
      </button>
    `;
  }

  /** The slotchange DSD swallows; see shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    return html`
      <div part="base" class="dropdown__slot-host">
        <slot @slotchange=${this._onSlotChange}></slot>
      </div>
      <div
        class="dropdown__trigger"
        @click=${this._toggle}
        @keydown=${this._onTriggerKeydown}
        part="trigger"
      >
        <slot name="trigger" @slotchange=${this._syncTriggerAria}></slot>
      </div>
      <div
        class="dropdown__panel"
        role="menu"
        aria-hidden=${this.open ? 'false' : 'true'}
        part="panel"
      >
        ${menuSections(this._children).map(({ label, entries }) => {
          const items = entries.map(({ child, index }) => this._renderChild(child, index));
          if (!label) return items;
          // The heading is visual; the group carries the same text as its
          // accessible name, so it is announced on entering the group without
          // putting a non-item element inside the menu's list of items.
          return html`
            <div role="group" aria-label=${label.displayLabel} part="group">
              <div class="dropdown__label" aria-hidden="true" part="label">${label.displayLabel}</div>
              ${items}
            </div>
          `;
        })}
      </div>
    `;
  }
}
