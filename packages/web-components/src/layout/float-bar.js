import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, flag, oneOf } from '../shared/props.js';

/**
 * Viewport-bottom floating toolbar with surface-overlay background, backdrop blur, and spring
 * easing. For bulk actions and unsaved-changes prompts.
 *
 * @tag arc-float-bar
 * @status stable
 * @prop {boolean} open - Controls visibility of the float bar. Set to true when a triggering condition is met (e.g., items selected, form dirty) and false when the condition resolves.
 * @prop {'bottom' | 'top'} position - Which edge of the viewport the float bar appears at. Bottom is standard for bulk-action bars; top works for consent banners or global alerts.
 * @fires {CustomEvent<void>} arc-open - Fired when the float bar becomes visible after the open prop is set to true.
 * @fires {CustomEvent<void>} arc-close - Fired when the float bar hides after the open prop is set to false.
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart bar
 */
export class ArcFloatBar extends DeclaredPropsMixin(LitElement) {
  static properties = {
    open: flag(false),
    position: oneOf(['bottom', 'top']),
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: contents;
      }

      .float-bar {
        position: fixed;
        left: 50%;
        transform: translateX(-50%) translateY(0);
        max-width: calc(100vw - 2 * var(--space-md));
        box-sizing: border-box;
        background: var(--surface-overlay);
        backdrop-filter: blur(12px);
        border: 1px solid color-mix(in srgb, var(--border-default) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-lg) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-lg, none);
        box-shadow: var(--shadow-overlay);
        padding: var(--space-sm);
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: var(--space-sm);
        z-index: 100;
        transition: transform var(--duration-base) var(--ease-out-expo),
                    opacity var(--duration-base) var(--ease-out-expo),
                    visibility var(--duration-base) var(--ease-out-expo);
        opacity: 1;
        visibility: visible;
      }

      .float-bar::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--border-default);
        clip-path: var(--_sq-ring-lg, none);
      }

      /* Bottom (default) */
      :host(:not([position="top"])) .float-bar {
        bottom: var(--space-lg);
      }

      :host(:not([position="top"]):not([open])) .float-bar {
        transform: translateX(-50%) translateY(calc(100% + var(--space-lg)));
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
      }

      /* Top */
      :host([position="top"]) .float-bar {
        top: var(--space-lg);
      }

      :host([position="top"]:not([open])) .float-bar {
        transform: translateX(-50%) translateY(calc(-100% - var(--space-lg)));
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
      }
    `,
  ];

  constructor() {
    super();
  }

  updated(changed) {
    if (changed.has('open') && changed.get('open') !== undefined) {
      this.dispatchEvent(
        new CustomEvent(this.open ? 'arc-open' : 'arc-close', {
          bubbles: true,
          composed: true,
        }),
      );
    }
  }

  render() {
    return html`
      <div
        class="float-bar"
        part="base bar"
        ?inert=${!this.open}
        aria-hidden=${this.open ? 'false' : 'true'}
      >
        <slot></slot>
      </div>
    `;
  }
}
