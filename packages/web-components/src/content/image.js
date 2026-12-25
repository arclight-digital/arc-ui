import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, oneOf } from '../shared/props.js';
import { hydrateImages } from '../shared/hydrate-images.js';
import { sanitizeUrl } from '../shared/sanitize-markup.js';

/**
 * Enhanced image component with shimmer loading skeleton, smooth fade-in transition, error
 * fallback, and aspect ratio presets.
 *
 * @tag arc-image
 * @status stable
 * @prop {string} src - Image source URL.
 * @prop {string} alt - Alt text for the image. Used as the accessible description.
 * @prop {'' | '1/1' | '4/3' | '16/9' | '21/9' | '3/4' | '9/16'} aspect - Constrains the container
 *   to a fixed aspect ratio, preventing layout shift during loading. Empty (the default)
 *   leaves the container unconstrained; an unrecognised ratio falls back to it.
 * @prop {'cover' | 'contain' | 'fill' | 'none' | 'scale-down'} fit - CSS object-fit mode controlling how the image fills its container.
 * @prop {'lazy' | 'eager'} loading - Native loading strategy. Lazy defers off-screen images until they approach the viewport.
 * @prop {string} fallback - URL of a fallback image to display if the primary `src` fails to load.
 * @fires {CustomEvent<void>} arc-load - Fired when the image successfully loads.
 * @fires {CustomEvent<void>} arc-error - Fired when the image fails to load.
 * @slot none
 * @csspart base - The root element.
 * @csspart wrapper
 * @csspart fallback
 * @csspart image
 */
export class ArcImage extends DeclaredPropsMixin(LitElement) {
  static properties = {
    src: { type: String },
    alt: { type: String },
    aspect: oneOf(['', '1/1', '4/3', '16/9', '21/9', '3/4', '9/16']),
    fit: oneOf(['cover', 'contain', 'fill', 'none', 'scale-down']),
    loading: oneOf(['lazy', 'eager'], { reflect: false }),
    fallback: { type: String },
    _state: { state: true },
    _fallbackFailed: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
        overflow: hidden;
        position: relative;
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
      }

      .image-wrapper {
        position: relative;
        width: 100%;
        overflow: hidden;
        border-radius: inherit;
      }

      /* Aspect ratios */
      :host([aspect="1/1"]) .image-wrapper { aspect-ratio: 1/1; }
      :host([aspect="4/3"]) .image-wrapper { aspect-ratio: 4/3; }
      :host([aspect="16/9"]) .image-wrapper { aspect-ratio: 16/9; }
      :host([aspect="21/9"]) .image-wrapper { aspect-ratio: 21/9; }
      :host([aspect="3/4"]) .image-wrapper { aspect-ratio: 3/4; }
      :host([aspect="9/16"]) .image-wrapper { aspect-ratio: 9/16; }

      img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
        opacity: 0;
        transition: opacity var(--transition-slow);
      }

      :host([fit="contain"]) img { object-fit: contain; }
      :host([fit="fill"]) img { object-fit: fill; }
      :host([fit="none"]) img { object-fit: none; }
      :host([fit="scale-down"]) img { object-fit: scale-down; }

      img.loaded { opacity: 1; }

      /* Shimmer skeleton */
      .shimmer {
        position: absolute;
        inset: 0;
        background: linear-gradient(
          90deg,
          var(--surface-overlay) 25%,
          var(--border-subtle) 37%,
          var(--surface-overlay) 63%
        );
        background-size: 200% 100%;
        animation: image-shimmer 1.8s ease-in-out infinite;
        transition: opacity var(--transition-slow);
      }

      .shimmer--hidden { opacity: 0; pointer-events: none; }

      @keyframes image-shimmer {
        0%   { background-position: -200% 0; }
        100% { background-position: 200% 0; }
      }

      /* Error fallback */
      .fallback {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--surface-overlay);
        color: var(--text-muted);
        font-family: var(--font-body);
        font-size: var(--_text-sm);
      }

      /* Without an explicit aspect ratio, unmounting the <img> on error would
         collapse an absolute-only wrapper to 0px height. */
      :host(:not([aspect="1/1"]):not([aspect="4/3"]):not([aspect="16/9"]):not([aspect="21/9"]):not([aspect="3/4"]):not([aspect="9/16"])) .fallback {
        position: relative;
        min-height: 120px;
      }

      .fallback__img {
        object-fit: contain;
        max-width: 100%;
        max-height: 100%;
      }

      .fallback__icon {
        width: 32px;
        height: 32px;
        opacity: 0.4;
      }

      @media (prefers-reduced-motion: reduce) {
        .shimmer { animation: none; }
        img { transition: none; }
      }
    `,
  ];

  constructor() {
    super();
    this.src = '';
    this.alt = '';
    this.fallback = '';
    this._state = 'loading'; // loading | loaded | error
    this._fallbackFailed = false;
  }

  connectedCallback() {
    // Before super: ReactiveElement creates shadowRoot there, so checking
    // beforehand distinguishes parser-attached DSD from client-created mounts.
    hydrateImages(this);
    super.connectedCallback();
  }

  willUpdate(changed) {
    if (changed.has('src')) {
      this._state = 'loading';
      this._fallbackFailed = false;
    } else if (changed.has('fallback')) {
      this._fallbackFailed = false;
    }
  }

  _onLoad() {
    this._state = 'loaded';
    this.dispatchEvent(
      new CustomEvent('arc-load', {
        bubbles: true,
        composed: true,
      }),
    );
  }

  _onError() {
    this._state = 'error';
    this.dispatchEvent(
      new CustomEvent('arc-error', {
        bubbles: true,
        composed: true,
      }),
    );
  }

  _onFallbackError() {
    this._fallbackFailed = true;
  }

  render() {
    const safeSrc = sanitizeUrl(this.src, { allowDataImage: true, allowBlob: true });
    const safeFallback =
      !this._fallbackFailed && this.fallback
        ? sanitizeUrl(this.fallback, { allowDataImage: true, allowBlob: true })
        : '';

    return html`
      <div class="image-wrapper" part="base wrapper">
        ${
          this._state === 'error'
            ? html`
            <div class="fallback" part="fallback">
              ${
                safeFallback
                  ? html`<img src=${safeFallback} alt=${this.alt} class="loaded fallback__img" @error=${this._onFallbackError} />`
                  : html`<svg class="fallback__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></svg>`
              }
            </div>
          `
            : nothing
        }
        <div class="shimmer ${this._state !== 'loading' || !safeSrc ? 'shimmer--hidden' : ''}" aria-hidden="true"></div>
        ${
          this._state !== 'error' && safeSrc
            ? html`
            <img
              src=${safeSrc}
              alt=${this.alt}
              loading=${this.loading}
              class=${this._state === 'loaded' ? 'loaded' : ''}
              @load=${this._onLoad}
              @error=${this._onError}
              part="image"
            />`
            : nothing
        }
      </div>
    `;
  }
}
