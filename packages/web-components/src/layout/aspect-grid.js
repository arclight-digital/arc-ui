import { LitElement, html, css } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, oneOf, int } from '../shared/props.js';

/**
 * Uniform aspect-ratio cell grid with configurable columns and ratio.
 *
 * @tag arc-aspect-grid
 * @status stable
 * @prop {number} columns - Number of columns in the grid. Each column is equal width (1fr).
 * @prop {'1/1' | '16/9' | '4/3'} ratio - Aspect ratio applied to every cell. 1/1 for squares, 16/9 for widescreen, 4/3 for classic landscape.
 * @prop {'sm' | 'md' | 'lg'} gap - Spacing between grid cells, mapped to design system spacing tokens (--space-sm, --space-md, --space-lg).
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart grid
 */
export class ArcAspectGrid extends DeclaredPropsMixin(LitElement) {
  static properties = {
    columns: int({ default: 3, min: 1, clamp: 'toRange', reflect: true }),
    ratio: oneOf(['1/1', '16/9', '4/3']),
    gap: oneOf(['sm', 'md', 'lg'], { default: 'md' }),
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
      }

      .grid {
        display: grid;
        grid-template-columns: repeat(var(--_cols, 3), 1fr);
        gap: var(--space-md);
      }

      :host([gap="sm"]) .grid {
        gap: var(--space-sm);
      }

      :host([gap="md"]) .grid {
        gap: var(--space-md);
      }

      :host([gap="lg"]) .grid {
        gap: var(--space-lg);
      }

      ::slotted(*) {
        aspect-ratio: var(--_ratio, 1 / 1);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
        overflow: hidden;
      }
    `,
  ];

  constructor() {
    super();
  }

  render() {
    // In the template, not written onto the host from updated(), which the
    // server never runs; the server's paint had the defaults until the script
    // arrived. Slotted children still inherit it through this element.
    const vars = { '--_cols': String(this.columns), '--_ratio': this.ratio?.replace('/', ' / ') };
    return html`
      <div class="grid" part="base grid" style=${styleMap(vars)}>
        <slot></slot>
      </div>
    `;
  }
}
