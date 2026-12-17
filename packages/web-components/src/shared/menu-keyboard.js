import { isEditingTarget } from './editing-target.js';

/** LIFO stack of currently attached MenuKeyboardControllers so nested menus dismiss innermost-first. */
const ACTIVE_MENUS = [];

/**
 * Shared keyboard navigation controller for menu-like components.
 * Handles ArrowUp/Down, Enter, Escape, Home, End.
 */
export class MenuKeyboardController {
  /**
   * @param {LitElement} host
   * @param {object} opts
   * @param {() => number} opts.getItemCount - Returns number of selectable items
   * @param {(index: number) => void} opts.onSelect - Called when Enter is pressed on focused item
   * @param {() => void} opts.onClose - Called when Escape is pressed
   * @param {((index: number) => string) | null} [opts.getItemLabel] - Optional label getter for typeahead
   */
  constructor(host, { getItemCount, onSelect, onClose, getItemLabel = null }) {
    this.host = host;
    this._getItemCount = getItemCount;
    this._onSelect = onSelect;
    this._onClose = onClose;
    this._getItemLabel = getItemLabel;
    this.focusedIndex = -1;
    this._attached = false;
    this._reattach = false;
    this._typeahead = '';
    this._typeaheadTimer = null;
    this._onKeyDown = this._onKeyDown.bind(this);
    host.addController(this);
  }

  attach() {
    if (!this._attached) {
      this._attached = true;
      document.addEventListener('keydown', this._onKeyDown);
    }
    const existing = ACTIVE_MENUS.indexOf(this);
    if (existing !== -1) ACTIVE_MENUS.splice(existing, 1);
    ACTIVE_MENUS.push(this);
  }

  detach() {
    this._reattach = false;
    this._attached = false;
    document.removeEventListener('keydown', this._onKeyDown);
    const existing = ACTIVE_MENUS.indexOf(this);
    if (existing !== -1) ACTIVE_MENUS.splice(existing, 1);
    this.focusedIndex = -1;
    this._clearTypeahead();
  }

  /**
   * Re-attach after a reparent: finding #72's shape a third time, alongside
   * #73. All three consumers call attach()/detach() from `updated()` keyed on
   * an open-state *change* (dropdown-menu:184, command-palette:478,
   * toolbar:227); moving an element changes nothing, so `hostDisconnected` was
   * a one-way door and an open menu came back rendering normally while
   * answering no key at all.
   *
   * The focused index is carried across on purpose. `detach()` clears it
   * because closing a menu should forget where you were, but a reparent is
   * not a close, and losing your place mid-navigation is the visible half of
   * this bug.
   */
  hostConnected() {
    if (!this._reattach) return;
    this._reattach = false;
    const index = this.focusedIndex;
    this.attach();
    this.focusedIndex = index;
  }

  hostDisconnected() {
    const wasAttached = this._attached;
    const index = this.focusedIndex;
    this.detach();
    this._reattach = wasAttached;
    this.focusedIndex = index;
  }

  reset() {
    this.focusedIndex = -1;
    this._clearTypeahead();
  }

  _clearTypeahead() {
    this._typeahead = '';
    if (this._typeaheadTimer) {
      clearTimeout(this._typeaheadTimer);
      this._typeaheadTimer = null;
    }
  }

  /** True when `node` lives inside this controller's host (piercing slots & shadow roots). */
  _inHost(node) {
    for (let n = node; n; n = n.assignedSlot ?? n.parentNode ?? n.host) {
      if (n === this.host) return true;
    }
    return false;
  }

  /** True when `node` is an ancestor containing this controller's host (piercing slots & shadow roots). */
  _isAncestorOfHost(node) {
    for (
      let n = this.host?.assignedSlot ?? this.host?.parentNode ?? this.host?.host;
      n;
      n = n.assignedSlot ?? n.parentNode ?? n.host
    ) {
      if (n === node) return true;
    }
    return false;
  }

  /** True when the key event originates in a text-entry element (search input, etc.). */
  _isEditableTarget(e) {
    return isEditingTarget(e);
  }

  _onKeyDown(e) {
    if (e.defaultPrevented || e.isComposing) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;

    // Only the topmost attached menu handles global document keys.
    if (ACTIVE_MENUS.length > 1 && ACTIVE_MENUS[ACTIVE_MENUS.length - 1] !== this) return;

    // If an open modal <dialog> outside this menu is receiving the event, do not
    // steal Escape/navigation keys from the foreground modal. An ancestor <dialog>
    // that *contains* this menu (e.g. a dropdown rendered inside an arc-dialog)
    // must NOT suppress the menu's own keys.
    for (const node of e.composedPath?.() ?? []) {
      if (node === this.host) break;
      if (
        node?.localName === 'dialog' &&
        node.open &&
        !this._inHost(node) &&
        !this._isAncestorOfHost(node)
      ) {
        return;
      }
    }

    // Escape must close even when there are no items (e.g. a search query
    // with zero matches); check it before the count guard.
    if (e.key === 'Escape') {
      e.preventDefault();
      this._onClose();
      return;
    }

    const count = this._getItemCount();
    if (count === 0) return;

    const editable = this._isEditableTarget(e);

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        this.focusedIndex = this.focusedIndex < count - 1 ? this.focusedIndex + 1 : 0;
        this.host.requestUpdate();
        break;
      case 'ArrowUp':
        e.preventDefault();
        this.focusedIndex = this.focusedIndex > 0 ? this.focusedIndex - 1 : count - 1;
        this.host.requestUpdate();
        break;
      case 'Home':
        if (editable) break; // let the caret move within the input
        e.preventDefault();
        this.focusedIndex = 0;
        this.host.requestUpdate();
        break;
      case 'End':
        if (editable) break;
        e.preventDefault();
        this.focusedIndex = count - 1;
        this.host.requestUpdate();
        break;
      case ' ':
        if (editable) break; // space types a space in search inputs
      // falls through
      case 'Enter':
        if (this.focusedIndex >= 0 && this.focusedIndex < count) {
          e.preventDefault();
          this._onSelect(this.focusedIndex);
        }
        break;
      default:
        if (!editable && this._getItemLabel && e.key.length === 1 && e.key !== ' ') {
          if (this._typeaheadTimer) clearTimeout(this._typeaheadTimer);
          this._typeahead += e.key.toLowerCase();
          this._typeaheadTimer = setTimeout(() => {
            this._typeahead = '';
            this._typeaheadTimer = null;
          }, 500);
          const start = this.focusedIndex >= 0 ? (this.focusedIndex + 1) % count : 0;
          const findMatch = (prefix, from) => {
            for (let offset = 0; offset < count; offset++) {
              const idx = (from + offset) % count;
              const label = String(this._getItemLabel(idx) ?? '')
                .trim()
                .toLowerCase();
              if (label.startsWith(prefix)) return idx;
            }
            return -1;
          };
          let match = findMatch(
            this._typeahead,
            this._typeahead.length === 1 ? start : Math.max(0, this.focusedIndex),
          );
          if (match === -1 && this._typeahead.length > 1) {
            this._typeahead = e.key.toLowerCase();
            match = findMatch(this._typeahead, start);
          }
          if (match !== -1) {
            e.preventDefault();
            this.focusedIndex = match;
            this.host.requestUpdate();
          }
        }
        break;
    }
  }
}
