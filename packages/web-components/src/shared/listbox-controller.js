/**
 * ListboxController: shared keyboard and active-option behavior for the
 * listbox-bearing inputs (select, combobox, multi-select, tag-input).
 *
 * All four grew the same `switch (e.key)` independently, and all four had the
 * same three defects:
 *
 *   1. ArrowUp did not open a closed listbox (only ArrowDown did) and it
 *      clamped at index 0 instead of wrapping, so there was no way to reach the
 *      last option with one key.
 *   2. Nothing scrolled the active option into view, so keyboard navigation
 *      stopped being visible at whatever item the panel's max-height cut off
 *      (around the sixth).
 *   3. Both ARIA patterns were half-implemented at once: `aria-activedescendant`
 *      on the input *and* `role="option"` on focusable `<button>` elements. They
 *      are mutually exclusive: activedescendant means DOM focus never leaves
 *      the input, so a focusable option puts a second, real tab stop inside a
 *      widget that claims focus is elsewhere.
 *
 * This settles (3) on virtual focus: DOM focus stays on the input or trigger,
 * the controller tracks which option is active, and options render as
 * non-focusable elements carrying `role="option"` and an id. A component's only
 * ARIA obligations are to put `aria-activedescendant` on the focused control and
 * ids matching `optionId` on the options.
 *
 * ## Usage
 *
 *     this._listbox = new ListboxController(this, {
 *       getItemCount: () => this._filteredItems.length,
 *       isOpen: () => this._open,
 *       onOpen: () => { this._open = true; },
 *       onClose: () => { this._open = false; },
 *       onSelect: (i) => this._selectItem(this._filteredItems[i]),
 *       optionId: (i) => `${this._id}-opt-${i}`,
 *       scrollContainer: () => this.shadowRoot?.querySelector('.listbox'),
 *     });
 *
 *     // in the control's keydown handler, before any component-specific keys:
 *     if (this._listbox.handleKeydown(e)) return;
 *
 * `activeIndex` is the render-time source of truth: components read it rather
 * than keeping their own copy, and the controller requests a host update
 * whenever it changes.
 */

/** How long a typeahead buffer survives between keystrokes. */
const TYPEAHEAD_TIMEOUT = 500;

export class ListboxController {
  /**
   * @param {import('lit').ReactiveElement} host
   * @param {object} opts
   * @param {() => number} opts.getItemCount - How many options are rendered.
   * @param {() => boolean} opts.isOpen - Whether the listbox is currently open.
   * @param {() => void} [opts.onOpen] - Called when a key should open the listbox.
   * @param {() => void} [opts.onClose] - Called when Escape should close it.
   * @param {(index: number) => void} [opts.onSelect] - Called to activate an option.
   * @param {(index: number) => string} [opts.optionId] - Option element id, used
   *   for aria-activedescendant and to find the element to scroll into view.
   * @param {() => Element | null | undefined} [opts.scrollContainer] - The
   *   scrolling listbox element.
   * @param {(index: number) => string} [opts.getItemLabel] - Option text, needed
   *   only when typeahead is enabled.
   * @param {(index: number) => boolean} [opts.isItemDisabled] - Whether an
   *   option refuses selection. Disabled options stay rendered and stay
   *   counted: they are skipped by the arrow keys, Home, End and typeahead,
   *   and Enter will not activate one. Omit it and nothing is disabled, which
   *   is the behaviour every consumer had before finding #6.
   * @param {boolean} [opts.typeahead=false] - Jump to an option by typing its
   *   first letters. Off by default: in a combobox or tag-input the same
   *   keystrokes belong to the text field, and stealing them would break typing.
   * @param {boolean} [opts.wrap=true] - Wrap from last to first and back. No
   *   consumer sets it false today; it is kept because a non-wrapping listbox
   *   is a legitimate pattern and the branch is exercised by this module's own
   *   suite rather than by inference from a component.
   */
  constructor(host, opts) {
    this.host = host;
    this.opts = opts;
    this._activeIndex = -1;
    this._typeahead = '';
    this._typeaheadTimer = null;
    this._pendingScroll = false;
    host.addController(this);
  }

  /** The active (virtually focused) option index, or -1 for none. */
  get activeIndex() {
    return this._activeIndex;
  }

  /** Whether the option at `index` refuses selection. */
  isDisabled(index) {
    return this.opts.isItemDisabled?.(index) === true;
  }

  /**
   * The nearest selectable index at or *including* `from`, walking by `step`,
   * or -1 when there is no selectable option that way.
   *
   * Bounded by the option count rather than written as a `while`, so a listbox
   * whose options are all disabled terminates instead of spinning, the same
   * shape as `arc-tabs._seek`. Honours `wrap`: a non-wrapping listbox runs off
   * the end rather than round it, and -1 there means "stay where you are".
   */
  _seek(from, step, count) {
    if (count === 0) return -1;
    const wrap = this.opts.wrap !== false;
    for (let n = 0; n < count; n += 1) {
      let i = from + step * n;
      if (wrap) i = ((i % count) + count) % count;
      else if (i < 0 || i > count - 1) return -1;
      if (!this.isDisabled(i)) return i;
    }
    return -1;
  }

  /** Move to the nearest selectable option from `from`, or stay put. */
  _moveActive(from, step, count) {
    const next = this._seek(from, step, count);
    if (next >= 0) this.setActive(next);
  }

  /**
   * The value for `aria-activedescendant` on the focused control, or an empty
   * string when nothing is active. Empty rather than absent because a stale id
   * pointing at a removed option is worse than none: assistive technology
   * announces nothing at all.
   */
  get activeDescendantId() {
    if (this._activeIndex < 0 || !this.opts.optionId) return '';
    // Range-checked here rather than trusting clampToCount, because the render
    // that shrinks the option set runs before the host's updated() gets a chance
    // to clamp. Without this guard that one render emits an id for an option it
    // just stopped drawing.
    if (this._activeIndex >= this.opts.getItemCount()) return '';
    return this.opts.optionId(this._activeIndex);
  }

  /** Move virtual focus, and queue a scroll so the option stays visible. */
  setActive(index) {
    const count = this.opts.getItemCount();
    const next = count === 0 ? -1 : Math.max(-1, Math.min(index, count - 1));
    if (next === this._activeIndex) return;
    this._activeIndex = next;
    this._pendingScroll = next >= 0;
    this.host.requestUpdate();
  }

  /** Clear virtual focus: on close, or when the option set changes wholesale. */
  reset() {
    this._clearTypeahead();
    // Hosts call this from updated() whenever `open` changes, and on the first
    // render it always has. An unconditional request there scheduled a second
    // render of every listbox host, and Lit's change-in-update warning with it.
    if (this._activeIndex === -1) return;
    this._activeIndex = -1;
    this.host.requestUpdate();
  }

  /**
   * Keep the active index inside the current option set.
   *
   * Call after the options change: filtering a combobox down to fewer items
   * than the active index would otherwise leave `aria-activedescendant` pointing
   * at an option that no longer exists.
   */
  clampToCount() {
    const count = this.opts.getItemCount();
    if (count === 0) {
      if (this._activeIndex !== -1) this.reset();
      return;
    }
    if (this._activeIndex > count - 1) {
      const next = this._seek(count - 1, -1, count);
      if (next >= 0) this.setActive(next);
      else this.reset();
    } else if (this._activeIndex >= 0 && this.isDisabled(this._activeIndex)) {
      const next = this._seek(this._activeIndex, 1, count);
      if (next >= 0) this.setActive(next);
      else this.reset();
    }
  }

  /**
   * Handle a listbox navigation key.
   *
   * @param {KeyboardEvent} e
   * @returns {boolean} true when the key was consumed, so a component can put
   *   `if (this._listbox.handleKeydown(e)) return;` ahead of its own keys.
   */
  handleKeydown(e) {
    if (e.isComposing) return false;
    const open = this.opts.isOpen();
    const count = this.opts.getItemCount();

    switch (e.key) {
      case 'ArrowDown':
        if (e.ctrlKey || e.metaKey) return false;
        e.preventDefault();
        // Opening with a direction key lands on the near end of the list, which
        // is what the pattern calls for and what makes one keypress enough to
        // reach either extreme.
        if (!open) return this._open('start', 1);
        this._moveActive(this._step(1, count), 1, count);
        return true;

      case 'ArrowUp':
        if (e.ctrlKey || e.metaKey) return false;
        e.preventDefault();
        if (!open) return this._open('end', -1);
        this._moveActive(this._step(-1, count), -1, count);
        return true;

      case 'Home':
        if (!open || count === 0 || e.ctrlKey || e.metaKey || e.altKey) return false;
        e.preventDefault();
        this._moveActive(0, 1, count);
        return true;

      case 'End':
        if (!open || count === 0 || e.ctrlKey || e.metaKey || e.altKey) return false;
        e.preventDefault();
        this._moveActive(count - 1, -1, count);
        return true;

      case 'Enter':
        if (!open || this._activeIndex < 0 || e.ctrlKey || e.metaKey || e.altKey) return false;
        e.preventDefault();
        // The key is consumed either way: a disabled active option must not
        // fall through to a form submit just because it refused to select.
        if (!this.isDisabled(this._activeIndex)) this.opts.onSelect?.(this._activeIndex);
        return true;

      case 'Escape':
        if (!open) return false;
        e.preventDefault();
        this.reset();
        this.opts.onClose?.();
        return true;

      default:
        return this._handleTypeahead(e);
    }
  }

  /**
   * Ask the host to open, and pre-select an end of the list.
   *
   * `step` is the direction to search from that end, so an opening keypress
   * whose near end is disabled lands on the first selectable option instead of
   * on nothing.
   */
  _open(end, step) {
    this.opts.onOpen?.();
    // After onOpen the option set may only exist post-render, so settle the
    // active index once the host has rendered rather than against a stale count.
    this.host.updateComplete?.then(() => {
      if (!this.opts.isOpen()) return;
      const count = this.opts.getItemCount();
      if (count === 0) return;
      const start = end === 'end' ? count - 1 : 0;
      this._moveActive(start, step, count);
    });
    return true;
  }

  /**
   * One step with wrapping, treating "nothing active" as before the start.
   *
   * A non-wrapping listbox returns the out-of-range index *unclamped*: `_seek`
   * is the one that decides what off-the-end means, and it already refuses an
   * out-of-range index when `wrap` is false. Clamping here as well would be
   * dead code: every clamped index lands back on the option it started from,
   * so it would only repeat `_seek`'s guard.
   */
  _step(delta, count) {
    if (count === 0) return -1;
    if (this._activeIndex < 0) return delta > 0 ? 0 : count - 1;
    const next = this._activeIndex + delta;
    if (this.opts.wrap === false) return next;
    return (next + count) % count;
  }

  /**
   * Jump to the first option starting with the typed characters.
   *
   * Only for listboxes with no text field of their own; see the `typeahead`
   * option. Repeated presses of the same letter cycle through the options that
   * start with it, which is how a native select behaves.
   */
  _handleTypeahead(e) {
    if (!this.opts.typeahead || !this.opts.getItemLabel) return false;
    // Printable single characters only: this must not swallow Tab, modifiers or
    // shortcut combinations.
    if (e.key.length !== 1 || e.altKey || e.ctrlKey || e.metaKey) return false;
    if (e.key === ' ' && this._typeahead === '') return false;

    const count = this.opts.getItemCount();
    if (count === 0) return false;
    if (!this.opts.isOpen()) this.opts.onOpen?.();

    clearTimeout(this._typeaheadTimer);
    this._typeaheadTimer = setTimeout(() => {
      this._typeahead = '';
    }, TYPEAHEAD_TIMEOUT);

    const ch = e.key.toLowerCase();
    const repeat = this._typeahead === ch;
    this._typeahead = repeat ? ch : this._typeahead + ch;
    const needle = this._typeahead;

    // Start the search after the active option so a repeated letter advances
    // instead of matching the same option forever.
    const from = repeat || this._typeahead.length === 1 ? this._activeIndex + 1 : 0;
    for (let n = 0; n < count; n++) {
      const i = (from + n + count) % count;
      if (this.isDisabled(i)) continue;
      if ((this.opts.getItemLabel(i) || '').toLowerCase().startsWith(needle)) {
        e.preventDefault();
        this.setActive(i);
        return true;
      }
    }
    return false;
  }

  _clearTypeahead() {
    clearTimeout(this._typeaheadTimer);
    this._typeahead = '';
  }

  /**
   * Scroll the active option into view after the render that marked it active.
   *
   * `block: 'nearest'` so an option already on screen doesn't yank the list, and
   * scoped to the listbox: scrollIntoView on an element inside a top-layer panel
   * would otherwise be free to scroll the page behind it.
   */
  hostUpdated() {
    if (!this._pendingScroll) return;
    this._pendingScroll = false;
    const container = this.opts.scrollContainer?.();
    const id = this.activeDescendantId;
    if (!container || !id) return;
    const option = container.querySelector(`#${CSS.escape(id)}`);
    if (!option) return;

    // Manual arithmetic rather than scrollIntoView: the option is inside a panel
    // that may be in the top layer, and the native call is specified to scroll
    // every scrollable ancestor; it would drag the page behind the panel.
    //
    // offsetTop/offsetHeight rather than rects, because these panels animate in
    // from scale(0.96): a rect read on the opening frame is 4% short, and a
    // delta computed from two such rects under-scrolls by enough to leave the
    // option clipped. The layout box is transform-independent.
    if (option.offsetParent === container) {
      const top = option.offsetTop;
      const bottom = top + option.offsetHeight;
      if (top < container.scrollTop) container.scrollTop = top;
      else if (bottom > container.scrollTop + container.clientHeight) {
        container.scrollTop = bottom - container.clientHeight;
      }
      return;
    }

    // Fallback for a panel that isn't the option's offset parent (no positioning
    // of its own). Rects are the only option here, transform warts and all.
    const c = container.getBoundingClientRect();
    const o = option.getBoundingClientRect();
    if (o.top < c.top) container.scrollTop -= c.top - o.top;
    else if (o.bottom > c.bottom) container.scrollTop += o.bottom - c.bottom;
  }

  hostDisconnected() {
    this._clearTypeahead();
  }
}
