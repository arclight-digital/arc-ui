import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, oneOf } from '../shared/props.js';

/**
 * Combines an input with prefix and suffix addon slots for labels, icons, or buttons attached to
 * the input border.
 *
 * @tag arc-input-group
 * @status stable
 * @prop {'sm' | 'md' | 'lg'} size - Controls addon padding and font size.
 * @slot prefix
 * @slot - Default content.
 * @slot suffix
 * @csspart base - The root element.
 * @csspart group
 * @csspart prefix
 * @csspart content
 * @csspart suffix
 */
export class ArcInputGroup extends DeclaredPropsMixin(LitElement) {
  static properties = {
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),
    _hasPrefix: { state: true },
    _hasSuffix: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: flex;
      }

      .input-group {
        position: relative;
        display: flex;
        align-items: stretch;
        width: 100%;
        --_bdr: var(--border-default);
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
        overflow: var(--_sq-overflow, hidden);
        border: 1px solid color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        transition: box-shadow var(--transition-fast), border-color var(--transition-fast);
        background: var(--surface-primary);
      }

      .input-group::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--_bdr);
        clip-path: var(--_sq-ring-md, none);
        transition: background var(--transition-fast);
      }

      .input-group:focus-within {
        --_bdr: var(--interactive);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--interactive-focus);
      }
      :host(:has(.input-group:focus-within)) { filter: var(--_sq-focus-filter, none); }

      .input-group__addon {
        display: flex;
        align-items: center;
        padding: 0 var(--space-md);
        background: var(--surface-overlay);
        border-color: inherit;
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        color: var(--text-muted);
        white-space: nowrap;
        user-select: none;
      }

      .input-group__addon--prefix {
        border-inline-end: 1px solid var(--border-default);
      }

      .input-group__addon--suffix {
        border-inline-start: 1px solid var(--border-default);
      }

      .input-group__addon--empty { display: none; }

      .input-group__content {
        flex: 1;
        min-width: 0;
        display: flex;
      }

      /* The group draws the field's box; the controls inside it do not.
         arc-input and arc-select draw theirs on an element in their own shadow
         root, which a ::slotted() rule cannot reach: the !important overrides
         that used to be here landed on the host, which sets none of these, so
         a grouped arc-input kept its border, radius and inset shadow inside
         the group's (finding #143, found by check-slotted-overrides). Custom
         properties inherit through the boundary, so they reach the element
         that draws the chrome. A native control draws its own, directly. */
      ::slotted(arc-input),
      ::slotted(arc-select) {
        --input-border: none;
        --input-radius: 0;
        --input-shadow: none;
        --_sq-clip-md: none;
        --_sq-ring-display: none;
        flex: 1;
        min-width: 0;
      }

      ::slotted(input),
      ::slotted(select) {
        border: none !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        flex: 1;
        min-width: 0;
      }

      /* Sizes */
      :host([size="sm"]) .input-group__addon { padding: 0 var(--space-sm); font-size: var(--_text-xs); }
      :host([size="lg"]) .input-group__addon { padding: 0 var(--space-lg); font-size: var(--body-size); }

      @media (prefers-reduced-motion: reduce) {
        .input-group { transition: none; }
      }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { prefix: '_onPrefixSlotChange', suffix: '_onSuffixSlotChange' };

  constructor() {
    super();
    this._hasPrefix = false;
    this._hasSuffix = false;
  }

  _onPrefixSlotChange(e) {
    this._hasPrefix = e.target.assignedNodes({ flatten: true }).length > 0;
  }

  _onSuffixSlotChange(e) {
    this._hasSuffix = e.target.assignedNodes({ flatten: true }).length > 0;
  }

  /** The slotchange DSD swallows; see shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    return html`
      <div class="input-group" part="base group">
        <div class="input-group__addon input-group__addon--prefix ${this._hasPrefix ? '' : 'input-group__addon--empty'}" part="prefix">
          <slot name="prefix" @slotchange=${this._onPrefixSlotChange}></slot>
        </div>
        <div class="input-group__content" part="content">
          <slot></slot>
        </div>
        <div class="input-group__addon input-group__addon--suffix ${this._hasSuffix ? '' : 'input-group__addon--empty'}" part="suffix">
          <slot name="suffix" @slotchange=${this._onSuffixSlotChange}></slot>
        </div>
      </div>
    `;
  }
}
