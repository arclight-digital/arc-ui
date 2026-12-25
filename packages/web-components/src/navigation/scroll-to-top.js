import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, flag, oneOf } from '../shared/props.js';
import { sanitizeCssValue } from '../shared/sanitize-markup.js';

/**
 * Floating button that appears after scrolling and smoothly returns the user to the top of the
 * page.
 *
 * @tag arc-scroll-to-top
 * @status stable
 * @prop {number} threshold - Scroll distance in pixels before the button becomes visible.
 * @prop {boolean} smooth - Use smooth scrolling animation. Falls back to instant when prefers-reduced-motion is set.
 * @prop {'bottom-right' | 'bottom-left'} position - Corner placement.
 * @prop {string} offset - Distance from viewport edges. Accepts any CSS length value.
 * @prop {string} label - Accessible label for the scroll-to-top button.
 * @slot none
 * @csspart base - The root element.
 * @csspart button
 */
export class ArcScrollToTop extends DeclaredPropsMixin(LitElement) {
  static properties = {
    threshold: { type: Number },
    smooth: flag(true, { negative: 'no-smooth' }),
    position: oneOf(['bottom-right', 'bottom-left']),
    offset: { type: String },
    label: { type: String },
    _visible: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }

      .scroll-to-top {
        position: fixed;
        z-index: var(--z-dropdown);
        display: flex;
        align-items: center;
        justify-content: center;
        width: 40px;
        height: 40px;
        padding: 0;
        border: 1px solid color-mix(in srgb, var(--border-subtle) calc(var(--_sq-ctrl-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-control) * var(--_sq-ctrl-br, 1));
        corner-shape: var(--control-corner-shape, round);
        clip-path: var(--_sq-ctrl-clip, none);
        background: var(--surface-overlay);
        box-shadow: var(--shadow-md);
        color: var(--text-muted);
        cursor: pointer;
        opacity: 0;
        visibility: hidden;
        transform: translateY(12px);
        pointer-events: none;
        transition:
          opacity var(--duration-fast) var(--ease-in),
          transform var(--duration-fast) var(--ease-in),
          visibility 0s linear var(--duration-fast),
          background var(--transition-fast),
          border-color var(--transition-fast),
          color var(--transition-fast),
          box-shadow var(--transition-fast);
      }

      .scroll-to-top::after {
        content: '';
        display: var(--_sq-ctrl-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--border-subtle);
        clip-path: var(--_sq-ctrl-ring, none);
      }

      .scroll-to-top.visible {
        opacity: 1;
        visibility: visible;
        transform: translateY(0);
        pointer-events: auto;
        transition:
          opacity var(--duration-base) var(--ease-out),
          transform var(--duration-base) var(--ease-out),
          visibility 0s,
          background var(--transition-fast),
          border-color var(--transition-fast),
          color var(--transition-fast),
          box-shadow var(--transition-fast);
      }

      .scroll-to-top:hover {
        background: var(--accent-primary-subtle);
        box-shadow: var(--glow-sm);
        color: var(--interactive);
      }

      .scroll-to-top:active {
        transform: scale(0.95);
      }

      .scroll-to-top.visible:active {
        transform: scale(0.95);
      }

      .scroll-to-top:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
      }

      .scroll-to-top svg {
        width: 18px;
        height: 18px;
        fill: none;
        stroke: currentColor;
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
      }

      /* Position variants */
      :host(:not([position="bottom-left"])) .scroll-to-top,
      :host([position="bottom-right"]) .scroll-to-top {
        bottom: var(--_offset);
        inset-inline-end: var(--_offset);
      }

      :host([position="bottom-left"]) .scroll-to-top {
        bottom: var(--_offset);
        inset-inline-start: var(--_offset);
      }

      @media (prefers-reduced-motion: reduce) {
        .scroll-to-top {
          transition: none;
        }
      }
    `,
  ];

  constructor() {
    super();
    this.threshold = 300;
    this.offset = 'var(--space-lg)';
    this.label = 'Scroll to top';
    this._visible = false;
    this._onScroll = this._onScroll.bind(this);
    this._rafId = null;
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('scroll', this._onScroll, { passive: true });
    // Check initial scroll position
    this._checkScroll();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('scroll', this._onScroll);
    if (this._rafId) cancelAnimationFrame(this._rafId);
    this._rafId = null;
  }

  _onScroll() {
    if (this._rafId) return;
    this._rafId = requestAnimationFrame(() => {
      this._rafId = null;
      this._checkScroll();
    });
  }

  _checkScroll() {
    this._visible = window.scrollY > this.threshold;
  }

  _scrollToTop() {
    const prefersReducedMotion =
      globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const behavior = this.smooth && !prefersReducedMotion ? 'smooth' : 'instant';
    window.scrollTo({ top: 0, behavior });
  }

  render() {
    const safeOffset = sanitizeCssValue(this.offset) || 'var(--space-lg)';
    return html`
      <button
        type="button"
        class="scroll-to-top ${this._visible ? 'visible' : ''}"
        style="--_offset: ${safeOffset}"
        ?inert=${!this._visible}
        aria-hidden=${this._visible ? 'false' : 'true'}
        tabindex=${this._visible ? '0' : '-1'}
        @click=${this._scrollToTop}
        aria-label=${this.label}
        part="base button"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <polyline points="18 15 12 9 6 15"></polyline>
        </svg>
      </button>
    `;
  }
}
