import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, oneOf } from '../shared/props.js';

/**
 * Animated loading spinner in three sizes.
 *
 * @tag arc-spinner
 * @status stable
 * @prop {'sm' | 'md' | 'lg'} size - Spinner dimensions: sm (16px), md (24px), lg (40px)
 * @prop {'primary' | 'secondary' | 'white'} variant - Color of the spinner ring
 * @slot none
 * @csspart base - The root element.
 * @csspart spinner
 */
export class ArcSpinner extends DeclaredPropsMixin(LitElement) {
  static properties = {
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),
    variant: oneOf(['primary', 'secondary', 'white']),
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: inline-flex; }

      @keyframes spin {
        to { transform: rotate(360deg); }
      }

      .spinner {
        border-radius: 50%;
        corner-shape: round;
        border-style: solid;
        border-color: var(--accent-primary);
        border-top-color: transparent;
        animation: spin 0.75s linear infinite;
        box-sizing: border-box;
      }

      :host([size="sm"]) .spinner { width: 16px; height: 16px; border-width: 2px; }
      :host([size="md"]) .spinner { width: 24px; height: 24px; border-width: 2.5px; }
      :host([size="lg"]) .spinner { width: 40px; height: 40px; border-width: 3px; }

      :host([variant="primary"]) .spinner {
        border-color: var(--accent-primary);
        border-top-color: transparent;
      }

      :host([variant="secondary"]) .spinner {
        border-color: var(--accent-secondary);
        border-top-color: transparent;
      }

      :host([variant="white"]) .spinner {
        border-color: var(--text-primary);
        border-top-color: transparent;
      }

      @media (prefers-reduced-motion: reduce) {
        .spinner {
          animation-duration: 2.4s !important;
          animation-iteration-count: infinite !important;
        }
      }
    `,
  ];

  constructor() {
    super();
  }

  render() {
    return html`
      <div
        class="spinner"
        part="base spinner"
        role="status"
        aria-label="Loading"
      ></div>
    `;
  }
}
