import { LitElement, html, css } from 'lit';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, oneOf } from '../shared/props.js';
import { sanitizeCssLength } from '../shared/sanitize-markup.js';

/**
 * Container-query-based layout that flips between horizontal and vertical at a threshold width. No
 * media queries needed.
 *
 * @tag arc-responsive-switcher
 * @status stable
 * @prop {string} threshold - The container width at which the layout switches between horizontal and vertical. Accepts any CSS length value. When the container is wider than this value, children are in a row; below it, they stack.
 * @prop {'xs' | 'sm' | 'md' | 'lg' | 'xl'} gap - Spacing between children in both horizontal and vertical modes, mapped to design system spacing tokens.
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart switcher
 */
export class ArcResponsiveSwitcher extends DeclaredPropsMixin(LitElement) {
  static properties = {
    threshold: { type: String, reflect: true },
    gap: oneOf(['xs', 'sm', 'md', 'lg', 'xl'], { default: 'md' }),
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
        /* Inner wrapper carries container-type: inline-size (zero intrinsic
           inline size), so claim available space when placed inside a flex row
           (same pattern as arc-navigation-menu). Inert in block/grid contexts. */
        flex: 1 1 auto;
        min-width: 0;
      }

      .switcher-container {
        container-type: inline-size;
      }

      .switcher {
        display: flex;
        flex-direction: column;
        gap: var(--space-md);
      }

      :host([gap="xs"]) .switcher { gap: var(--space-xs); }
      :host([gap="sm"]) .switcher { gap: var(--space-sm); }
      :host([gap="md"]) .switcher { gap: var(--space-md); }
      :host([gap="lg"]) .switcher { gap: var(--space-lg); }
      :host([gap="xl"]) .switcher { gap: var(--space-xl); }

      ::slotted(*) {
        flex: 1;
        min-width: 0;
      }
    `,
  ];

  constructor() {
    super();
    this.threshold = '600px';
  }

  render() {
    const safeThreshold = sanitizeCssLength(this.threshold, '600px');
    const rule = `<style>@container (min-width: ${safeThreshold}) { .switcher { flex-direction: row; } }</style>`;
    return html`
      ${unsafeHTML(rule)}
      <div class="switcher-container">
        <div class="switcher" part="base switcher">
          <slot></slot>
        </div>
      </div>
    `;
  }
}
