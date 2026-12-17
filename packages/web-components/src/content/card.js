import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { cardHoverStyles } from '../card-styles.js';
import { isLoneSlottedAnchor } from '../shared/anchor-adoption.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, flag, oneOf } from '../shared/props.js';
import { sanitizeUrl } from '../shared/sanitize-markup.js';

/**
 * Content container with subtle border styling and hover effects. Links the entire card surface
 * when an href is provided, making the whole card one clickable area with an animated gradient border.
 *
 * @tag arc-card
 * @status stable
 * @prop {string} href - When set, renders the card as an anchor element, making the entire card surface a clickable link. On hover, the border transitions to a blue-to-violet gradient and the inner surface gains a lift shadow.
 * @prop {'none' | 'sm' | 'md' | 'lg'} padding - Controls internal spacing. Options: 'none', 'sm', 'md', 'lg'.
 * @prop {boolean} interactive - Enables hover effects for clickable cards that trigger JS instead of navigating via href.
 * @slot - Default content. Wrapping the content in a single `<a>` adopts it as the card's link. This is the recommended form for cards that must work before hydration or without JavaScript. The anchor fills the padded surface; the `footer` slot stays outside it so footer actions remain separately clickable.
 * @slot footer
 * @csspart base - The root element.
 * @csspart body
 * @csspart footer
 * @csspart card
 * @csspart inner
 */
export class ArcCard extends DeclaredPropsMixin(LitElement) {
  static properties = {
    href: { type: String },
    padding: oneOf(['none', 'sm', 'md', 'lg'], { default: 'md' }),
    interactive: flag(false),
    _hasFooter: { state: true },
    _slottedAnchor: { state: true },
  };

  static styles = [
    tokenStyles,
    cardHoverStyles,
    css`
      :host { display: block; }

      .card { height: 100%; }

      /* Suppress hover effect when the card isn't actually actionable.
         card--linked opts back in for the anchor-adoption form, where a slotted
         <a> supplies the destination instead of the href attribute. */
      :host(:not([href]):not([interactive])) .card:not(.card--linked):hover {
        background: var(--border-subtle);
      }
      :host(:not([href]):not([interactive])) .card:not(.card--linked):hover .card__inner {
        box-shadow: none;
      }

      /* Anchor-adoption form: the slotted <a> fills the content box, so the
         padded surface is the click target; see shared/anchor-adoption.js.
         It stays inside .card__inner rather than replacing .card, which keeps
         the 1px gradient-border trick in card-styles.js intact. */
      .card-slot::slotted(a) {
        display: flex;
        flex-direction: column;
        flex: 1;
        text-decoration: none;
        color: inherit;
      }
      .card-slot::slotted(a:focus-visible) {
        outline: 2px solid transparent;
        outline-offset: 2px;
        box-shadow: var(--interactive-focus);
        border-radius: var(--radius-md);
      }

      :host([interactive]) .card { cursor: pointer; }

      .card__inner {
        padding: var(--space-lg);
      }

      /* Padding variants */
      :host([padding="none"]) .card__inner { padding: 0; }
      :host([padding="sm"]) .card__inner { padding: var(--space-sm); }
      :host([padding="lg"]) .card__inner { padding: var(--space-xl); }

      .card__body {
        flex: 1;
      }

      .card__footer {
        margin-top: var(--space-md);
        position: relative;
      }

      .card__footer::before {
        content: '';
        position: absolute;
        top: calc(-1 * var(--space-md) / 2);
        inset-inline-start: var(--space-md);
        inset-inline-end: var(--space-md);
        height: 1px;
        background: var(--divider-glow);
        opacity: 0.5;
      }

      .card__footer--empty {
        display: none;
      }

      .card__footer--empty::before {
        display: none;
      }

      @media (max-width: 768px) { /* --breakpoint-md */
        .card__inner { padding: var(--space-lg) var(--space-md); }
      }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_onDefaultSlotChange', footer: '_onFooterSlotChange' };

  constructor() {
    super();
    this.href = '';
    this._slottedAnchor = false;
    this._hasFooter = false;
  }

  _onFooterSlotChange(e) {
    this._hasFooter = e.target.assignedNodes({ flatten: true }).length > 0;
  }

  _onDefaultSlotChange(e) {
    this._slottedAnchor = isLoneSlottedAnchor(e.target);
  }

  /** The slotchange DSD swallows. See shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    const content = html`
      <div class="card__body" part="body">
        <slot class="card-slot" @slotchange=${this._onDefaultSlotChange}></slot>
      </div>
      <div class="card__footer ${this._hasFooter ? '' : 'card__footer--empty'}" part="footer">
        <slot name="footer" @slotchange=${this._onFooterSlotChange}></slot>
      </div>
    `;

    // An explicit href always wins (established API, unchanged behavior).
    if (this.href) {
      const safeHref = sanitizeUrl(this.href);
      return html`<a class="card" href=${safeHref || nothing} part="base card"><div class="card__inner" part="inner">${content}</div></a>`;
    }
    // The footer stays outside the adopted anchor, so footer actions remain
    // separately clickable rather than nesting inside the card link.
    const classes = `card${this._slottedAnchor ? ' card--linked' : ''}`;
    return html`<div class=${classes} part="base card"><div class="card__inner" part="inner">${content}</div></div>`;
  }
}
