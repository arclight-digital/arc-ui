import { LitElement, html, css } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, oneOf, int } from '../shared/props.js';

/**
 * Pinterest-style vertical-pack grid using CSS columns for efficient masonry layout without
 * JavaScript.
 *
 * @tag arc-masonry
 * @status stable
 * @prop {number} columns - Number of columns in the masonry grid. The browser distributes children across columns to minimize overall height difference.
 * @prop {'sm' | 'md' | 'lg'} gap - Spacing between columns and rows, mapped to design system spacing tokens (--space-sm, --space-md, --space-lg).
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart masonry
 */
export class ArcMasonry extends DeclaredPropsMixin(LitElement) {
  static properties = {
    columns: int({ default: 3, min: 1, clamp: 'toRange', reflect: true }),
    gap: oneOf(['sm', 'md', 'lg'], { default: 'md' }),
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
      }

      .masonry {
        column-count: var(--_cols, 3);
        column-gap: var(--space-md);
      }

      :host([gap="sm"]) .masonry {
        column-gap: var(--space-sm);
      }

      :host([gap="md"]) .masonry {
        column-gap: var(--space-md);
      }

      :host([gap="lg"]) .masonry {
        column-gap: var(--space-lg);
      }

      ::slotted(*) {
        break-inside: avoid;
        margin-bottom: var(--space-md);
      }

      :host([gap="sm"]) ::slotted(*) {
        margin-bottom: var(--space-sm);
      }

      :host([gap="lg"]) ::slotted(*) {
        margin-bottom: var(--space-lg);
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
    return html`
      <div class="masonry" part="base masonry" style=${styleMap({ '--_cols': String(this.columns) })}>
        <slot></slot>
      </div>
    `;
  }
}
