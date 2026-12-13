import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';

/**
 * Page section with optional uppercase label, consistent spacing.
 *
 * @tag arc-section
 * @status stable
 * @prop {string} label - Section label displayed in uppercase above content
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart section
 * @csspart label
 */
export class ArcSection extends LitElement {
  static properties = {
    label: { type: String },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }

      .section {
        width: 100%;
        max-width: var(--max-width);
        margin-inline: auto;
        padding: var(--space-3xl) var(--space-lg);
        scroll-margin-top: var(--space-md);
      }

      @media (max-width: 768px) { /* --breakpoint-md */
        .section { padding: var(--space-2xl) var(--space-md); }
      }

      .section__label {
        display: block;
        font-family: var(--font-label);
        font-weight: var(--section-title-weight);
        font-size: var(--section-title-size);
        letter-spacing: var(--section-title-spacing);
        text-transform: uppercase;
        color: var(--text-muted);
        margin-bottom: var(--space-lg);
      }
    `,
  ];

  constructor() {
    super();
    this.label = '';
  }

  render() {
    return html`
      <section class="section" part="base section" aria-labelledby=${this.label ? 'section-label' : nothing}>
        ${this.label ? html`<span id="section-label" class="section__label" part="label">${this.label}</span>` : ''}
        <slot></slot>
      </section>
    `;
  }
}
