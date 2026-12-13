import { LitElement, html, css, svg, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, flag, oneOf, num, list } from '../shared/props.js';
import { observeResize } from '../shared/subscriptions.js';

const MAX_SERIES = 6; // --chart-1..6; extras fold into "Other"
const CHAR_W = 6.2; // rough glyph width at --text-xs, for label-fit estimates
const R = (v) => Math.round(v * 100) / 100;
/**
 * A finite number, or NaN: the chart's own coercion for *data* values, which
 * is a different job from the `num()` declaration helper it now imports.
 * Renamed from `num` when this component adopted the vocabulary, because the
 * two would otherwise shadow each other.
 */
const finiteOrNaN = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
};

/**
 * An SVG chart component for dashboards with line, area, bar, and donut types. Data-driven from a
 * series array, with automatic nice-tick scales, a legend, hover crosshair and tooltips, and a
 * visually-hidden data table for assistive technology.
 *
 * @tag arc-chart
 * @status beta
 * @prop {'line' | 'area' | 'bar' | 'donut'} type - The chart form. Line and area share the x axis across all series; bar renders grouped columns (or stacked with the `stacked` attribute); donut renders one segment per series (or per category when a single series is given).
 * @prop {Array<{label:string,data:number[]}>} series - The data that drives the chart. Each entry is one series; all series share the x axis defined by `labels`. Set as a property, or as a JSON attribute for a chart that is static. Colors are assigned in fixed order from --chart-1 to --chart-6; series beyond six are summed into an "Other" series noted in the legend.
 * @prop {string[]} labels - Category labels for the x axis (or donut segment names when a single series is given). Labels that would collide are automatically thinned; every Nth label renders based on available width.
 * @prop {boolean} stacked - Bar type only. Stacks series segments on a shared baseline with 2px surface gaps between segments; only the outermost segment gets the rounded value end. Assumes non-negative data.
 * @prop {boolean} hideLegend - Suppresses the legend. By default the legend renders for two or more series and is omitted for a single series.
 * @prop {boolean} hideAxis - Removes the axis layer (gridlines, y tick labels, and x category labels) for compact trend panels where exact values are read from the tooltip.
 * @prop {number} height - Chart height in pixels. Width is fluid and tracked with a ResizeObserver.
 * @prop {'number' | 'percent' | 'currency'} valueFormat - How values are formatted in tooltips, the axis, and the accessible data table, via Intl.NumberFormat. Percent expects fractional data (0.24 → 24%). Axis numbers are abbreviated (1.2k, 3.4M).
 * @prop {string} currency - ISO 4217 currency code used when value-format="currency".
 * @fires {CustomEvent<{ seriesIndex: number, index: number, value: number }>} arc-mark-click - Fired when a mark (bar, stacked segment, line point column, or donut segment) is clicked. detail: { seriesIndex, index, value }. Indices refer to displayed series after any "Other" folding; a folded donut segment reports seriesIndex -1.
 * @slot none
 * @csspart base - The root element.
 * @csspart axis
 * @csspart tooltip
 * @csspart chart
 * @csspart legend
 */
export class ArcChart extends DeclaredPropsMixin(LitElement) {
  static properties = {
    type: oneOf(['line', 'area', 'bar', 'donut']),
    series: list(),
    labels: list(),
    stacked: flag(false),
    hideLegend: flag(false, { attribute: 'hide-legend' }),
    hideAxis: flag(false, { attribute: 'hide-axis' }),
    height: num({ default: 260, min: 1, clamp: 'toRange' }),
    valueFormat: oneOf(['number', 'percent', 'currency'], {
      attribute: 'value-format',
      reflect: false,
    }),
    currency: { type: String },
    _width: { state: true },
    _hover: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
        width: 100%;
      }

      :host(:focus-visible) {
        outline: none;
        box-shadow: var(--interactive-focus-ring);
      }

      .chart {
        position: relative;
        width: 100%;
        border-radius: var(--radius-sm);
      }

      .chart:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus-ring);
      }

      svg {
        display: block;
        width: 100%;
      }

      .marks {
        animation: chart-enter 500ms var(--ease-out-expo);
      }

      @keyframes chart-enter {
        from { opacity: 0; }
      }

      .gridline {
        stroke: var(--border-subtle);
        stroke-width: 1;
      }

      .axis-text {
        fill: var(--text-muted);
        font-family: var(--font-body);
        font-size: var(--_text-xs);
      }

      .line {
        fill: none;
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
      }

      .area {
        opacity: 0.12;
        stroke: none;
      }

      .crosshair {
        stroke: var(--border-default);
        stroke-width: 1;
      }

      /* 2px surface ring separates overlapping hover dots */
      .dot {
        stroke: var(--surface-raised);
        stroke-width: 2;
      }

      /* 2px surface-colored stroke creates the gaps between donut segments */
      .seg {
        stroke: var(--surface-raised);
        stroke-width: 2;
        cursor: pointer;
      }

      .hit {
        fill: transparent;
        cursor: pointer;
      }

      .hit-active {
        fill: rgba(var(--text-primary-rgb), 0.04);
      }

      .tooltip {
        position: absolute;
        pointer-events: none;
        z-index: var(--z-tooltip);
        min-width: 120px;
        padding: var(--space-sm) 12px;
        background: var(--surface-overlay);
        border: 1px solid var(--border-default);
        border-radius: var(--radius-md);
        box-shadow: var(--shadow-md);
        font-family: var(--font-body);
        font-size: var(--_text-xs);
        white-space: nowrap;
      }

      .tooltip-title {
        color: var(--text-muted);
        margin-bottom: var(--space-xs);
      }

      .tooltip-row {
        display: flex;
        align-items: center;
        gap: var(--space-sm);
      }

      .tooltip-row + .tooltip-row {
        margin-top: 2px;
      }

      .tooltip-label {
        color: var(--text-muted);
      }

      .tooltip-value {
        color: var(--text-primary);
        font-family: var(--font-mono);
        margin-inline-start: auto;
        padding-inline-start: var(--space-md);
      }

      .chip {
        width: 8px;
        height: 8px;
        border-radius: var(--radius-xs);
        flex: none;
      }

      .legend {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: var(--space-xs) var(--space-md);
        margin-top: var(--space-sm);
      }

      .legend-item {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        color: var(--text-secondary);
        font-family: var(--font-body);
        font-size: var(--_text-xs);
      }

      .empty {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 100%;
        color: var(--text-muted);
        font-family: var(--font-body);
        font-size: var(--_text-xs);
      }

      .sr-only {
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

      @media (prefers-reduced-motion: reduce) {
        .marks {
          animation: none;
        }

        :host *,
        :host *::before,
        :host *::after {
          animation-duration: 0.01ms !important;
          animation-iteration-count: 1 !important;
          transition-duration: 0.01ms !important;
        }
      }
    `,
  ];

  constructor() {
    super();
    this.currency = 'USD';
    this._width = 0;
    this._hover = null;
    observeResize(
      this,
      () => this,
      (entries) => {
        const w = entries[0]?.contentRect?.width;
        if (w && Math.abs(w - this._width) > 0.5) this._width = w;
      },
    );
  }

  /* ── Formatting ───────────────────────────────────────────── */

  _nf(key, opts) {
    this._nfCache ??= new Map();
    if (!this._nfCache.has(key)) {
      try {
        this._nfCache.set(key, new Intl.NumberFormat(undefined, opts));
      } catch {
        this._nfCache.set(key, new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }));
      }
    }
    return this._nfCache.get(key);
  }

  /** Full-precision value for tooltips and the data table */
  _fmtValue(v) {
    if (!Number.isFinite(v)) return '—';
    if (this.valueFormat === 'percent') {
      return this._nf('pct', { style: 'percent', maximumFractionDigits: 1 }).format(v);
    }
    if (this.valueFormat === 'currency') {
      return this._nf(`cur:${this.currency}`, {
        style: 'currency',
        currency: this.currency,
      }).format(v);
    }
    return this._nf('num', { maximumFractionDigits: 2 }).format(v);
  }

  /** Abbreviated value for axis ticks (1.2k, 3.4M) */
  _fmtAxis(v) {
    if (!Number.isFinite(v)) return '';
    if (this.valueFormat === 'percent') {
      return this._nf('pct-ax', { style: 'percent', maximumFractionDigits: 1 }).format(v);
    }
    if (this.valueFormat === 'currency') {
      return this._nf(`cur-ax:${this.currency}`, {
        style: 'currency',
        currency: this.currency,
        notation: 'compact',
        maximumFractionDigits: 1,
      }).format(v);
    }
    const a = Math.abs(v);
    const [d, suffix] =
      a >= 1e9 ? [v / 1e9, 'B'] : a >= 1e6 ? [v / 1e6, 'M'] : a >= 1e3 ? [v / 1e3, 'k'] : [v, ''];
    return `${Math.round(d * 10) / 10}${suffix}`;
  }

  _labelAt(i) {
    const l = Array.isArray(this.labels) ? this.labels[i] : undefined;
    return l != null ? String(l) : `${i + 1}`;
  }

  /* ── Data shaping ─────────────────────────────────────────── */

  /** Fixed color order --chart-1..6; series beyond 6 fold into a summed "Other" */
  _foldSeries() {
    const src = Array.isArray(this.series)
      ? this.series.filter((s) => s && Array.isArray(s.data))
      : [];
    if (src.length <= MAX_SERIES) return src;
    const keep = src.slice(0, MAX_SERIES - 1);
    const rest = src.slice(MAX_SERIES - 1);
    const len = Math.max(0, ...rest.map((s) => s.data.length));
    const other = {
      label: `Other (${rest.length} series)`,
      data: Array.from({ length: len }, (_, i) =>
        rest.reduce((a, s) => a + (finiteOrNaN(s.data[i]) || 0), 0),
      ),
    };
    return [...keep, other];
  }

  _donutSegments() {
    const src = Array.isArray(this.series)
      ? this.series.filter((s) => s && Array.isArray(s.data))
      : [];
    let segs;
    if (src.length === 1) {
      segs = src[0].data.map((v, i) => ({
        label: this._labelAt(i),
        value: Math.max(0, finiteOrNaN(v) || 0),
        seriesIndex: 0,
        index: i,
      }));
    } else {
      segs = src.map((s, i) => ({
        label: s.label ?? `Series ${i + 1}`,
        value: (s.data || []).reduce((a, b) => a + Math.max(0, finiteOrNaN(b) || 0), 0),
        seriesIndex: i,
        index: i,
      }));
    }
    if (segs.length > MAX_SERIES) {
      const rest = segs.slice(MAX_SERIES - 1);
      segs = segs.slice(0, MAX_SERIES - 1);
      // seriesIndex -1 marks the folded aggregate
      segs.push({
        label: `Other (${rest.length})`,
        value: rest.reduce((a, s) => a + s.value, 0),
        seriesIndex: -1,
        index: MAX_SERIES - 1,
      });
    }
    return segs;
  }

  /* ── Scales ───────────────────────────────────────────────── */

  _niceNum(range, round) {
    if (!(range > 0)) return 1;
    const exp = Math.floor(Math.log10(range));
    const f = range / 10 ** exp;
    const nf = round
      ? f < 1.5
        ? 1
        : f < 3
          ? 2
          : f < 7
            ? 5
            : 10
      : f <= 1
        ? 1
        : f <= 2
          ? 2
          : f <= 5
            ? 5
            : 10;
    return nf * 10 ** exp;
  }

  /** Nice 1/2/5 ticks spanning [min, max] */
  _ticks(min, max) {
    if (!Number.isFinite(min) || !Number.isFinite(max) || !(max > min)) {
      return [0, 1];
    }
    const step = this._niceNum(this._niceNum(max - min, false) / 4, true);
    if (!(step > 0) || !Number.isFinite(step)) return [min, max];
    const lo = Math.floor(min / step) * step;
    const hi = Math.ceil(max / step) * step;
    const decimals = step < 1 ? Math.min(10, Math.max(0, -Math.floor(Math.log10(step)) + 1)) : 0;
    const out = [];
    for (let k = 0; k < 20; k++) {
      const t = lo + k * step;
      if (t > hi + step / 2) break;
      out.push(Number(t.toFixed(decimals)));
    }
    return out.length >= 2 ? out : [lo, hi > lo ? hi : lo + 1];
  }

  _barLayout(sCount, band) {
    if (sCount === 1) {
      const bw = Math.max(1, Math.min(band * 0.6, 48));
      return { bw, gw: bw };
    }
    const bw = Math.max(1, Math.min((band * 0.75 - 2 * (sCount - 1)) / sCount, 32));
    return { bw, gw: bw * sCount + 2 * (sCount - 1) };
  }

  /** Bar with 4px corners rounded only at the value end, anchored at the baseline */
  _barPath(x, w, yv, yb) {
    const r = Math.min(4, w / 2, Math.abs(yb - yv));
    const x1 = R(x);
    const x2 = R(x + w);
    if (yv <= yb) {
      return `M${x1},${R(yb)} L${x1},${R(yv + r)} Q${x1},${R(yv)} ${R(x + r)},${R(yv)} L${R(x + w - r)},${R(yv)} Q${x2},${R(yv)} ${x2},${R(yv + r)} L${x2},${R(yb)} Z`;
    }
    return `M${x1},${R(yb)} L${x1},${R(yv - r)} Q${x1},${R(yv)} ${R(x + r)},${R(yv)} L${R(x + w - r)},${R(yv)} Q${x2},${R(yv)} ${x2},${R(yv - r)} L${x2},${R(yb)} Z`;
  }

  _arcPath(cx, cy, rO, rI, a0, a1) {
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const p = (r, a) => `${R(cx + r * Math.cos(a))},${R(cy + r * Math.sin(a))}`;
    return `M${p(rO, a0)} A${R(rO)},${R(rO)} 0 ${large} 1 ${p(rO, a1)} L${p(rI, a1)} A${R(rI)},${R(rI)} 0 ${large} 0 ${p(rI, a0)} Z`;
  }

  /* ── Pointer / events ─────────────────────────────────────── */

  _emit(seriesIndex, index, value) {
    this.dispatchEvent(
      new CustomEvent('arc-mark-click', {
        detail: { seriesIndex, index, value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _chartPoint(e) {
    const box = this.renderRoot?.querySelector('.chart');
    const r = box ? box.getBoundingClientRect() : { left: 0, top: 0 };
    return { px: e.clientX - r.left, py: e.clientY - r.top };
  }

  _onEnterX(e, index) {
    this._hover = { kind: 'x', index, ...this._chartPoint(e) };
  }

  _onEnterSeg(e, seg, slot, frac) {
    this._hover = { kind: 'seg', seg, slot, frac, ...this._chartPoint(e) };
  }

  _onMove(e) {
    if (!this._hover) return;
    const r = e.currentTarget.getBoundingClientRect();
    this._hover = { ...this._hover, px: e.clientX - r.left, py: e.clientY - r.top };
  }

  _onLeave() {
    this._hover = null;
  }

  /** Resolve which series a click on the full-height hover column targets */
  _onColumnClick(e, i, list, geo) {
    const pt = e && e.clientX != null ? this._chartPoint(e) : null;
    const py = pt ? pt.py : (this._hover?.py ?? 0);
    const px = pt ? pt.px : (this._hover?.px ?? 0);
    let k = 0;
    if (this.type === 'bar' && this.stacked) {
      let c = 0;
      let lastVisible = 0;
      for (let si = 0; si < list.length; si++) {
        const v = Math.max(0, finiteOrNaN(list[si].data[i]) || 0);
        if (!v) continue;
        lastVisible = si;
        if (py >= geo.y(c + v) && py <= geo.y(c)) {
          k = si;
          c = null;
          break;
        }
        c += v;
      }
      if (c !== null) k = lastVisible;
    } else if (this.type === 'bar') {
      const { bw, gw } = this._barLayout(list.length, geo.band);
      const x0 = geo.left + i * geo.band + (geo.band - gw) / 2;
      k = Math.max(0, Math.min(list.length - 1, Math.floor((px - x0) / (bw + 2))));
    } else {
      let best = Infinity;
      list.forEach((s, si) => {
        const v = finiteOrNaN(s.data[i]);
        if (!Number.isFinite(v)) return;
        const d = Math.abs(geo.y(v) - py);
        if (d < best) {
          best = d;
          k = si;
        }
      });
    }
    const value = finiteOrNaN(list[k]?.data[i]);
    this._emit(k, i, Number.isFinite(value) ? value : null);
  }

  /* ── Models ───────────────────────────────────────────────── */

  _emptyModel() {
    return {
      empty: true,
      aria: 'Empty chart, no data',
      body: html`<div class="empty">No data</div>`,
      legendItems: [],
      tableHead: [],
      tableRows: [],
    };
  }

  _cartesianModel() {
    const list = this._foldSeries();
    const n = list.length ? Math.max(0, ...list.map((s) => s.data.length)) : 0;
    if (!list.length || n === 0) return this._emptyModel();

    const stacked = this.stacked && this.type === 'bar';
    let lo = Infinity;
    let hi = -Infinity;
    if (stacked) {
      lo = 0;
      for (let i = 0; i < n; i++) {
        let sum = 0;
        for (const s of list) sum += Math.max(0, finiteOrNaN(s.data[i]) || 0);
        hi = Math.max(hi, sum);
      }
    } else {
      for (const s of list) {
        for (let i = 0; i < n; i++) {
          const v = finiteOrNaN(s.data[i]);
          if (Number.isFinite(v)) {
            lo = Math.min(lo, v);
            hi = Math.max(hi, v);
          }
        }
      }
    }
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
      lo = 0;
      hi = 1;
    }
    if (this.type !== 'line') {
      lo = Math.min(lo, 0);
      hi = Math.max(hi, 0);
    }
    if (lo === hi) hi = lo + 1;

    const ticks = this._ticks(lo, hi);
    lo = ticks[0];
    hi = ticks[ticks.length - 1];

    const w = this._width || 600;
    const h = this.height;
    const tickLabels = ticks.map((t) => this._fmtAxis(t));
    const left = this.hideAxis
      ? 8
      : Math.ceil(Math.max(...tickLabels.map((t) => t.length)) * CHAR_W) + 14;
    const right = 8;
    const top = 10;
    const bottom = this.hideAxis ? 8 : 26;
    const plotW = Math.max(1, w - left - right);
    const plotH = Math.max(1, h - top - bottom);
    const y = (v) => top + (1 - (v - lo) / (hi - lo)) * plotH;
    const band = plotW / n;
    const xc = (i) => left + (i + 0.5) * band;
    const geo = { y, band, left };

    let axis = nothing;
    if (!this.hideAxis) {
      // skip every Nth x label when the estimated widths would collide
      const labelStrs = Array.from({ length: n }, (_, i) => this._labelAt(i));
      const maxLen = Math.max(1, ...labelStrs.map((l) => l.length));
      const skip = Math.max(1, Math.ceil((n * (maxLen * CHAR_W + 12)) / plotW));
      axis = svg`
        <g part="axis">
          ${ticks.map(
            (t) => svg`
            <line class="gridline" x1=${left} x2=${R(left + plotW)} y1=${R(y(t))} y2=${R(y(t))}></line>
            <text class="axis-text" x=${left - 8} y=${R(y(t))} text-anchor="end" dominant-baseline="middle">${this._fmtAxis(t)}</text>
          `,
          )}
          ${labelStrs.map((l, i) =>
            i % skip
              ? nothing
              : svg`
            <text class="axis-text" x=${R(xc(i))} y=${h - 8} text-anchor="middle">${l}</text>
          `,
          )}
        </g>`;
    }

    let marks;
    if (this.type === 'bar' && !stacked) {
      const { bw, gw } = this._barLayout(list.length, band);
      marks = list.map((s, si) => {
        const color = `var(--chart-${si + 1})`;
        return svg`${Array.from({ length: n }, (_, i) => {
          const v = finiteOrNaN(s.data[i]);
          if (!Number.isFinite(v)) return nothing;
          const x = left + i * band + (band - gw) / 2 + si * (bw + 2);
          return svg`<path fill=${color} d=${this._barPath(x, bw, y(v), y(0))}></path>`;
        })}`;
      });
    } else if (stacked) {
      const { bw } = this._barLayout(1, band);
      marks = Array.from({ length: n }, (_, i) => {
        const x0 = left + i * band + (band - bw) / 2;
        const segs = [];
        for (let si = 0; si < list.length; si++) {
          const v = Math.max(0, finiteOrNaN(list[si].data[i]) || 0);
          if (v > 0) segs.push({ si, v });
        }
        let c = 0;
        return svg`${segs.map((o, j) => {
          const yTop = y(c + o.v);
          const yBot = y(c);
          c += o.v;
          const color = `var(--chart-${o.si + 1})`;
          if (j === segs.length - 1) {
            // only the outermost segment gets the rounded value end
            return svg`<path fill=${color} d=${this._barPath(x0, bw, yTop, yBot)}></path>`;
          }
          // shave 2px off the top of inner segments: the surface shows through as the gap
          const shaved = Math.min(yBot, yTop + 2);
          return svg`<rect fill=${color} x=${R(x0)} y=${R(shaved)} width=${R(bw)} height=${R(Math.max(0, yBot - shaved))}></rect>`;
        })}`;
      });
    } else {
      const baseline = y(Math.max(lo, Math.min(hi, 0)));
      marks = list.map((s, si) => {
        const color = `var(--chart-${si + 1})`;
        const pts = [];
        for (let i = 0; i < n; i++) {
          const v = finiteOrNaN(s.data[i]);
          if (Number.isFinite(v)) pts.push([xc(i), y(v)]);
        }
        if (!pts.length) return nothing;
        if (pts.length === 1) {
          return svg`<circle class="dot" cx=${R(pts[0][0])} cy=${R(pts[0][1])} r="3.5" fill=${color}></circle>`;
        }
        const d = pts.map(([X, Y], j) => `${j ? 'L' : 'M'}${R(X)},${R(Y)}`).join(' ');
        const area =
          this.type === 'area'
            ? svg`<path class="area" fill=${color} d=${`${d} L${R(pts[pts.length - 1][0])},${R(baseline)} L${R(pts[0][0])},${R(baseline)} Z`}></path>`
            : nothing;
        return svg`${area}<path class="line" stroke=${color} d=${d}></path>`;
      });
    }

    // crosshair + dots for line/area at the hovered x
    let hoverLayer = nothing;
    const hv = this._hover;
    if (hv?.kind === 'x' && hv.index < n && this.type !== 'bar') {
      const hx = R(xc(hv.index));
      hoverLayer = svg`
        <line class="crosshair" x1=${hx} x2=${hx} y1=${top} y2=${R(top + plotH)}></line>
        ${list.map((s, si) => {
          const v = finiteOrNaN(s.data[hv.index]);
          if (!Number.isFinite(v)) return nothing;
          return svg`<circle class="dot" cx=${hx} cy=${R(y(v))} r="3.5" fill=${`var(--chart-${si + 1})`}></circle>`;
        })}`;
    }

    const hits = svg`
      ${Array.from(
        { length: n },
        (_, i) => svg`
        <rect
          class="hit ${this.type === 'bar' && hv?.kind === 'x' && hv.index === i ? 'hit-active' : ''}"
          x=${R(left + i * band)} y=${top} width=${R(band)} height=${R(plotH)}
          @pointerenter=${(e) => this._onEnterX(e, i)}
          @click=${(e) => this._onColumnClick(e, i, list, geo)}
        ></rect>
      `,
      )}`;

    const typeName = stacked
      ? 'Stacked bar'
      : this.type === 'area'
        ? 'Area'
        : this.type === 'bar'
          ? 'Bar'
          : 'Line';
    const aria = `${typeName} chart, ${list.length} series, ${n} categories`;

    return {
      aria,
      list,
      n,
      xc,
      midY: top + plotH / 2,
      body: html`
        <svg height=${h} viewBox=${`0 0 ${w} ${h}`} aria-hidden="true">
          ${axis}
          <g class="marks">${marks}</g>
          ${hoverLayer}
          ${hits}
        </svg>`,
      legendItems: list.map((s, i) => s.label ?? `Series ${i + 1}`),
      tableHead: ['Category', ...list.map((s, i) => s.label ?? `Series ${i + 1}`)],
      tableRows: Array.from({ length: n }, (_, i) => [
        this._labelAt(i),
        ...list.map((s) => this._fmtValue(finiteOrNaN(s.data[i]))),
      ]),
    };
  }

  _donutModel() {
    const segs = this._donutSegments();
    const total = segs.reduce((a, s) => a + s.value, 0);
    if (!segs.length || total <= 0) return this._emptyModel();

    const w = this._width || 600;
    const h = this.height;
    const cx = w / 2;
    const cy = h / 2;
    const rO = Math.max(10, Math.min(w, h) / 2 - 8);
    const rI = rO * 0.62; // hole >= 60%

    let a = -Math.PI / 2;
    const paths = segs.map((seg, slot) => {
      const frac = seg.value / total;
      const a0 = a;
      a += frac * Math.PI * 2;
      if (frac <= 0) return nothing;
      const a1 = Math.min(a, a0 + Math.PI * 2 - 0.0001);
      return svg`
        <path
          class="seg"
          fill=${`var(--chart-${slot + 1})`}
          d=${this._arcPath(cx, cy, rO, rI, a0, a1)}
          @pointerenter=${(e) => this._onEnterSeg(e, seg, slot, frac)}
          @click=${() => this._emit(seg.seriesIndex, seg.index, seg.value)}
        ></path>`;
    });

    return {
      aria: `Donut chart, ${segs.length} segments`,
      segs,
      total,
      cx,
      cy,
      body: html`
        <svg height=${h} viewBox=${`0 0 ${w} ${h}`} aria-hidden="true">
          <g class="marks">${paths}</g>
        </svg>`,
      legendItems: segs.map((s) => s.label),
      tableHead: ['Label', 'Value', 'Share'],
      tableRows: segs.map((s) => [
        s.label,
        this._fmtValue(s.value),
        this._nf('share', { style: 'percent', maximumFractionDigits: 1 }).format(s.value / total),
      ]),
    };
  }

  /* ── Render ───────────────────────────────────────────────── */

  _renderTooltip(model) {
    const hv = this._hover;
    if (!hv || hv.px == null) return nothing;
    const w = this._width || 600;
    const flip = hv.px > w * 0.55;
    const ty = Math.max(16, Math.min(this.height - 16, hv.py ?? 0));
    const style = `left:${R(hv.px + (flip ? -12 : 12))}px; top:${R(ty)}px; transform: translate(${flip ? '-100%' : '0'}, -50%);`;

    if (hv.kind === 'seg') {
      return html`
        <div class="tooltip" part="tooltip" style=${style}>
          <div class="tooltip-title">${hv.seg.label}</div>
          <div class="tooltip-row">
            <span class="chip" style=${`background: var(--chart-${hv.slot + 1})`}></span>
            <span class="tooltip-label">${this._nf('share', { style: 'percent', maximumFractionDigits: 1 }).format(hv.frac)}</span>
            <span class="tooltip-value">${this._fmtValue(hv.seg.value)}</span>
          </div>
        </div>`;
    }
    if (hv.kind !== 'x' || !model.list || hv.index >= model.n) return nothing;
    return html`
      <div class="tooltip" part="tooltip" style=${style}>
        <div class="tooltip-title">${this._labelAt(hv.index)}</div>
        ${model.list.map(
          (s, si) => html`
          <div class="tooltip-row">
            <span class="chip" style=${`background: var(--chart-${si + 1})`}></span>
            <span class="tooltip-label">${s.label ?? `Series ${si + 1}`}</span>
            <span class="tooltip-value">${this._fmtValue(finiteOrNaN(s.data[hv.index]))}</span>
          </div>
        `,
        )}
      </div>`;
  }

  _onKeyDown(e, model) {
    if (model.empty) return;
    const isDonut = this.type === 'donut';
    const count = isDonut ? (model.segs?.length ?? 0) : (model.n ?? 0);
    if (count === 0) return;

    const currentIdx = isDonut
      ? this._hover?.kind === 'seg'
        ? this._hover.slot
        : -1
      : this._hover?.kind === 'x'
        ? this._hover.index
        : -1;

    const focusAt = (idx) => {
      if (isDonut) {
        const seg = model.segs[idx];
        if (!seg) return;
        this._hover = {
          kind: 'seg',
          seg,
          slot: idx,
          frac: model.total > 0 ? seg.value / model.total : 0,
          px: model.cx,
          py: model.cy,
        };
      } else {
        this._hover = { kind: 'x', index: idx, px: model.xc(idx), py: model.midY };
      }
    };

    const rtl =
      typeof getComputedStyle === 'function' && getComputedStyle(this).direction === 'rtl';
    switch (e.key) {
      case 'ArrowRight': {
        e.preventDefault();
        const delta = rtl ? -1 : 1;
        const next =
          currentIdx < 0 ? (delta > 0 ? 0 : count - 1) : (currentIdx + delta + count) % count;
        focusAt(next);
        break;
      }
      case 'ArrowLeft': {
        e.preventDefault();
        const delta = rtl ? 1 : -1;
        const next =
          currentIdx < 0 ? (delta > 0 ? 0 : count - 1) : (currentIdx + delta + count) % count;
        focusAt(next);
        break;
      }
      case 'Home':
        e.preventDefault();
        focusAt(0);
        break;
      case 'End':
        e.preventDefault();
        focusAt(count - 1);
        break;
      case 'Enter':
      case ' ':
        if (currentIdx < 0) return;
        e.preventDefault();
        if (isDonut) {
          const seg = model.segs[currentIdx];
          if (seg) this._emit(seg.seriesIndex, seg.index, seg.value);
        } else {
          const v = finiteOrNaN(model.list?.[0]?.data?.[currentIdx]);
          this._emit(0, currentIdx, Number.isFinite(v) ? v : null);
        }
        break;
      case 'Escape':
        if (this._hover) {
          e.preventDefault();
          this._hover = null;
        }
        break;
    }
  }

  _liveStatus(model) {
    const hv = this._hover;
    if (!hv || model.empty) return '';
    if (hv.kind === 'seg') {
      const share = this._nf('share', { style: 'percent', maximumFractionDigits: 1 }).format(
        hv.frac,
      );
      return `${hv.seg.label}: ${this._fmtValue(hv.seg.value)} (${share})`;
    }
    if (hv.kind === 'x' && model.list && hv.index < model.n) {
      const vals = model.list
        .map(
          (s, si) =>
            `${s.label ?? `Series ${si + 1}`}: ${this._fmtValue(finiteOrNaN(s.data[hv.index]))}`,
        )
        .join(', ');
      return `${this._labelAt(hv.index)} — ${vals}`;
    }
    return '';
  }

  render() {
    const model = this.type === 'donut' ? this._donutModel() : this._cartesianModel();
    const showLegend = !this.hideLegend && model.legendItems.length >= 2;

    return html`
      <div
        class="chart"
        part="base chart"
        role="img"
        tabindex=${model.empty ? '-1' : '0'}
        aria-label=${model.aria}
        style=${`height:${this.height}px`}
        @pointermove=${this._onMove}
        @pointerleave=${this._onLeave}
        @keydown=${(e) => this._onKeyDown(e, model)}
        @blur=${this._onLeave}
      >
        ${model.body}
        ${model.empty ? nothing : this._renderTooltip(model)}
      </div>
      <span class="sr-only" role="status" aria-live="polite">${this._liveStatus(model)}</span>
      ${
        showLegend
          ? html`
          <div class="legend" part="legend">
            ${model.legendItems.map(
              (label, i) => html`
              <span class="legend-item">
                <span class="chip" style=${`background: var(--chart-${i + 1})`}></span>${label}
              </span>
            `,
            )}
          </div>`
          : nothing
      }
      ${
        model.empty
          ? nothing
          : html`
          <table class="sr-only">
            <caption>${model.aria}</caption>
            <thead>
              <tr>${model.tableHead.map((th) => html`<th scope="col">${th}</th>`)}</tr>
            </thead>
            <tbody>
              ${model.tableRows.map(
                (row) => html`
                <tr>
                  ${row.map((cell, ci) => (ci === 0 ? html`<th scope="row">${cell}</th>` : html`<td>${cell}</td>`))}
                </tr>
              `,
              )}
            </tbody>
          </table>`
      }
    `;
  }
}
