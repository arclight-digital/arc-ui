import { LitElement, html, css, nothing } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, oneOf, int, flag } from '../shared/props.js';
import { sanitizeCssValue } from '../shared/sanitize-markup.js';

/**
 * Loading placeholder with shimmer animation.
 *
 * @tag arc-skeleton
 * @status stable
 * @prop {'text' | 'circle' | 'rect'} variant - Shape of the skeleton: text for lines, circle for avatars, rect for blocks
 * @prop {string} width - CSS width value (e.g. "200px", "100%")
 * @prop {string} height - CSS height value; circle auto-matches width when omitted
 * @prop {number} count - Renders multiple skeleton items stacked vertically with spacing. Useful for placeholder lists.
 * @prop {boolean} announce - Opt-in live-region announcement (`role="status"`). Leave off in multi-skeleton grids to avoid announcing every placeholder individually.
 * @slot none
 * @csspart base - The root element.
 * @csspart skeleton
 */
export class ArcSkeleton extends DeclaredPropsMixin(LitElement) {
  static properties = {
    variant: oneOf(['text', 'circle', 'rect']),
    width: { type: String },
    height: { type: String },
    count: int({ default: 1, min: 1, clamp: 'toRange' }),
    announce: flag(false),
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }

      @keyframes shimmer {
        0%   { background-position: -200% 0; }
        100% { background-position: 200% 0; }
      }

      .skeleton {
        background: linear-gradient(
          90deg,
          var(--surface-overlay) 25%,
          rgba(var(--accent-primary-rgb), 0.04) 37%,
          var(--surface-overlay) 63%
        );
        background-size: 200% 100%;
        animation: shimmer 1.8s ease-in-out infinite;
      }

      :host([variant="text"]) .skeleton {
        width: 100%;
        height: 1em;
        border-radius: var(--radius-sm);
      }

      :host([variant="circle"]) .skeleton {
        border-radius: var(--radius-full);
        corner-shape: round;
      }

      :host([variant="rect"]) .skeleton {
        border-radius: var(--radius-md);
      }

      .skeleton-group {
        display: flex;
        flex-direction: column;
        gap: var(--space-sm);
      }
    `,
  ];

  constructor() {
    super();
    this.width = '';
    this.height = '';
  }

  _renderOne() {
    const safeWidth = sanitizeCssValue(this.width);
    const safeHeight = sanitizeCssValue(this.height);
    const styleObj = {};
    if (safeWidth) styleObj.width = safeWidth;
    if (safeHeight) styleObj.height = safeHeight;
    else if (this.variant === 'circle' && safeWidth) styleObj.height = safeWidth;

    return html`<div class="skeleton" part="skeleton" style=${styleMap(styleObj)}></div>`;
  }

  render() {
    const n = this.count;
    const role = this.announce ? 'status' : nothing;
    const ariaLabel = this.announce ? 'Loading' : nothing;
    const ariaBusy = this.announce ? 'true' : nothing;
    const ariaHidden = this.announce ? nothing : 'true';

    if (n === 1) {
      return html`<div part="base" role=${role} aria-label=${ariaLabel} aria-busy=${ariaBusy} aria-hidden=${ariaHidden}>${this._renderOne()}</div>`;
    }
    return html`
      <div class="skeleton-group" part="base" role=${role} aria-label=${ariaLabel} aria-busy=${ariaBusy} aria-hidden=${ariaHidden}>
        ${Array.from({ length: n }, () => this._renderOne())}
      </div>
    `;
  }
}
