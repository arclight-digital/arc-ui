import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { styleMap } from 'lit/directives/style-map.js';
import { DeclaredPropsMixin, int } from '../shared/props.js';
import { sanitizeCssSize } from '../shared/sanitize-markup.js';

/** Split a CSS shorthand on whitespace outside parentheses (for 1- or 2-value `gap`). */
function splitCssTerms(str) {
  const terms = [];
  let depth = 0;
  let start = -1;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '(') {
      if (start === -1) start = i;
      depth++;
    } else if (ch === ')') {
      depth = Math.max(0, depth - 1);
    } else if (/\s/.test(ch) && depth === 0) {
      if (start !== -1) {
        terms.push(str.slice(start, i));
        start = -1;
      }
    } else if (start === -1) {
      start = i;
    }
  }
  if (start !== -1) terms.push(str.slice(start));
  return terms;
}

/**
 * Responsive grid for dashboard metric cards.
 *
 * @tag arc-dashboard-grid
 * @status stable
 * @prop {number} columns - Number of columns when using explicit column mode. When this attribute is set on the element, the grid switches from auto-fill to a fixed repeat(N, 1fr) layout.
 * @prop {string} gap - Gap between grid cells. Accepts any CSS length value or spacing token. Maps to the --gap CSS custom property.
 * @prop {string} minColumnWidth - Minimum column width in auto-fill mode. Controls the minmax() threshold at which columns wrap to the next row. Maps to the --min-col CSS custom property.
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart grid
 */
export class ArcDashboardGrid extends DeclaredPropsMixin(LitElement) {
  static properties = {
    columns: int({ default: 0, min: 0, clamp: 'toRange' }),
    gap: { type: String },
    minColumnWidth: { type: String, attribute: 'min-column-width' },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
        box-sizing: border-box;
      }

      .dashboard-grid {
        display: grid;
        grid-template-columns: repeat(
          auto-fill,
          minmax(min(var(--_min-col, var(--min-col, 280px)), 100%), 1fr)
        );
        gap: var(--_gap, var(--gap, var(--space-lg)));
        padding: var(--space-lg);
      }
    `,
  ];

  constructor() {
    super();
    this.gap = 'var(--space-lg)';
    this.minColumnWidth = '280px';
  }

  /** Parse 1- or 2-value `gap` into validated row/column CSS sizes. */
  get _parsedGap() {
    const raw = typeof this.gap === 'string' ? this.gap.trim() : '';
    const terms = raw ? splitCssTerms(raw) : [];
    if (terms.length === 1) {
      const single = sanitizeCssSize(terms[0]);
      if (single) {
        const col = single === '0' ? '0px' : single;
        return { gap: col, colGap: col };
      }
    } else if (terms.length === 2) {
      const row = sanitizeCssSize(terms[0]);
      const col = sanitizeCssSize(terms[1]);
      if (row && col) {
        const normCol = col === '0' ? '0px' : col;
        return { gap: `${row} ${normCol}`, colGap: normCol };
      }
    }
    return { gap: 'var(--space-lg)', colGap: 'var(--space-lg)' };
  }

  /**
   * The column minimum. With explicit columns, the max() of the absolute
   * minimum and the column-derived one (minus a 1px epsilon so subpixel
   * rounding never drops from N to N-1 columns): on wide viewports the column
   * fraction is larger, capping at N columns; on narrow ones the absolute
   * minimum wins and items wrap.
   */
  get _minCol() {
    const safeMin = sanitizeCssSize(this.minColumnWidth, '280px');
    const min = safeMin === '0' ? '0px' : safeMin;
    return this.columns > 0
      ? `max(${min}, (100% - ${this.columns - 1} * ${this._parsedGap.colGap} - 1px) / ${this.columns})`
      : min;
  }

  render() {
    const vars = {};
    if (this.columns > 0 || (this.minColumnWidth && this.minColumnWidth !== '280px')) {
      vars['--_min-col'] = this._minCol;
    }
    if (this.gap && this.gap !== 'var(--space-lg)') {
      vars['--_gap'] = this._parsedGap.gap;
    }
    return html`
      <div class="dashboard-grid" part="base grid" style=${styleMap(vars)}>
        <slot></slot>
      </div>
    `;
  }
}
