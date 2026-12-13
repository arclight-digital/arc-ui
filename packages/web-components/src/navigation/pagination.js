import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, flag, int } from '../shared/props.js';

/**
 * Page navigation control with previous/next arrows, numbered page buttons, and smart ellipsis
 * truncation.
 *
 * @tag arc-pagination
 * @status stable
 * @prop {number} total - Total number of pages. At least 1: a pager with no pages is still a pager showing page 1 of 1.
 * @prop {number} current - The currently active page number (1-based). Reflected as an attribute. Clamped to 1..`total`, so a page number past either end lands on the nearest real page rather than stranding the control.
 * @prop {number} siblings - Number of page buttons to show on each side of the current page before ellipsis truncation kicks in. Never negative.
 * @prop {boolean} compact - Shows only previous/next buttons with a 'current / total' label. Hides individual page numbers.
 * @prop {string} label - Accessible name for the pagination navigation landmark.
 * @fires {CustomEvent<{ value: number }>} arc-change - Fired when the current page changes
 * @slot none
 * @csspart base - The root element.
 * @csspart prev
 * @csspart next
 * @csspart pagination
 * @csspart label
 * @csspart ellipsis
 * @csspart page
 */
export class ArcPagination extends DeclaredPropsMixin(LitElement) {
  static properties = {
    // All three bounds were in `_getPageRange()`: three `Math.max`/`Math.min`
    // calls on the render's local copies. They are declarations now, so the
    // property agrees with what is drawn (finding #76). `total` needs its own
    // floor before `current` can name it as a bound: without it, `total="0"`
    // would clamp `current` to 0, below its own documented 1-based range.
    total: int({ default: 1, min: 1, clamp: 'toRange' }),
    /**
     * `max` names the `total` *property*, so narrowing the page count under a
     * legal `current` re-clamps it. The bound has to live here rather than in
     * `_getPageRange()`: clamping the render left the property out of range,
     * no page carried `aria-current`, and `_goToPage`'s `page > this.total`
     * guard then refused to walk back in: the control displayed one page and
     * held another, with no way out (finding #76).
     */
    current: int({ default: 1, min: 1, max: 'total', clamp: 'toRange', reflect: true }),
    siblings: int({ default: 1, min: 0, clamp: 'toRange' }),
    compact: flag(false),
    label: { type: String },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: inline-flex; }

      .pagination {
        display: inline-flex;
        align-items: center;
        gap: var(--space-xs);
        font-family: var(--font-body);
      }

      .pagination__btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: var(--touch-min);
        min-height: var(--touch-min);
        padding: 0 var(--space-sm);
        border: 1px solid var(--border-default);
        border-radius: var(--radius-sm);
        background: transparent;
        color: var(--text-secondary);
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        cursor: pointer;
        transition: background var(--transition-fast), border-color var(--transition-fast), color var(--transition-fast), box-shadow var(--transition-fast), transform var(--duration-fast) var(--ease-out);
        user-select: none;
      }

      .pagination__btn:hover:not(:disabled):not(.is-active) {
        border-color: var(--border-bright);
        color: var(--text-primary);
        background: var(--surface-hover);
        box-shadow: var(--interactive-hover);
      }

      .pagination__btn:active:not(:disabled) {
        transform: scale(0.93);
      }

      .pagination__btn:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
      }

      .pagination__btn:disabled {
        opacity: 0.3;
        cursor: not-allowed;
      }

      .pagination__btn.is-active {
        background: var(--interactive);
        border-color: var(--interactive);
        color: var(--on-accent);
        box-shadow: 0 0 12px rgba(var(--interactive-rgb), 0.4);
      }

      /* Compact: show current/total between prev/next */
      .pagination__compact-label {
        font-family: var(--font-mono);
        font-size: var(--_text-sm);
        color: var(--text-muted);
        padding: 0 var(--space-sm);
        white-space: nowrap;
      }

      .pagination__ellipsis {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: var(--touch-min);
        min-height: var(--touch-min);
        color: var(--text-muted);
        font-size: var(--_text-sm);
        user-select: none;
      }

      :host(:dir(rtl)) .pagination__arrow {
        transform: scaleX(-1);
      }
    `,
  ];

  constructor() {
    super();
    this.label = 'Pagination';
  }

  _getPageRange() {
    const { total, current, siblings } = this;

    // Always show first, last, current, and siblings around current
    const pages = new Set();
    pages.add(1);
    pages.add(total);

    const start = Math.max(2, current - siblings);
    const end = Math.min(total - 1, current + siblings);
    for (let i = start; i <= end; i++) {
      pages.add(i);
    }

    const sorted = [...pages].sort((a, b) => a - b);

    // Insert ellipsis markers (never substitute an ellipsis for a single page)
    const result = [];
    let prev = 0;
    for (const page of sorted) {
      if (page - prev === 2) {
        result.push(prev + 1);
      } else if (page - prev > 2) {
        result.push('...');
      }
      result.push(page);
      prev = page;
    }

    return result;
  }

  _goToPage(page) {
    if (page < 1 || page > this.total || page === this.current) return;
    this.current = page;
    this.dispatchEvent(
      new CustomEvent('arc-change', {
        detail: { value: this.current },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _prev() {
    const wasPrevFocused =
      this.shadowRoot?.activeElement?.getAttribute?.('part')?.includes('prev') ?? false;
    this._goToPage(this.current - 1);
    if (wasPrevFocused && this.current <= 1) {
      this.updateComplete.then(() => {
        const target =
          this.shadowRoot?.querySelector('[aria-current="page"]') ||
          this.shadowRoot?.querySelector('[part~="next"]:not(:disabled)');
        target?.focus();
      });
    }
  }

  _next() {
    const wasNextFocused =
      this.shadowRoot?.activeElement?.getAttribute?.('part')?.includes('next') ?? false;
    this._goToPage(this.current + 1);
    if (wasNextFocused && this.current >= this.total) {
      this.updateComplete.then(() => {
        const target =
          this.shadowRoot?.querySelector('[aria-current="page"]') ||
          this.shadowRoot?.querySelector('[part~="prev"]:not(:disabled)');
        target?.focus();
      });
    }
  }

  render() {
    const pages = this._getPageRange();
    const prevBtn = html`
      <button type="button" class="pagination__btn" @click=${this._prev} ?disabled=${this.current <= 1} aria-label="Previous page" part="prev">
        <svg class="pagination__arrow" width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M10.78 3.22a.75.75 0 010 1.06L7.06 8l3.72 3.72a.75.75 0 11-1.06 1.06l-4.25-4.25a.75.75 0 010-1.06l4.25-4.25a.75.75 0 011.06 0z"/>
        </svg>
      </button>`;
    const nextBtn = html`
      <button type="button" class="pagination__btn" @click=${this._next} ?disabled=${this.current >= this.total} aria-label="Next page" part="next">
        <svg class="pagination__arrow" width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M5.22 12.78a.75.75 0 010-1.06L8.94 8 5.22 4.28a.75.75 0 011.06-1.06l4.25 4.25a.75.75 0 010 1.06l-4.25 4.25a.75.75 0 01-1.06 0z"/>
        </svg>
      </button>`;

    if (this.compact) {
      return html`
        <nav class="pagination" aria-label=${this.label} part="base pagination">
          ${prevBtn}
          <span class="pagination__compact-label" part="label">${this.current} / ${this.total}</span>
          ${nextBtn}
        </nav>
      `;
    }

    return html`
      <nav class="pagination" aria-label=${this.label} part="base pagination">
        ${prevBtn}
        ${pages.map((page) =>
          page === '...'
            ? html`<span class="pagination__ellipsis" part="ellipsis" aria-hidden="true">&hellip;</span>`
            : html`
              <button
                type="button"
                class="pagination__btn ${page === this.current ? 'is-active' : ''}"
                @click=${() => this._goToPage(page)}
                aria-label="Page ${page}"
                aria-current=${page === this.current ? 'page' : nothing}
                part="page"
              >${page}</button>
            `,
        )}
        ${nextBtn}
      </nav>
    `;
  }
}
