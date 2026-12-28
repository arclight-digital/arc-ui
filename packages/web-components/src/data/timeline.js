import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, int } from '../shared/props.js';

/**
 * Vertical timeline with dated events.
 *
 * @tag arc-timeline
 * @status stable
 * @child arc-timeline-item
 * @requires arc-timeline-item
 * @prop {number} headingLevel - ARIA heading level for each event title. Clamped to 1 or
 *   greater: `aria-level` below 1 is invalid and is dropped by assistive technology.
 * @prop {string} label - Accessible name for the timeline list.
 * @slot - `arc-timeline-item` elements. Read as data: the component renders its own copy of each, and the elements you author stay hidden. Target the rendered copy, by role and text, in tests.
 * @csspart base - The root element.
 * @csspart timeline
 * @csspart item
 * @csspart marker
 * @csspart dot
 * @csspart line
 * @csspart content
 * @csspart title
 * @csspart description
 * @csspart date
 */
export class ArcTimeline extends DeclaredPropsMixin(LitElement) {
  static properties = {
    headingLevel: int({ default: 3, min: 1, clamp: 'toRange', attribute: 'heading-level' }),
    label: { type: String },
    _items: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }

      .timeline {
        display: flex;
        flex-direction: column;
        gap: 0;
        padding: 0;
        margin: 0;
        list-style: none;
      }

      .timeline__item {
        display: flex;
        gap: var(--space-lg);
        position: relative;
        padding-bottom: var(--space-xl);
      }

      .timeline__item:last-child { padding-bottom: 0; }

      .timeline__marker {
        display: flex;
        flex-direction: column;
        align-items: center;
        flex-shrink: 0;
        width: 24px;
        position: relative;
      }

      .timeline__dot {
        width: 12px;
        height: 12px;
        border-radius: var(--radius-full);
        corner-shape: round;
        background: var(--accent-primary);
        border: 2px solid var(--surface-base);
        box-shadow:
          0 0 0 1px rgba(var(--accent-primary-rgb), 0.3),
          var(--glow-sm);
        flex-shrink: 0;
        z-index: 1;
        position: relative;
        transition: box-shadow var(--transition-fast), transform var(--transition-fast);
      }

      .timeline__item:hover .timeline__dot {
        box-shadow:
          0 0 0 2px rgba(var(--accent-primary-rgb), 0.4),
          0 0 14px rgba(var(--accent-primary-rgb), 0.4);
        transform: scale(1.2);
      }

      .timeline__line {
        position: absolute;
        top: 12px;
        bottom: calc(-1 * var(--space-xl));
        left: 50%;
        width: 1px;
        transform: translateX(-50%);
        background: linear-gradient(180deg, rgba(var(--accent-primary-rgb), 0.4), var(--border-default) 40%);
      }

      .timeline__item:last-child .timeline__line { display: none; }

      .timeline__content {
        flex: 1;
        min-width: 0;
        padding-top: 0;
      }

      .timeline__title {
        margin: 0;
        font-family: var(--font-label);
        font-size: var(--_text-xs);
        font-weight: var(--font-label-weight, 600);
        letter-spacing: var(--label-spacing);
        text-transform: uppercase;
        color: var(--text-primary);
        line-height: var(--ui-lh);
        transition: color var(--transition-fast);
      }

      .timeline__item:hover .timeline__title {
        color: var(--accent-primary);
      }

      .timeline__desc {
        margin: var(--space-sm) 0 0;
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        line-height: var(--body-lh);
        color: var(--text-muted);
      }

      .timeline__date {
        margin: var(--space-sm) 0 0;
        font-family: var(--font-label);
        font-size: var(--_text-xs);
        font-weight: var(--font-label-weight, 600);
        letter-spacing: var(--label-spacing);
        text-transform: uppercase;
        color: var(--text-ghost);
      }

      .timeline__slot-host { display: none; }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_onSlotChange' };

  constructor() {
    super();
    this.label = '';
    this._items = [];
  }

  _onSlotChange(e) {
    this._items = e.target
      .assignedElements({ flatten: true })
      .filter((el) => el.tagName === 'ARC-TIMELINE-ITEM');
  }

  /** The slotchange DSD swallows; see shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    return html`
      <div class="timeline__slot-host">
        <slot @slotchange=${this._onSlotChange}></slot>
      </div>
      <ol class="timeline" part="base timeline" role="list" aria-label=${this.label || nothing}>
        ${this._items.map(
          (item) => html`
            <li class="timeline__item" part="item">
              <div class="timeline__marker" part="marker">
                <span class="timeline__dot" part="dot"></span>
                <span class="timeline__line" part="line"></span>
              </div>
              <div class="timeline__content" part="content">
                ${
                  item.heading
                    ? html`<div class="timeline__title" part="title" role="heading" aria-level=${this.headingLevel}>${item.heading}</div>`
                    : ''
                }
                ${
                  item.description
                    ? html`<p class="timeline__desc" part="description">${item.description}</p>`
                    : ''
                }
                ${
                  item.date
                    ? html`<time class="timeline__date" part="date">${item.date}</time>`
                    : ''
                }
              </div>
            </li>
          `,
        )}
      </ol>
    `;
  }
}
