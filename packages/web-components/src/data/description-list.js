import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, flag, int, oneOf } from '../shared/props.js';

/**
 * Structured term/detail pair list in a responsive grid layout with optional dividers.
 *
 * @tag arc-description-list
 * @status stable
 * @requires arc-description-item
 * @prop {number} columns - Number of grid columns for laying out items side by side.
 * @prop {'stacked' | 'horizontal'} layout - How each item arranges its own term and detail. `stacked`
 *   (the default) puts the term above the detail; `horizontal` puts them side by side on a shared
 *   two-column grid, so terms align down the list. This composes with `columns`, which is about how
 *   many *items* sit across. One item can be horizontal inside a three-column list.
 * @prop {boolean} dividers - Show horizontal dividers between rows and vertical dividers between columns.
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart list
 */
export class ArcDescriptionList extends DeclaredPropsMixin(LitElement) {
  static properties = {
    columns: int({ default: 1, min: 1, clamp: 'toRange', reflect: true }),
    // Absorbed from arc-key-value (4.2), whose `layout` was its whole reason to
    // exist as a separate component. `stacked` first, so it is the default and
    // arc-description-list renders exactly as it did before this merge,
    // arc-key-value defaulted the other way, which is a MIGRATION line, not a
    // reason to change what the survivor does.
    layout: oneOf(['stacked', 'horizontal']),
    dividers: flag(true, { negative: 'no-dividers' }),
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
      }

      .list-frame {
        overflow: hidden;
      }

      .list {
        display: grid;
        grid-template-columns: repeat(var(--cols, 1), minmax(0, 1fr));
        gap: 0;
        margin: 0;
        padding: 0;
      }

      ::slotted(arc-description-item) {
        min-width: 0;
        padding: var(--space-md) var(--space-sm);
      }

      /* Pure CSS responsive, RTL-native grid dividers: each slotted item draws
         its block-end and inline-end divider, and negative 1px outer margins
         inside the clipped frame trim the trailing outer edges automatically —
         including when @media collapses multi-column grids to 1fr on mobile. */
      :host([dividers]) .list {
        margin-block-end: -1px;
        margin-inline-end: -1px;
      }

      :host([dividers]) ::slotted(arc-description-item) {
        border-block-end: 1px solid var(--border-subtle);
        border-inline-end: 1px solid var(--border-subtle);
      }

      :host([dividers][columns="1"]) .list {
        margin-inline-end: 0;
      }

      :host([dividers][columns="1"]) ::slotted(arc-description-item) {
        border-inline-end: none;
      }

      /* Item layout is set as a custom property rather than a selector, because
         the thing that has to change is *inside* arc-description-item's shadow
         root, ::slotted() reaches the host, and the host's only child is the
         item's own wrapper. Custom properties cross the boundary; selectors do
         not. (arc-key-value could style ::slotted(arc-kv-pair) directly only
         because arc-kv-pair renders its two halves as bare children of :host.)

         The item reads these with fallbacks, so it still lays out correctly when
         it is used outside a list. */
      :host([layout="horizontal"]) ::slotted(arc-description-item) {
        --_dl-item-columns: minmax(120px, auto) minmax(0, 1fr);
        --_dl-item-gap: var(--space-md);
        --_dl-item-align: baseline;
        --_dl-term-margin: 0;
      }

      @media (max-width: 640px) {
        .list {
          grid-template-columns: minmax(0, 1fr) !important;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        :host {
          transition: none;
        }
      }
    `,
  ];

  constructor() {
    super();
  }

  render() {
    return html`
      <div class="list-frame">
        <div
          class="list"
          part="base list"
          role="list"
          style="--cols: ${this.columns}"
        >
          <slot></slot>
        </div>
      </div>
    `;
  }
}
