import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';

/**
 * Keyboard key indicator styled like a physical key.
 *
 * @tag arc-kbd
 * @status stable
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart kbd
 */
export class ArcKbd extends LitElement {
  static properties = {};

  static styles = [
    tokenStyles,
    css`
      :host { display: inline; }

      .kbd {
        position: relative;
        display: inline-flex;
        align-items: center;
        font-family: var(--font-mono);
        font-size: var(--_text-sm);
        line-height: var(--glyph-lh);
        color: var(--text-secondary);
        background: var(--surface-overlay);
        border: 1px solid color-mix(in srgb, var(--border-default) calc(var(--_sq-br, 1) * 100%), transparent);
        border-bottom-width: 2px;
        border-radius: calc(var(--radius-sm) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-sm, none);
        padding: 2px calc(var(--space-xs) + 2px); /* cosmetic 2px vertical for kbd element */
        white-space: nowrap;
        user-select: none;
        vertical-align: baseline;
      }

      .kbd::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px -1px -2px -1px;
        pointer-events: none;
        background: var(--border-default);
        clip-path: var(--_sq-ring-sm, none);
      }
    `,
  ];

  constructor() {
    super();
  }

  render() {
    return html`<kbd class="kbd" part="base kbd"><slot></slot></kbd>`;
  }
}
