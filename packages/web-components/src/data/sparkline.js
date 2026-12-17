import { LitElement, html, css, svg, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, flag, oneOf, num } from '../shared/props.js';
import { sanitizeCssValue } from '../shared/sanitize-markup.js';

/**
 * An "r, g, b" triplet, the form `color` documented before it took any CSS
 * color. Still accepted, so it is wrapped in rgb() to become a color.
 */
const TRIPLET = /^\s*\d+(\.\d+)?\s*,\s*\d+(\.\d+)?\s*,\s*\d+(\.\d+)?\s*$/;
const COLOR_SYNTAX_RE =
  /^(?:#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})|(?:var|rgba?|hsla?|hwb|oklab|oklch|lab|lch|color|color-mix|light-dark)\(.+\))$/i;
const NON_COLOR_WORDS = new Set(['true', 'false', 'null', 'undefined', 'none', 'auto', 'normal']);

function cssColor(value) {
  const safe = sanitizeCssValue(value);
  if (!safe) return '';
  if (TRIPLET.test(safe)) return `rgb(${safe})`;
  if (COLOR_SYNTAX_RE.test(safe)) return safe;
  const lower = safe.toLowerCase();
  if (NON_COLOR_WORDS.has(lower) || !/^[a-z]+$/i.test(safe)) return '';
  if (typeof CSS !== 'undefined' && typeof CSS.supports === 'function') {
    return CSS.supports('color', safe) ? safe : '';
  }
  return safe;
}

/**
 * Tiny inline SVG chart for embedding lightweight line or bar visualizations inside tables, stat
 * cards, and dashboards. Renders from a simple comma-separated data string with no external
 * charting dependencies.
 *
 * @tag arc-sparkline
 * @status stable
 * @prop {string} data - Comma-separated numeric values that define the chart data points (e.g. "10,25,18,30,22,35,28"). Parsed into a number array at render time. Non-numeric entries are silently dropped.
 * @prop {'line' | 'bar'} type - Chart type. Line renders a polyline with optional area fill; bar renders evenly spaced rectangles.
 * @prop {string} color - Color for the line, the area under it and the bars. Takes any CSS color (`#16a34a`, `green`, `var(--color-success)`) or an `"r, g, b"` triplet. The area fill is the color at 10% opacity and bars at 30% (60% on hover). Defaults to `var(--accent-primary)` when not set.
 * @prop {number} width - SVG viewport width in pixels.
 * @prop {number} height - SVG viewport height in pixels.
 * @prop {boolean} fill - When true and type is "line", fills the area beneath the curve with `color` at 10% opacity.
 * @prop {string} label - Optional accessible name. When provided, exposes the SVG as `role="img"` with `aria-label`; otherwise decorative (`aria-hidden="true"`).
 * @slot none
 * @csspart base - The root element.
 * @csspart area
 * @csspart line
 * @csspart bar
 * @csspart svg
 */
export class ArcSparkline extends DeclaredPropsMixin(LitElement) {
  static properties = {
    data: { type: String },
    type: oneOf(['line', 'bar']),
    color: { type: String },
    width: num({ default: 120, min: 1, clamp: 'toRange' }),
    height: num({ default: 32, min: 1, clamp: 'toRange' }),
    fill: flag(false, { reflect: false }),
    label: { type: String },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: inline-block;
        vertical-align: middle;
      }

      svg {
        overflow: visible;
        display: block;
      }

      .sparkline-line {
        stroke: var(--_sparkline-color, var(--accent-primary));
        stroke-width: 1.5;
        stroke-linecap: round;
        stroke-linejoin: round;
        fill: none;
      }

      /* color-mix() rather than rgba(var(...), a): the latter is valid only
         for an "r, g, b" triplet, and \`color\` takes any CSS color. */
      .sparkline-area {
        fill: color-mix(in srgb, var(--_sparkline-color, var(--accent-primary)) 10%, transparent);
        stroke: none;
      }

      .sparkline-bar {
        fill: color-mix(in srgb, var(--_sparkline-color, var(--accent-primary)) 30%, transparent);
        rx: 1;
        transition: fill var(--transition-fast);
      }

      .sparkline-bar:hover {
        fill: color-mix(in srgb, var(--_sparkline-color, var(--accent-primary)) 60%, transparent);
      }

      .sparkline-baseline {
        stroke: var(--border-subtle);
        stroke-width: 1;
      }

      /* Draw-in animation for line type */
      .sparkline-line-animated {
        animation: sparkline-draw 800ms var(--ease-out) forwards;
      }

      @keyframes sparkline-draw {
        from { stroke-dashoffset: var(--_dash-length); }
        to   { stroke-dashoffset: 0; }
      }

      .sparkline-area-animated {
        animation: sparkline-fade-in 800ms var(--ease-out) forwards;
        opacity: 0;
      }

      @keyframes sparkline-fade-in {
        from { opacity: 0; }
        to   { opacity: 1; }
      }
    `,
  ];

  constructor() {
    super();
    this.data = '';
    this.color = '';
    this.label = '';
  }

  /** Parse comma-separated data string into finite number array */
  _parseData() {
    if (!this.data) return [];
    return this.data
      .split(',')
      .map((s) => parseFloat(s.trim()))
      .filter((n) => Number.isFinite(n));
  }

  /** Build polyline points string and optional area path */
  _buildLine(values) {
    if (values.length === 0) return { points: '', areaPath: '', coords: [] };

    const w = this.width;
    const h = this.height;
    const padding = Math.min(2, h / 4);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min;

    const coords = values.map((v, i) => {
      const x = values.length === 1 ? w / 2 : (i / (values.length - 1)) * w;
      const y = range === 0 ? h / 2 : padding + ((max - v) / range) * (h - padding * 2);
      return [x, y];
    });

    const points = coords.map(([x, y]) => `${x},${y}`).join(' ');

    let areaPath = '';
    if (this.fill && coords.length > 1) {
      const pathParts = coords.map(([x, y], i) => (i === 0 ? `M${x},${y}` : `L${x},${y}`));
      const lastX = coords[coords.length - 1][0];
      const firstX = coords[0][0];
      pathParts.push(`L${lastX},${h}`);
      pathParts.push(`L${firstX},${h}`);
      pathParts.push('Z');
      areaPath = pathParts.join(' ');
    }

    return { points, areaPath, coords };
  }

  /** Calculate total polyline length for dash animation */
  _calcLineLength(coords) {
    if (!coords || coords.length < 2) return 0;
    let len = 0;
    for (let i = 1; i < coords.length; i++) {
      const dx = coords[i][0] - coords[i - 1][0];
      const dy = coords[i][1] - coords[i - 1][1];
      len += Math.sqrt(dx * dx + dy * dy);
    }
    return len;
  }

  _renderLine(values) {
    const { points, areaPath, coords } = this._buildLine(values);
    if (!points) return svg``;

    if (coords.length === 1) {
      return svg`
        <circle
          class="sparkline-dot"
          part="line"
          cx=${coords[0][0]}
          cy=${coords[0][1]}
          r="2"
          fill="var(--_sparkline-color, var(--accent-primary))"
        />
      `;
    }

    const dashLen = this._calcLineLength(coords);

    return svg`
      ${
        this.fill && areaPath
          ? svg`
        <path
          class="sparkline-area sparkline-area-animated"
          part="area"
          d=${areaPath}
        />
      `
          : ''
      }
      <polyline
        class="sparkline-line sparkline-line-animated"
        part="line"
        points=${points}
        style="stroke-dasharray: ${dashLen}; stroke-dashoffset: ${dashLen}; --_dash-length: ${dashLen};"
      />
    `;
  }

  _renderBars(values) {
    if (values.length === 0) return svg``;

    const h = this.height;
    const padding = Math.min(2, h / 4);
    const gap = 2;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min;
    const usable = Math.max(1, h - padding * 2);
    const barWidth = Math.max(1, (this.width - gap * (values.length - 1)) / values.length);

    return values.map((v, i) => {
      const ratio = range === 0 ? (v > 0 ? 0.5 : 0) : (v - min) / range;
      const barHeight = Math.max(1, ratio * usable);
      const x = i * (barWidth + gap);
      const y = h - barHeight - padding;

      return svg`
        <rect
          class="sparkline-bar"
          part="bar"
          x=${x}
          y=${y}
          width=${barWidth}
          height=${barHeight}
          rx="1"
        />
      `;
    });
  }

  render() {
    const values = this._parseData();
    const color = cssColor(this.color);
    const colorStyle = color ? `--_sparkline-color: ${color};` : nothing;

    return html`
      <svg
        part="base svg"
        width=${this.width}
        height=${this.height}
        viewBox="0 0 ${this.width} ${this.height}"
        style=${colorStyle}
        role=${this.label ? 'img' : nothing}
        aria-label=${this.label || nothing}
        aria-hidden=${this.label ? nothing : 'true'}
      >
        ${this.type === 'bar' ? this._renderBars(values) : this._renderLine(values)}
        <line
          class="sparkline-baseline"
          x1="0"
          y1=${this.height}
          x2=${this.width}
          y2=${this.height}
        />
      </svg>
    `;
  }
}
