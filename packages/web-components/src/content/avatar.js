import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, oneOf } from '../shared/props.js';
import { hydrateImages } from '../shared/hydrate-images.js';
import { sanitizeUrl } from '../shared/sanitize-markup.js';

/**
 * User avatar with image or initials fallback.
 *
 * @tag arc-avatar
 * @status stable
 * @prop {string} src - Image URL for the avatar. When provided, renders an `<img>` element. When empty, displays initials derived from the `name` prop.
 * @prop {string} name - User name used to generate initials (first letter, uppercased) and as the `alt` text / `aria-label` for the avatar.
 * @prop {'sm' | 'md' | 'lg'} size - Controls avatar dimensions: `sm` (32px), `md` (40px), `lg` (56px).
 * @prop {'' | 'online' | 'offline' | 'busy' | 'away'} status - Shows a status indicator dot.
 *   Empty (the default) shows none. An unrecognised value falls back to empty rather than
 *   rendering an uncoloured dot that screen readers announce by its bogus name.
 * @prop {'circle' | 'square' | 'rounded'} shape - Controls the avatar shape. Options: 'circle', 'square', 'rounded'.
 * @slot none
 * @csspart base - The root element.
 * @csspart img
 * @csspart initials
 * @csspart avatar
 * @csspart status
 */
export class ArcAvatar extends DeclaredPropsMixin(LitElement) {
  static properties = {
    src: { type: String },
    name: { type: String, reflect: true },
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),
    shape: oneOf(['circle', 'square', 'rounded']),
    status: oneOf(['', 'online', 'offline', 'busy', 'away']),
    _imgState: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: inline-flex; position: relative; }

      .avatar {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        --_bdr: var(--border-default);
        border-radius: var(--radius-full);
        corner-shape: round;
        border: 1px solid var(--border-default);
        overflow: hidden;
        background: var(--surface-overlay);
        transition: border-color var(--transition-base), box-shadow var(--transition-base), transform var(--transition-base);
        position: relative;
      }

      .avatar:hover {
        --_bdr: var(--border-bright);
        border-color: var(--border-bright);
        box-shadow: var(--interactive-hover);
        transform: scale(1.05);
      }

      :host([size="sm"]) .avatar { width: 32px; height: 32px; }
      :host([size="md"]) .avatar { width: 40px; height: 40px; }
      :host([size="lg"]) .avatar { width: 56px; height: 56px; }

      /* Visible from the start and painted over the shimmer: while it loads
         it has no pixels and the shimmer shows through; once it arrives it
         covers it, script or no script. It used to wait at opacity 0 for the
         load event, so a server-rendered avatar showed only the shimmer until
         JavaScript ran, even for a photo already in the cache. */
      .avatar__img {
        position: relative;
        width: 100%;
        height: 100%;
        object-fit: cover;
        border-radius: var(--radius-full);
        corner-shape: round;
      }

      .avatar__shimmer {
        position: absolute;
        inset: 0;
        background: linear-gradient(
          90deg,
          var(--surface-overlay) 25%,
          var(--border-subtle) 37%,
          var(--surface-overlay) 63%
        );
        background-size: 200% 100%;
        animation: avatar-shimmer 1.8s ease-in-out infinite;
        border-radius: inherit;
        transition: opacity var(--transition-slow);
      }

      .avatar__shimmer--hidden { opacity: 0; pointer-events: none; }

      @keyframes avatar-shimmer {
        0%   { background-position: -200% 0; }
        100% { background-position: 200% 0; }
      }

      @keyframes avatar-pulse {
        0%, 100% { opacity: 1; }
        50%      { opacity: 0.7; }
      }

      .avatar__initials {
        font-family: var(--font-label);
        font-weight: var(--font-label-weight, 600);
        color: var(--text-primary);
        text-transform: uppercase;
        user-select: none;
      }

      /* Shape variants */
      :host([shape="square"]) .avatar,
      :host([shape="rounded"]) .avatar {
        corner-shape: var(--corner-shape, round);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        overflow: var(--_sq-overflow, hidden);
      }
      :host([shape="square"]) .avatar::after,
      :host([shape="rounded"]) .avatar::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--_bdr);
        transition: background var(--transition-base);
      }
      :host([shape="square"]) .avatar,
      :host([shape="square"]) .avatar__img { border-radius: calc(var(--radius-md) * var(--_sq-br, 1)); clip-path: var(--_sq-clip-md, none); corner-shape: var(--corner-shape, round); }
      :host([shape="square"]) .avatar::after { clip-path: var(--_sq-ring-md, none); }
      :host([shape="rounded"]) .avatar,
      :host([shape="rounded"]) .avatar__img { border-radius: calc(var(--radius-lg) * var(--_sq-br, 1)); clip-path: var(--_sq-clip-lg, none); corner-shape: var(--corner-shape, round); }
      :host([shape="rounded"]) .avatar::after { clip-path: var(--_sq-ring-lg, none); }

      :host([size="sm"]) .avatar__initials { font-size: var(--_text-xs); }
      :host([size="md"]) .avatar__initials { font-size: var(--_text-sm); }
      :host([size="lg"]) .avatar__initials { font-size: var(--_text-lg); }

      /* Status indicator */
      .avatar__status {
        position: absolute;
        bottom: 0;
        inset-inline-end: 0;
        width: 10px;
        height: 10px;
        border-radius: var(--radius-full);
        corner-shape: round;
        border: 2px solid var(--surface-base);
        box-sizing: border-box;
      }

      :host([size="sm"]) .avatar__status { width: 8px; height: 8px; }
      :host([size="lg"]) .avatar__status { width: 14px; height: 14px; border-width: 3px; }

      :host([status="online"]) .avatar__status {
        background: var(--color-success);
        animation: avatar-pulse 2s ease-in-out infinite;
      }
      :host([status="offline"]) .avatar__status { background: var(--text-ghost); }
      :host([status="busy"]) .avatar__status { background: var(--color-error); }
      :host([status="away"]) .avatar__status { background: var(--color-warning); }

      @media (prefers-reduced-motion: reduce) {
        .avatar__shimmer { animation: none; }
        .avatar__img { transition: none; }
        .avatar { transition: border-color var(--transition-base), box-shadow var(--transition-base); }
        .avatar:hover { transform: none; }
        :host([status="online"]) .avatar__status { animation: none; }
      }
    `,
  ];

  constructor() {
    super();
    this.src = '';
    this.name = '';
    this._imgState = 'loading';
  }

  connectedCallback() {
    // Before super: distinguishes parser-attached DSD from client-created mounts.
    hydrateImages(this);
    super.connectedCallback();
  }

  updated(changed) {
    if (changed.has('src') && this.src) {
      this._imgState = 'loading';
    }
  }

  /** @private */
  _getInitials() {
    return this.name ? this.name.charAt(0).toUpperCase() : '?';
  }

  _onImgLoad() {
    this._imgState = 'loaded';
  }

  _onImgError() {
    this._imgState = 'error';
  }

  render() {
    const safeSrc = sanitizeUrl(this.src, { allowDataImage: true, allowBlob: true });
    const showImg = safeSrc && this._imgState !== 'error';

    const content = showImg
      ? html`
        <div class="avatar__shimmer ${this._imgState === 'loaded' ? 'avatar__shimmer--hidden' : ''}" aria-hidden="true"></div>
        <img
          class="avatar__img ${this._imgState === 'loaded' ? 'loaded' : ''}"
          part="img"
          src=${safeSrc}
          alt=${this.name || 'Avatar'}
          @load=${this._onImgLoad}
          @error=${this._onImgError}
        />`
      : html`<span class="avatar__initials" part="initials">${this._getInitials()}</span>`;

    return html`
      <div class="avatar" part="base avatar" role="img" aria-label=${this.name || 'Avatar'}>
        ${content}
      </div>
      ${
        /* role="img" is what makes the label reachable: aria-label on a bare
            span is prohibited and silently dropped, so the status dot carried
            a name no assistive technology could read. */ ''
      }
      ${this.status ? html`<span class="avatar__status" part="status" role="img" aria-label=${this.status}></span>` : ''}
    `;
  }
}
