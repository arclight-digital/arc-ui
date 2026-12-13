import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, flag } from '../shared/props.js';

/**
 * A disclosure widget with a clickable heading that toggles the visibility of its slotted content
 * using a smooth CSS grid animation.
 *
 * @tag arc-collapsible
 * @status stable
 * @prop {boolean} open - Controls whether the content is visible. Reflected as an attribute and toggleable by clicking the heading.
 * @prop {string} heading - Text displayed in the clickable trigger row. Also used as the ARIA label for the content region.
 * @fires {CustomEvent<{ open: boolean }>} arc-toggle - Fired when the collapsible expands or collapses
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart collapsible
 * @csspart trigger
 * @csspart heading
 * @csspart body
 */
export class ArcCollapsible extends DeclaredPropsMixin(LitElement) {
  static properties = {
    open: flag(false),
    heading: { type: String },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }

      .collapsible {
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-lg);
        background: var(--surface-raised);
        overflow: hidden;
      }

      .collapsible__trigger {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-md);
        width: 100%;
        padding: var(--space-md);
        cursor: pointer;
        font-family: var(--font-body);
        font-size: var(--body-size);
        font-weight: var(--font-label-weight, 600);
        color: var(--text-primary);
        background: none;
        border: none;
        text-align: start;
        transition: background var(--transition-fast);
      }

      .collapsible__trigger:hover {
        background: var(--surface-overlay);
      }

      .collapsible__trigger:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus-inset);
        background: var(--surface-overlay);
      }

      .collapsible__chevron {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: var(--text-muted);
        font-size: var(--_text-xs);
        flex-shrink: 0;
        transition: transform var(--transition-slow);
        transform: rotate(0deg);
      }

      :host([open]) .collapsible__chevron {
        transform: rotate(90deg);
      }

      .collapsible__content {
        display: grid;
        grid-template-rows: 0fr;
        visibility: hidden;
        transition:
          grid-template-rows var(--transition-slow),
          visibility 0s linear var(--transition-slow);
      }

      :host([open]) .collapsible__content {
        grid-template-rows: 1fr;
        visibility: visible;
        transition:
          grid-template-rows var(--transition-slow),
          visibility 0s;
      }

      .collapsible__body {
        overflow: hidden;
      }

      .collapsible__inner {
        padding: 0 var(--space-lg) var(--space-lg);
        color: var(--text-secondary);
        font-family: var(--font-body);
        font-size: var(--body-size);
        line-height: var(--body-lh);
      }

      @media (prefers-reduced-motion: reduce) {
        .collapsible__chevron,
        .collapsible__content { transition: none; }
      }
    `,
  ];

  constructor() {
    super();
    this.heading = '';
  }

  _toggle() {
    this.open = !this.open;
    this.dispatchEvent(
      new CustomEvent('arc-toggle', {
        detail: { open: this.open },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _handleKeydown(e) {
    if (e.repeat) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this._toggle();
    }
  }

  render() {
    return html`
      <div class="collapsible" part="base collapsible">
        <button
          type="button"
          class="collapsible__trigger"
          aria-expanded=${this.open ? 'true' : 'false'}
          aria-controls="content"
          @click=${this._toggle}
          @keydown=${this._handleKeydown}
          part="trigger"
        >
          <span part="heading">${this.heading}</span>
          <span class="collapsible__chevron" aria-hidden="true">&#9656;</span>
        </button>
        <div
          class="collapsible__content"
          id="content"
          role="region"
          aria-label=${this.heading || 'Collapsible content'}
          ?inert=${!this.open}
          aria-hidden=${this.open ? 'false' : 'true'}
        >
          <div class="collapsible__body">
            <div class="collapsible__inner" part="body">
              <slot></slot>
            </div>
          </div>
        </div>
      </div>
    `;
  }
}
