import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { cardHoverStyles } from '../card-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { sanitizeUrl } from '../shared/sanitize-markup.js';

/**
 * Card with icon, heading, description, and animated hover effects.
 *
 * @tag arc-feature-card
 * @arc-group marketing
 * @status stable
 * @prop {string} icon - Icon text or emoji displayed in the icon box
 * @prop {string} heading - Card title
 * @prop {string} description - Card body text
 * @prop {string} href - Makes the card a link
 * @prop {string} action - Action label (e.g. "Learn more") shown at the bottom of the card when href is set. Hidden when empty or when no href is provided.
 * @slot icon
 * @csspart base - The root element.
 * @csspart inner
 * @csspart icon
 * @csspart title
 * @csspart description
 * @csspart action
 * @csspart card
 */
export class ArcFeatureCard extends LitElement {
  static properties = {
    icon: { type: String },
    heading: { type: String },
    description: { type: String },
    href: { type: String },
    action: { type: String, reflect: true },
    _hasIcon: { state: true },
  };

  static styles = [
    tokenStyles,
    cardHoverStyles,
    css`
      :host {
        display: block;
        height: 100%;
        --lobe-rgb: var(--accent-primary-rgb);
      }

      .card { height: 100%; }

      /* Suppress hover chrome on static (non-link) feature cards so users are not
         misled into expecting click navigation. */
      div.card:hover {
        background: var(--border-subtle);
      }

      div.card:hover .card__inner {
        box-shadow: none;
      }

      .card__inner {
        padding: var(--space-lg);
        gap: var(--space-md);
        z-index: 1;
      }

      .card__icon {
        width: 44px;
        height: 44px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: var(--radius-md);
        background: var(--accent-primary-subtle);
        border: 1px solid var(--accent-primary-border);
        color: var(--accent-primary);
        font-size: 20px; /* icon size, not text */
        transition: box-shadow var(--transition-slow), border-color var(--transition-slow), transform var(--transition-slow);
      }

      .card__icon[hidden] {
        display: none;
      }

      a.card:hover .card__icon {
        border-color: rgba(var(--accent-primary-rgb),0.3);
        box-shadow: 0 0 20px var(--accent-primary-glow), 0 0 6px var(--accent-primary-border);
        transform: translateY(-2px);
      }

      .card__title {
        font-size: var(--body-size);
        font-weight: var(--font-label-weight, 600);
        color: var(--text-primary);
        transition: color var(--transition-slow);
        margin: 0;
      }

      a.card:hover .card__title { color: var(--text-primary); }

      .card__desc {
        color: var(--text-secondary);
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        line-height: var(--body-lh);
        flex: 1;
        margin: 0;
      }

      .card__action {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-family: var(--font-label);
        font-size: var(--_text-xs);
        font-weight: var(--font-label-weight, 600);
        letter-spacing: var(--label-spacing);
        text-transform: uppercase;
        color: var(--text-ghost);
        transition: color var(--transition-fast), gap var(--transition-fast);
      }

      a.card:hover .card__action {
        color: var(--accent-primary);
        gap: 10px;
      }

      .card__action-arrow {
        display: inline-block;
        width: 14px;
        height: 14px;
        transition: transform var(--transition-fast);
      }

      a.card:hover .card__action-arrow {
        transform: translateX(2px);
      }

      .card__rule {
        width: 32px;
        height: 1px;
        background: var(--lobe-start);
        opacity: 0;
        transition: opacity var(--transition-slow), width var(--transition-slow);
      }

      a.card:hover .card__rule { opacity: 0.5; width: 48px; }

      @media (max-width: 768px) { /* --breakpoint-md */
        .card__inner { padding: var(--space-md); }
      }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { icon: '_onIconSlot' };

  constructor() {
    super();
    this.icon = '';
    this.heading = '';
    this.description = '';
    this.href = '';
    this.action = '';
    this._hasIcon = false;
  }

  _onIconSlot(e) {
    this._hasIcon = e.target
      .assignedNodes({ flatten: true })
      .some((n) => n.nodeType === 1 || (n.nodeType === 3 && n.textContent.trim().length > 0));
  }

  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    const showIcon = Boolean(this.icon) || this._hasIcon;
    const inner = html`
      <div class="card__inner" part="inner">
        <div class="card__icon" part="icon" aria-hidden="true" ?hidden=${!showIcon}>
          <slot name="icon" @slotchange=${this._onIconSlot}>${this.icon}</slot>
        </div>
        ${this.heading ? html`<h3 class="card__title" part="title">${this.heading}</h3>` : nothing}
        ${this.description ? html`<p class="card__desc" part="description">${this.description}</p>` : nothing}
        ${
          this.action && this.href
            ? html`
          <span class="card__action" part="action">
            ${this.action}
            <svg class="card__action-arrow" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </span>
        `
            : nothing
        }
        ${this.href ? html`<span class="card__rule" aria-hidden="true"></span>` : nothing}
      </div>
    `;

    if (this.href) {
      const safeHref = sanitizeUrl(this.href);
      return html`<a class="card" href=${safeHref || nothing} part="base card">${inner}</a>`;
    }
    return html`<div class="card" part="base card">${inner}</div>`;
  }
}
