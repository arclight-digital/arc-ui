import { LitElement, html, css } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { DeclaredPropsMixin, num, list, int } from '../shared/props.js';
import { VirtualController } from '../shared/virtual-controller.js';
import { observeResize } from '../shared/subscriptions.js';
import { tokenStyles } from '../shared-styles.js';

/** Safe spacer height cap below Firefox (~17.89M px) and Chromium (~33.55M px) CSS limits. */
const MAX_SCROLL_HEIGHT = 10_000_000;

/**
 * Windowed list that renders only the visible slice of a large array.
 * Fixed row height with configurable overscan.
 *
 * Two ways to supply rows, because "render a row" means something different
 * inside a framework than it does outside one:
 *
 *   - `renderItem`: a callback returning the row's content. The component
 *     mounts only the visible rows, so a million-row array puts a screenful of
 *     nodes in the DOM. This is the direct path: plain JS, HTML, Lit.
 *   - windowed slots: the component renders an `item-N` slot for each index in
 *     the visible range only, and announces that range as it scrolls. (Spelled
 *     without the tag on purpose: prism scans this whole file for slot markup,
 *     and a literal one in a comment invents a slot named `item-N`.)
 *     Whoever owns
 *     the light DOM supplies only those rows. This is how the framework
 *     wrappers do it, so a React consumer writes JSX and a Svelte consumer
 *     writes markup, rather than a callback returning nodes their framework
 *     didn't create.
 *
 * Both paths share one geometry engine, so scrolling behaves identically.
 * `renderItem` wins if both are present.
 *
 * @tag arc-virtual-list
 * @status stable
 * @prop {unknown[]} items - The full data array. Only the visible slice is rendered at any given time.
 * @prop {Function} renderItem - `(item, index) => unknown` returning one row's content. Anything Lit can render: a template, a DOM node, a string. When set, rows come from here and the slots are not used.
 * @prop {Function} keyFn - Optional `(item, index) => unknown` key function for row identity across scrolls and list mutations. Defaults to the item's index.
 * @prop {number} itemHeight - Height in pixels of each row. Must match what actually renders, and must be at least 1: it is a divisor, so a zero would put NaN through every window calculation.
 * @prop {number} overscan - Rows rendered above and below the visible window to cover fast scrolling. Never negative.
 * @fires {CustomEvent<{value: {start: number, end: number}, start: number, end: number}>} arc-range-change - Fired when the visible range changes. `end` is exclusive.
 * @slot none
 * @slot item-${index}
 * @csspart base - The root element.
 * @csspart spacer
 * @csspart item
 */
export class ArcVirtualList extends DeclaredPropsMixin(LitElement) {
  static properties = {
    items: list(),
    // Attribute is off: a function can't survive a round trip through one, and
    // leaving it on invites `render-item="handleRow"` that silently sets a string.
    renderItem: { attribute: false },
    keyFn: { attribute: false },
    itemHeight: num({ default: 40, min: 1, clamp: 'toRange', attribute: 'item-height' }),
    overscan: int({ default: 5, min: 0, clamp: 'toRange' }),
    _startIndex: { state: true },
    _visibleCount: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
        overflow: auto;
        position: relative;
      }

      .virtual-list__spacer {
        position: relative;
        width: 100%;
      }

      .virtual-list__row {
        position: absolute;
        inset-inline-start: 0;
        width: 100%;
      }

      ::slotted(*) {
        position: absolute;
        inset-inline-start: 0;
        width: 100%;
      }
    `,
  ];

  constructor() {
    super();
    this.renderItem = null;
    this.keyFn = null;
    this.itemHeight = 40;
    this.overscan = 5;
    this._startIndex = 0;
    this._visibleCount = 0;
    this._onScroll = this._onScroll.bind(this);

    this._window = new VirtualController(this, {
      // This component *is* the scroller, which is exactly why the controller
      // takes a getter: the two tables scroll an inner wrapper that does not
      // exist until their first render.
      getViewport: () => this,
      getTotal: () => this.items?.length || 0,
      getRowHeight: () => this.itemHeight,
      getOverscan: () => this.overscan,
      getScrollTop: () => this._virtualScrollTop(),
      onChange: ({ start, end }) => {
        this._startIndex = start;
        this._visibleCount = end - start;
        this.dispatchEvent(
          new CustomEvent('arc-range-change', {
            detail: { value: { start, end }, start, end },
            bubbles: true,
            composed: true,
          }),
        );
      },
    });

    observeResize(
      this,
      () => this,
      () => this._recalc(),
    );
  }

  connectedCallback() {
    super.connectedCallback();
    // The host is the scrollable region, so it must be keyboard-focusable
    if (!this.hasAttribute('tabindex')) this.setAttribute('tabindex', '0');
    this.addEventListener('scroll', this._onScroll, { passive: true });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener('scroll', this._onScroll);
  }

  firstUpdated() {
    this._recalc();
  }

  updated(changed) {
    if (changed.has('items') || changed.has('itemHeight') || changed.has('overscan')) {
      this._recalc();
    }
  }

  _onScroll() {
    const totalHeight = (this.items?.length || 0) * this.itemHeight;
    if (totalHeight > MAX_SCROLL_HEIGHT) {
      // When scaled, row pixel tops shift relative to scrollTop even within the same slice.
      this.requestUpdate();
    }
    this._window.schedule();
  }

  _virtualScrollTop() {
    const total = this.items?.length || 0;
    const totalHeight = total * this.itemHeight;
    if (totalHeight <= MAX_SCROLL_HEIGHT) return this.scrollTop;
    const clientHeight = this.clientHeight || 0;
    const maxVirtualScroll = Math.max(0, totalHeight - clientHeight);
    const maxDomScroll = Math.max(0, MAX_SCROLL_HEIGHT - clientHeight);
    if (maxDomScroll <= 0) return 0;
    return (this.scrollTop / maxDomScroll) * maxVirtualScroll;
  }

  /**
   * The window is `VirtualController`'s since 4.2. The same five lines lived
   * here, in arc-data-table and in arc-data-grid, having drifted three ways.
   * `_startIndex` and `_visibleCount` stay as reactive state mirroring it: they
   * are what `render()` reads and what a re-render has to be keyed on.
   */
  _recalc() {
    const total = this.items?.length || 0;
    const spacerHeight = Math.min(total * this.itemHeight, MAX_SCROLL_HEIGHT);
    if (this.clientHeight > 0 || total === 0) {
      const maxScroll = Math.max(0, spacerHeight - this.clientHeight);
      if (this.scrollTop > maxScroll) this.scrollTop = maxScroll;
    }
    this._window.measure();
    this._startIndex = this._window.start;
    this._visibleCount = this._window.count;
  }

  /**
   * Scroll a row into view.
   *
   * @param {number} index Zero-based, clamped to the list rather than ignored,
   *   so an index past the end scrolls to the last row.
   *
   * @returns {void}
   */
  scrollToIndex(index) {
    const total = this.items?.length || 0;
    if (!total) return;
    const clamped = Math.min(Math.max(0, index), total - 1);
    const totalHeight = total * this.itemHeight;
    if (totalHeight > MAX_SCROLL_HEIGHT) {
      const clientHeight = this.clientHeight || 0;
      const maxVirtualScroll = Math.max(0, totalHeight - clientHeight);
      const maxDomScroll = Math.max(0, MAX_SCROLL_HEIGHT - clientHeight);
      const targetVirtual = Math.min(maxVirtualScroll, clamped * this.itemHeight);
      this.scrollTop = maxVirtualScroll > 0 ? (targetVirtual / maxVirtualScroll) * maxDomScroll : 0;
    } else {
      this.scrollTop = clamped * this.itemHeight;
    }
    this._recalc();
  }

  render() {
    const total = this.items?.length || 0;
    const totalHeight = total * this.itemHeight;
    const spacerHeight = Math.min(totalHeight, MAX_SCROLL_HEIGHT);
    const isScaled = totalHeight > MAX_SCROLL_HEIGHT;
    const domScroll = isScaled ? this.scrollTop : 0;
    const virtualScroll = isScaled ? this._virtualScrollTop() : 0;
    const visibleItems =
      this.items?.slice(this._startIndex, this._startIndex + this._visibleCount) || [];

    return html`
      <div
        class="virtual-list__spacer"
        role="list"
        style="height:${spacerHeight}px"
        part="base spacer"
      >
        ${repeat(
          visibleItems,
          (item, i) => (this.keyFn ? this.keyFn(item, this._startIndex + i) : this._startIndex + i),
          (item, i) => {
            const index = this._startIndex + i;
            const top = isScaled
              ? domScroll + (index * this.itemHeight - virtualScroll)
              : index * this.itemHeight;
            return html`
              <div
                class="virtual-list__row"
                role="listitem"
                aria-setsize=${total}
                aria-posinset=${index + 1}
                style="top:${top}px;height:${this.itemHeight}px;"
                part="item"
              >
                ${
                  this.renderItem
                    ? this.renderItem(item, index)
                    : html`<slot name="item-${index}"></slot>`
                }
              </div>
            `;
          },
        )}
      </div>
    `;
  }

  /**
   * The range of currently rendered indices. `end` is exclusive.
   *
   * @returns {{ start: number, end: number }}
   */
  get visibleRange() {
    return {
      start: this._startIndex,
      end: this._startIndex + this._visibleCount,
    };
  }
}
