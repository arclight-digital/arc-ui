import { css } from 'lit';

/**
 * Shared card shell + hover styles for Card / FeatureCard.
 *
 * Provides the 1px-padding border trick, hover gradient border,
 * inner box-shadow glow, and focus ring. Each consumer keeps its
 * own inner layout, content, and responsive overrides.
 */
export const cardHoverStyles = css`
  .card {
    position: relative;
    border-radius: calc(var(--radius-lg) * var(--_sq-br, 1));
    clip-path: var(--_sq-clip-lg, none);
    padding: 1px;
    background: var(--border-subtle);
    transition: background var(--transition-slow);
    text-decoration: none;
    display: flex;
    flex-direction: column;
  }

  .card:hover {
    background: linear-gradient(135deg, rgba(var(--accent-primary-rgb),0.3), rgba(var(--accent-secondary-rgb),0.15), var(--border-default));
  }

  .card__inner {
    position: relative;
    background: var(--surface-raised);
    border-radius: calc((var(--radius-lg) - 1px) * var(--_sq-br, 1));
    clip-path: var(--_sq-clip-lg-in, none);
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    transition: box-shadow var(--transition-slow);
  }

  .card:hover .card__inner {
    box-shadow: inset 0 1px 0 var(--surface-hover), var(--glow-card-hover);
  }

  .card:focus-visible { outline: 2px solid transparent; outline-offset: 2px; box-shadow: var(--interactive-focus); border-radius: calc(var(--radius-lg) * var(--_sq-br, 1)); }
  :host(:has(.card:focus-visible)) { filter: var(--_sq-focus-filter, none); }

  @media (forced-colors: active) {
    .card {
      padding: 0;
      border: 1px solid CanvasText;
      background: Canvas;
      clip-path: none;
      border-radius: var(--radius-lg);
    }
    .card__inner {
      clip-path: none;
      border-radius: var(--radius-lg);
    }
  }
`;
