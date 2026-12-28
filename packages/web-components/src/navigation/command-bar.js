import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, flag } from '../shared/props.js';

/**
 * Always-visible search input designed to sit inside a top bar. Accent-primary bottom border on
 * focus with glow ring.
 *
 * @tag arc-command-bar
 * @status stable
 * @requires arc-icon
 * @prop {string} placeholder - Placeholder text displayed when the input is empty. Use it to communicate the scope of the search.
 * @prop {string} value - The current value of the input. Set externally to control the input state programmatically.
 * @prop {string} icon - Icon name displayed before the input. Accepts any Phosphor icon name.
 * @prop {string} label - Accessible name for the input, applied as `aria-label`. Defaults to "Search". A placeholder is not a name: it is announced inconsistently and disappears the moment the user types.
 * @prop {boolean} disabled - Disables the search input and dims the bar.
 * @fires {CustomEvent<{ value: string }>} arc-input - Fired on every keystroke with detail: { value }.
 * @fires {CustomEvent<{ value: string }>} arc-submit - Fired when the user presses Enter with detail: { value }.
 * @slot hint
 * @csspart base
 * @csspart icon
 * @csspart input
 * @csspart clear
 * @csspart hint
 */
export class ArcCommandBar extends DeclaredPropsMixin(LitElement) {
  static properties = {
    placeholder: { type: String },
    value: { type: String },
    icon: { type: String, reflect: true },
    label: { type: String },
    disabled: flag(false),
    _hasHint: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: inline-flex;
        width: 240px;
        max-width: 100%;
      }

      :host([disabled]) {
        opacity: 0.5;
        pointer-events: none;
      }

      .command-bar {
        position: relative;
        display: flex;
        align-items: center;
        gap: var(--space-sm);
        min-height: var(--touch-min);
        /* --bg-inset was never declared anywhere, so this resolved to nothing
           and the field rendered transparent. --surface-primary is what the
           other field-like surfaces use. */
        background: var(--surface-primary);
        --_bdr: var(--border-subtle);
        border: 1px solid color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
        padding: var(--space-xs) var(--space-sm);
        width: 100%;
        min-width: 0;
        overflow: var(--_sq-overflow, hidden);
        transition:
          border-color var(--transition-fast),
          background var(--transition-fast),
          box-shadow var(--transition-fast);
      }

      .command-bar::before {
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

      .command-bar::after {
        content: '';
        position: absolute;
        bottom: 0;
        inset-inline: var(--space-sm);
        height: 2px;
        background: var(--glow-line-blue);
        opacity: 0;
        transform: scaleX(0.5);
        transition:
          opacity var(--transition-fast),
          transform var(--duration-base) var(--ease-out);
        pointer-events: none;
      }

      .command-bar:hover:not(:focus-within) {
        --_bdr: var(--border-default);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        background: var(--surface-raised);
      }

      .command-bar:focus-within {
        --_bdr: rgba(var(--interactive-rgb), 0.45);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--interactive-focus);
      }
      :host(:has(.command-bar:focus-within)) { filter: var(--_sq-focus-filter, none); }

      .command-bar:focus-within::after {
        opacity: 1;
        transform: scaleX(1);
      }

      .command-bar__icon {
        display: flex;
        align-items: center;
        color: var(--text-muted);
        flex-shrink: 0;
        transition: color var(--transition-fast);
      }

      .command-bar:focus-within .command-bar__icon {
        color: var(--interactive);
      }

      .command-bar__icon arc-icon {
        display: flex;
      }

      .command-bar__input {
        background: none;
        border: none;
        outline: none;
        font: inherit;
        color: var(--text-primary);
        flex: 1;
        min-width: 0;
        font-size: var(--_text-sm);
      }

      .command-bar__input::placeholder {
        color: var(--text-ghost);
      }

      .command-bar__clear {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 20px;
        height: 20px;
        padding: 0;
        border: none;
        border-radius: var(--radius-full);
        corner-shape: round;
        background: transparent;
        color: var(--text-muted);
        cursor: pointer;
        flex-shrink: 0;
        transition: color var(--transition-fast), background var(--transition-fast);
      }

      .command-bar__clear:hover {
        color: var(--text-primary);
        background: var(--surface-hover);
      }

      .command-bar__clear:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
      }

      .command-bar__hint {
        display: flex;
        align-items: center;
        flex-shrink: 0;
      }

      .command-bar__hint--empty {
        display: none;
      }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { hint: '_onHintSlotChange' };

  constructor() {
    super();
    this.placeholder = 'Search…';
    this.value = '';
    this.icon = 'magnifying-glass';
    this.label = '';
    this._hasHint = false;
  }

  _onHintSlotChange(e) {
    this._hasHint = e.target
      .assignedNodes({ flatten: true })
      .some((n) => n.nodeType === 1 || (n.nodeType === 3 && n.textContent.trim().length > 0));
  }

  /** The slotchange DSD swallows. See shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  /**
   * Focus the search input inside the command bar.
   *
   * @param {FocusOptions} [options]
   * @returns {void}
   */
  focus(options) {
    this.shadowRoot?.querySelector('.command-bar__input')?.focus(options);
  }

  _clear() {
    if (this.disabled || !this.value) return;
    this.value = '';
    this.dispatchEvent(
      new CustomEvent('arc-input', {
        detail: { value: '' },
        bubbles: true,
        composed: true,
      }),
    );
    this.focus();
  }

  _onInput(e) {
    this.value = e.target.value;
    this.dispatchEvent(
      new CustomEvent('arc-input', {
        detail: { value: this.value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _onKeyDown(e) {
    if (e.key === 'Escape' && this.value) {
      e.preventDefault();
      this._clear();
      return;
    }
    if (e.key === 'Enter') {
      // Claim the key. Inside a <form>, Enter in a text input also triggers the
      // form's implicit submission, so one press produced both an arc-submit
      // and a native submit: the form submitted underneath the component that
      // had just handled the same keystroke (finding #30). arc-form already
      // settles the equivalent case for arc-input, so the intended behaviour
      // was decided; this component never claimed the key.
      e.preventDefault();
      this.dispatchEvent(
        new CustomEvent('arc-submit', {
          detail: { value: this.value },
          bubbles: true,
          composed: true,
        }),
      );
    }
  }

  render() {
    return html`
      <div class="command-bar" part="base">
        <span class="command-bar__icon" part="icon">
          <arc-icon name=${this.icon} size="sm"></arc-icon>
        </span>
        <input
          class="command-bar__input"
          part="input"
          type="text"
          role="searchbox"
          .value=${this.value}
          ?disabled=${this.disabled}
          aria-label=${this.label || 'Search'}
          placeholder=${this.placeholder}
          @input=${this._onInput}
          @keydown=${this._onKeyDown}
        />
        ${
          this.value && !this.disabled
            ? html`
          <button
            type="button"
            class="command-bar__clear"
            part="clear"
            aria-label="Clear search"
            tabindex="-1"
            @click=${this._clear}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
          </button>
        `
            : ''
        }
        <span class="command-bar__hint ${this._hasHint ? '' : 'command-bar__hint--empty'}" part="hint">
          <slot name="hint" @slotchange=${this._onHintSlotChange}></slot>
        </span>
      </div>
    `;
  }
}
