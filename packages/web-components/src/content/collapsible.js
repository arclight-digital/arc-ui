import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, flag, oneOf } from '../shared/props.js';

/**
 * A disclosure widget with a clickable heading that toggles the visibility of its slotted content
 * using a symmetric CSS grid and fade animation.
 *
 * @tag arc-collapsible
 * @status stable
 * @prop {boolean} open - Controls whether the content is visible. Reflected as an attribute and toggleable by clicking the heading.
 * @prop {string} heading - Text displayed in the clickable trigger row. Also used as the ARIA label for the content region.
 * @prop {boolean} disabled - Disables toggling and dims the disclosure row.
 * @prop {'default' | 'ghost'} variant - Visual surface treatment. Default renders a bordered raised container; ghost renders a flush inline disclosure.
 * @fires {CustomEvent<{ open: boolean }>} arc-toggle - Fired when the collapsible expands or collapses
 * @slot - Default content.
 * @slot meta - Optional trailing metadata (such as a count, badge, or status) placed beside the chevron.
 * @csspart base - The root element.
 * @csspart collapsible
 * @csspart trigger
 * @csspart heading
 * @csspart meta
 * @csspart chevron
 * @csspart body
 */
export class ArcCollapsible extends DeclaredPropsMixin(LitElement) {
  static properties = {
    open: flag(false, { blockedBy: 'disabled' }),
    heading: { type: String },
    disabled: flag(false),
    variant: oneOf(['default', 'ghost']),
    _hasMeta: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }

      .collapsible {
        position: relative;
        --_bdr: var(--border-subtle);
        border: 1px solid color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-lg) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-lg, none);
        background: var(--surface-raised);
        overflow: var(--_sq-overflow, hidden);
        transition:
          border-color var(--transition-fast),
          box-shadow var(--transition-fast);
      }

      .collapsible::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--_bdr);
        clip-path: var(--_sq-ring-lg, none);
        transition: background var(--transition-fast);
      }

      :host(:not([disabled])) .collapsible:hover,
      :host([open]:not([disabled])) .collapsible {
        --_bdr: var(--border-default);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
      }

      :host([variant="ghost"]) .collapsible {
        border: none;
        border-bottom: 1px solid var(--border-subtle);
        border-radius: 0;
        clip-path: none;
        background: transparent;
      }

      :host([variant="ghost"]) .collapsible::after {
        display: none;
      }

      :host([variant="ghost"]:not([disabled])) .collapsible:hover,
      :host([variant="ghost"][open]:not([disabled])) .collapsible {
        border-color: var(--border-default);
      }

      :host([disabled]) .collapsible {
        opacity: 0.5;
      }

      .collapsible__trigger {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-md);
        width: 100%;
        min-height: var(--touch-min);
        padding: var(--space-md) var(--space-lg);
        cursor: pointer;
        font-family: var(--font-body);
        font-size: var(--body-size);
        font-weight: var(--font-label-weight, 600);
        color: var(--text-primary);
        background: none;
        border: none;
        text-align: start;
        transition:
          background var(--transition-fast),
          box-shadow var(--transition-fast),
          color var(--transition-fast);
      }

      :host([variant="ghost"]) .collapsible__trigger {
        padding-inline: var(--space-xs);
        border-radius: var(--radius-md);
      }

      .collapsible__trigger:disabled {
        cursor: not-allowed;
      }

      .collapsible__trigger:hover:not(:disabled) {
        background: var(--surface-overlay);
        box-shadow: var(--interactive-hover);
      }

      .collapsible__trigger:active:not(:disabled) {
        background: var(--surface-hover);
      }

      :host([open]) .collapsible__trigger {
        background: var(--surface-overlay);
      }

      :host([variant="ghost"][open]) .collapsible__trigger {
        background: transparent;
      }

      .collapsible__trigger:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus-inset);
        background: var(--surface-overlay);
      }

      .collapsible__heading {
        flex: 1;
        min-width: 0;
      }

      .collapsible__trailing {
        display: inline-flex;
        align-items: center;
        gap: var(--space-sm);
        flex-shrink: 0;
      }

      .collapsible__meta {
        display: inline-flex;
        align-items: center;
        font-family: var(--font-label);
        font-size: var(--_text-xs);
        font-weight: var(--font-label-weight, 600);
        letter-spacing: var(--label-spacing);
        color: var(--text-muted);
      }

      .collapsible__meta--empty {
        display: none;
      }

      .collapsible__chevron {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
        color: var(--text-muted);
        flex-shrink: 0;
        transition:
          transform var(--duration-base) var(--ease-out),
          color var(--transition-fast);
        transform: rotate(0deg);
      }

      .collapsible__chevron svg {
        width: 16px;
        height: 16px;
        display: block;
      }

      .collapsible__trigger:hover:not(:disabled) .collapsible__chevron {
        color: var(--text-primary);
      }

      :host([open]) .collapsible__chevron {
        transform: rotate(90deg);
        color: var(--interactive);
      }

      .collapsible__content {
        display: grid;
        grid-template-rows: 0fr;
        visibility: hidden;
        transition:
          grid-template-rows var(--duration-base) var(--ease-in),
          visibility 0s linear var(--duration-base);
      }

      :host([open]) .collapsible__content {
        grid-template-rows: 1fr;
        visibility: visible;
        transition:
          grid-template-rows var(--duration-slow) var(--ease-out),
          visibility 0s;
      }

      .collapsible__body {
        overflow: hidden;
        position: relative;
      }

      .collapsible__body::before {
        content: '';
        position: absolute;
        top: 0;
        inset-inline: var(--space-md);
        height: 1px;
        background: var(--divider-glow);
        opacity: 0;
        transition: opacity var(--duration-fast) var(--ease-in);
        pointer-events: none;
      }

      :host([open]) .collapsible__body::before {
        opacity: 0.4;
        transition: opacity var(--duration-base) var(--ease-out);
      }

      :host([variant="ghost"]) .collapsible__body::before {
        inset-inline: 0;
      }

      .collapsible__inner {
        padding: var(--space-md) var(--space-lg) var(--space-lg);
        color: var(--text-secondary);
        font-family: var(--font-body);
        font-size: var(--body-size);
        line-height: var(--body-lh);
        opacity: 0;
        transform: translateY(-4px);
        transition:
          opacity var(--duration-fast) var(--ease-in),
          transform var(--duration-base) var(--ease-in);
      }

      :host([variant="ghost"]) .collapsible__inner {
        padding: var(--space-sm) var(--space-xs) var(--space-md);
      }

      :host([open]) .collapsible__inner {
        opacity: 1;
        transform: translateY(0);
        transition:
          opacity var(--duration-base) var(--ease-out) 60ms,
          transform var(--duration-slow) var(--ease-out);
      }

      @media (prefers-reduced-motion: reduce) {
        .collapsible,
        .collapsible__trigger,
        .collapsible__chevron,
        .collapsible__content,
        .collapsible__body::before,
        .collapsible__inner {
          transition: none;
        }
      }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { meta: '_onMetaSlotChange' };

  constructor() {
    super();
    this.heading = '';
    this._hasMeta = false;
  }

  _onMetaSlotChange(e) {
    this._hasMeta = e.target
      .assignedNodes({ flatten: true })
      .some((n) => n.nodeType === 1 || (n.nodeType === 3 && n.textContent.trim().length > 0));
  }

  /** The slotchange DSD swallows. See shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  _toggle() {
    if (this.disabled) return;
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
    if (e.repeat || this.disabled) return;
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
          ?disabled=${this.disabled}
          aria-expanded=${this.open ? 'true' : 'false'}
          aria-controls="content"
          @click=${this._toggle}
          @keydown=${this._handleKeydown}
          part="trigger"
        >
          <span class="collapsible__heading" part="heading">${this.heading}</span>
          <span class="collapsible__trailing">
            <span class="collapsible__meta ${this._hasMeta ? '' : 'collapsible__meta--empty'}" part="meta">
              <slot name="meta" @slotchange=${this._onMetaSlotChange}></slot>
            </span>
            <span class="collapsible__chevron" part="chevron" aria-hidden="true">
              <svg viewBox="0 0 16 16" fill="none">
                <path
                  d="M6 4l4 4-4 4"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </span>
          </span>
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
