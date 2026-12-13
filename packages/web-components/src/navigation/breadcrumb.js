import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';

/**
 * Wayfinding navigation trail that shows the user their current location within a hierarchical
 * page structure, with separator icons and current-page indication.
 *
 * @tag arc-breadcrumb
 * @status stable
 * @child arc-breadcrumb-item
 * @requires arc-breadcrumb-item
 * @prop {string} separator - Character used as the separator between breadcrumb items. Common options: '/', '>', '•'.
 * @prop {string} label - Accessible name for the breadcrumb `<nav>` landmark. Defaults to `"Breadcrumb"`.
 * @fires {CustomEvent<{ href: string }>} arc-navigate - Fired when a breadcrumb item is clicked. Cancelable: `preventDefault()` stops native link navigation.
 * @slot - `arc-breadcrumb-item` elements. Read as data: the component renders its own copy of each, and the elements you author stay hidden. Target the rendered copy, by role and text, in tests.
 * @csspart base - The root element.
 * @csspart breadcrumb
 * @csspart current
 * @csspart link
 * @csspart separator
 */
export class ArcBreadcrumb extends LitElement {
  static properties = {
    separator: { type: String },
    label: { type: String },
    _items: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }

      .breadcrumb {
        display: flex;
        align-items: center;
        gap: var(--space-xs);
        font-family: var(--font-label);
        font-size: var(--_text-xs);
        font-weight: var(--font-label-weight, 600);
        letter-spacing: var(--label-spacing);
        text-transform: uppercase;
        flex-wrap: wrap;
      }

      .breadcrumb__list {
        display: contents;
        list-style: none;
        margin: 0;
        padding: 0;
      }

      .breadcrumb__item {
        display: inline-flex;
        align-items: center;
        gap: var(--space-xs);
      }

      .breadcrumb__link {
        color: var(--text-muted);
        text-decoration: none;
        transition: all var(--transition-fast);
        background: none;
        border: none;
        padding: 2px 6px;
        cursor: pointer;
        font: inherit;
        font-size: inherit;
        min-height: var(--touch-min);
        display: inline-flex;
        align-items: center;
        border-radius: var(--radius-xs);
      }

      .breadcrumb__link:hover {
        color: var(--text-primary);
        background: rgba(var(--interactive-rgb), 0.06);
        box-shadow: 0 0 8px rgba(var(--interactive-rgb), 0.08);
      }

      .breadcrumb__link:active {
        transform: scale(0.95);
      }

      .breadcrumb__link:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus-ring);
        border-radius: var(--radius-xs);
      }

      .breadcrumb__current {
        /* Emphasis is the color lift alone. This trail is one label-context
           run, and the weight override it used to carry was a body-context
           token; the label face is not guaranteed to load at that weight, so
           the browser's nearest-match rendered the current page *lighter*
           than its links (500 → 400 while the links sat on 600), which read
           as a different font entirely. */
        color: var(--text-primary);
        padding: var(--touch-pad) var(--space-xs);
        display: inline-flex;
        align-items: center;
        min-height: var(--touch-min);
      }

      .breadcrumb__separator {
        color: var(--text-ghost);
        font-size: var(--_text-sm);
        user-select: none;
      }

      .breadcrumb__slot-host { display: none; }
    `,
  ];

  /** @internal Read on the server too; see ssr.js. */
  static slotReaders = { '': '_onSlotChange' };

  constructor() {
    super();
    this.separator = '/';
    this.label = 'Breadcrumb';
    this._items = [];
  }

  _onSlotChange(e) {
    this._items = e.target
      .assignedElements({ flatten: true })
      .filter((el) => el.tagName === 'ARC-BREADCRUMB-ITEM');
  }

  _handleClick(e, href) {
    const allowed = this.dispatchEvent(
      new CustomEvent('arc-navigate', {
        detail: { href },
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    if (!allowed) {
      e.preventDefault();
    }
  }

  /** The slotchange DSD swallows: see shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    return html`
      <div class="breadcrumb__slot-host">
        <slot @slotchange=${this._onSlotChange}></slot>
      </div>
      <nav class="breadcrumb" aria-label=${this.label} part="base breadcrumb">
        <ol class="breadcrumb__list">
          ${this._items.map((item, i) => {
            const isLast = i === this._items.length - 1;
            return html`
              <li class="breadcrumb__item">
                ${
                  isLast
                    ? html`<span class="breadcrumb__current" aria-current="page" part="current">${item.label}</span>`
                    : html`
                      ${
                        item.resolvedHref
                          ? html`<a class="breadcrumb__link" href=${item.resolvedHref} @click=${(e) => this._handleClick(e, item.resolvedHref)} part="link">${item.label}</a>`
                          : html`<button type="button" class="breadcrumb__link" @click=${(e) => this._handleClick(e, item.resolvedHref)} part="link">${item.label}</button>`
                      }
                      <span class="breadcrumb__separator" aria-hidden="true" part="separator">${this.separator}</span>
                    `
                }
              </li>
            `;
          })}
        </ol>
      </nav>
    `;
  }
}
