import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, flag, oneOf } from '../shared/props.js';

/**
 * Numeric statistic display with gradient value and label.
 *
 * @tag arc-stat
 * @status stable
 * @prop {string} value - The stat value (e.g. "99%")
 * @prop {string} label - Label below the value
 * @prop {'' | 'up' | 'down' | 'neutral'} trend - Shows a trend indicator arrow below the label.
 *   Empty (the default) shows none; an unrecognised value falls back to empty rather than
 *   rendering an uncoloured dash that no `:host([trend=...])` rule matches.
 * @prop {string} change - Text displayed next to the trend arrow, typically a percentage like '+12%' or '-3.5%'.
 * @prop {'sm' | 'md' | 'lg'} size - Scale of the whole stat. `md` is the display size; `sm` is compact, for a strip of vitals beside other content; `lg` is for a hero figure.
 * @prop {boolean} plain - Draws the value in the text colour, without the accent gradient, glow and rule, so a stat can sit in a dense layout without competing with it.
 * @slot none
 * @csspart base - The root element.
 * @csspart stat
 * @csspart value
 * @csspart label
 * @csspart trend
 */
export class ArcStat extends DeclaredPropsMixin(LitElement) {
  static properties = {
    value: { type: String },
    label: { type: String },
    trend: oneOf(['', 'up', 'down', 'neutral']),
    change: { type: String },
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),
    plain: flag(false),
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
        --lobe-rgb: var(--accent-primary-rgb);
      }

      .stat {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: var(--space-sm);
        text-align: center;
        padding: var(--space-lg);
      }

      .stat__value {
        font-size: clamp(32px, 4.5vw, 48px);
        font-weight: var(--numeral-weight, 200);
        letter-spacing: var(--display-xl-spacing);
        line-height: var(--glyph-lh);
        background: var(--gradient-accent-text);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
        filter: drop-shadow(0 0 16px rgba(var(--accent-primary-rgb),0.3))
                drop-shadow(0 0 40px rgba(var(--accent-secondary-rgb),0.12));
      }

      .stat__rule {
        width: 24px;
        height: 1px;
        background: var(--lobe-line);
        opacity: 0.4;
      }

      .stat__label {
        font-family: var(--font-label);
        font-weight: var(--font-label-weight, 600);
        font-size: var(--label-inline-size);
        letter-spacing: var(--label-inline-spacing);
        text-transform: uppercase;
        color: var(--text-muted);
      }

      .stat__trend {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-family: var(--font-mono);
        font-size: var(--_text-sm);
        font-weight: var(--font-body-weight, 500);
        margin-top: var(--space-xs);
      }

      :host([trend="up"]) .stat__trend { color: var(--color-success); }
      :host([trend="down"]) .stat__trend { color: var(--color-error); }
      :host([trend="neutral"]) .stat__trend { color: var(--text-muted); }

      .stat__trend-arrow {
        width: 12px;
        height: 12px;
      }

      /* A compact stat for a strip of vitals (finding #122). The display
         clamp runs 32 to 48px, which is a headline, not a reading in a 96px
         strip. */
      :host([size="sm"]) .stat {
        gap: var(--space-xs);
        padding: var(--space-sm);
      }
      :host([size="sm"]) .stat__value { font-size: var(--_text-xl); }
      :host([size="sm"]) .stat__trend { font-size: var(--ui-size); margin-top: 0; }

      :host([size="lg"]) .stat { padding: var(--space-xl); }
      :host([size="lg"]) .stat__value { font-size: var(--display-xl-size); }

      :host([plain]) .stat__value {
        background: none;
        -webkit-text-fill-color: currentColor;
        color: var(--text-primary);
        filter: none;
      }
      :host([plain]) .stat__rule { display: none; }

      @media (forced-colors: active) {
        .stat__value {
          background: none;
          -webkit-text-fill-color: CanvasText;
          color: CanvasText;
          filter: none;
        }
      }

      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
        border: 0;
      }
    `,
  ];

  constructor() {
    super();
    this.value = '';
    this.label = '';
    this.trend = '';
    this.change = '';
  }

  render() {
    const arrowUp = html`<svg class="stat__trend-arrow" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 3.5l4.5 5H3.5z"/></svg>`;
    const arrowDown = html`<svg class="stat__trend-arrow" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 12.5l4.5-5H3.5z"/></svg>`;
    const dash = html`<svg class="stat__trend-arrow" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3" y="7" width="10" height="2" rx="1"/></svg>`;
    const trendLabel =
      this.trend === 'up' ? 'Trending up' : this.trend === 'down' ? 'Trending down' : 'Unchanged';

    return html`
      <div class="stat" part="base stat">
        <span class="stat__value" part="value">${this.value}</span>
        <span class="stat__rule" aria-hidden="true"></span>
        <span class="stat__label" part="label">${this.label}</span>
        ${
          this.trend
            ? html`
          <span class="stat__trend" part="trend">
            ${this.trend === 'up' ? arrowUp : this.trend === 'down' ? arrowDown : dash}
            <span class="sr-only">${trendLabel}${this.change ? ' ' : ''}</span>
            ${this.change || ''}
          </span>
        `
            : ''
        }
      </div>
    `;
  }
}
