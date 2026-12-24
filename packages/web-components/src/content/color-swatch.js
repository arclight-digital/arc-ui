import { LitElement, html, css } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, oneOf } from '../shared/props.js';
import { sanitizeCssValue } from '../shared/sanitize-markup.js';

/**
 * Color sample square with label, useful for token docs.
 *
 * @tag arc-color-swatch
 * @status stable
 * @prop {string} color - Any valid CSS color value applied as the swatch background
 * @prop {string} label - Display label below the swatch; falls back to the color value if empty
 * @prop {'sm' | 'md' | 'lg'} size - Controls swatch dimensions: sm (32px), md (48px), lg (64px)
 * @slot none
 * @csspart base - The root element.
 * @csspart swatch
 * @csspart color
 * @csspart label
 */
export class ArcColorSwatch extends DeclaredPropsMixin(LitElement) {
  static properties = {
    color: { type: String },
    label: { type: String },
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: inline-flex; }

      .swatch {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: var(--space-sm);
      }

      .swatch__frame {
        border-radius: var(--radius-md);
        border: 1px solid var(--border-default);
        overflow: hidden;
        background-image: repeating-conic-gradient(
          var(--surface-overlay) 0% 25%,
          var(--surface-raised) 0% 50%
        );
        background-size: 10px 10px;
        transition:
          border-color var(--transition-base),
          box-shadow var(--transition-base),
          transform var(--transition-fast);
      }

      .swatch__frame:hover {
        border-color: var(--border-bright);
        box-shadow: 0 0 12px rgba(var(--accent-primary-rgb), 0.12);
        transform: translateY(-1px);
      }

      .swatch__color {
        width: 100%;
        height: 100%;
      }

      :host([size="sm"]) .swatch__frame { width: 32px; height: 32px; border-radius: var(--radius-sm); }
      :host([size="md"]) .swatch__frame { width: 48px; height: 48px; }
      :host([size="lg"]) .swatch__frame { width: 64px; height: 64px; border-radius: var(--radius-lg); }

      .swatch__label {
        font-family: var(--font-mono);
        font-size: var(--_text-sm);
        color: var(--text-muted);
        text-align: center;
        max-width: 80px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    `,
  ];

  constructor() {
    super();
    this.color = '#4d7ef7';
    this.label = '';
  }

  render() {
    const displayLabel = this.label || this.color;
    const safeColor = sanitizeCssValue(this.color);

    return html`
      <div class="swatch" part="base swatch">
        <div class="swatch__frame">
          <div
            class="swatch__color"
            part="color"
            style=${styleMap(safeColor ? { backgroundColor: safeColor } : {})}
            role="img"
            aria-label=${`Color: ${displayLabel}`}
          ></div>
        </div>
        <span class="swatch__label" part="label">${displayLabel}</span>
      </div>
    `;
  }
}
