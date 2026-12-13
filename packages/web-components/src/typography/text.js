import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, oneOf } from '../shared/props.js';

/**
 * Typography component with variants matching the arclight type scale.
 *
 * @tag arc-text
 * @status stable
 * @prop {'display' | 'heading' | 'body' | 'muted' | 'ghost' | 'accent' | 'label' | 'wordmark' | 'code'} variant - Typography variant that controls font size, weight, letter-spacing, line-height, and color.
 * @prop {'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'span'} as - The HTML element to render. Allows semantic heading hierarchy to be set independently from the visual variant.
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart text
 */
export class ArcText extends DeclaredPropsMixin(LitElement) {
  static properties = {
    variant: oneOf(
      ['display', 'heading', 'body', 'muted', 'ghost', 'accent', 'label', 'wordmark', 'code'],
      { default: 'body' },
    ),
    as: oneOf(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'span']),
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }
      :host([variant="accent"]),
      :host([variant="code"]),
      :host([as="span"]) { display: inline; }
      :host([as="h1"]),
      :host([as="h2"]),
      :host([as="h3"]),
      :host([as="h4"]),
      :host([as="h5"]),
      :host([as="h6"]) { display: block; }

      .text--display {
        font-family: var(--font-display);
        font-size: var(--display-xl-size);
        font-weight: var(--display-xl-weight);
        letter-spacing: var(--display-xl-spacing);
        line-height: var(--heading-lh);
        padding-bottom: 0.1em;
        background: var(--gradient-display-text);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
      }

      .text--heading {
        font-family: var(--font-display);
        font-size: var(--heading-size);
        font-weight: var(--heading-weight);
        color: var(--text-primary);
        line-height: var(--ui-lh);
        text-wrap: balance;
        margin-bottom: var(--space-md);
      }

      .text--body {
        color: var(--text-secondary);
        font-family: var(--font-body);
        font-size: var(--body-size);
        font-weight: var(--body-weight);
        line-height: var(--body-lh);
        text-wrap: balance;
      }

      .text--muted { color: var(--text-muted); }
      .text--ghost { color: var(--text-ghost); }

      .text--accent {
        font-family: var(--font-label);
        font-weight: var(--ui-accent-weight);
        font-size: var(--ui-accent-size);
        letter-spacing: var(--ui-accent-spacing);
        background: var(--gradient-accent-text);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
        filter: drop-shadow(0 0 12px var(--accent-primary-glow));
      }

      .text--label {
        font-family: var(--font-label);
        font-weight: var(--section-title-weight);
        font-size: var(--section-title-size);
        letter-spacing: var(--section-title-spacing);
        text-transform: uppercase;
        color: var(--text-muted);
      }

      .text--wordmark {
        font-weight: var(--wordmark-weight);
        font-size: var(--wordmark-size);
        letter-spacing: var(--wordmark-spacing);
        text-transform: uppercase;
        color: var(--text-primary);
        text-shadow: 0 0 30px var(--accent-primary-glow);
      }

      @media (forced-colors: active) {
        .text--display,
        .text--accent {
          background: none;
          -webkit-text-fill-color: CanvasText;
          color: CanvasText;
          filter: none;
        }
      }

      .text--code {
        font-family: var(--font-mono);
        font-size: var(--code-size);
        line-height: var(--code-lh);
        color: var(--accent-secondary);
        text-shadow: 0 0 14px rgba(var(--accent-secondary-rgb),0.3);
      }
    `,
  ];

  constructor() {
    super();
  }

  render() {
    const tag = this.as;
    switch (tag) {
      case 'h1':
        return html`<h1 class="text--${this.variant}" part="base text"><slot></slot></h1>`;
      case 'h2':
        return html`<h2 class="text--${this.variant}" part="base text"><slot></slot></h2>`;
      case 'h3':
        return html`<h3 class="text--${this.variant}" part="base text"><slot></slot></h3>`;
      case 'h4':
        return html`<h4 class="text--${this.variant}" part="base text"><slot></slot></h4>`;
      case 'h5':
        return html`<h5 class="text--${this.variant}" part="base text"><slot></slot></h5>`;
      case 'h6':
        return html`<h6 class="text--${this.variant}" part="base text"><slot></slot></h6>`;
      case 'span':
        return html`<span class="text--${this.variant}" part="base text"><slot></slot></span>`;
      default:
        return html`<p class="text--${this.variant}" part="base text"><slot></slot></p>`;
    }
  }
}
