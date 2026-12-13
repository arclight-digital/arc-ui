import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';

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
 * @fires {CustomEvent<{ value: string }>} arc-input - Fired on every keystroke with detail: { value }.
 * @fires {CustomEvent<{ value: string }>} arc-submit - Fired when the user presses Enter with detail: { value }.
 * @slot hint
 * @csspart base
 * @csspart icon
 * @csspart input
 * @csspart hint
 */
export class ArcCommandBar extends LitElement {
  static properties = {
    placeholder: { type: String },
    value: { type: String },
    icon: { type: String, reflect: true },
    label: { type: String },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: inline-flex;
        width: 240px;
        max-width: 100%;
      }

      .command-bar {
        display: flex;
        align-items: center;
        gap: var(--space-sm);
        /* --bg-inset was never declared anywhere, so this resolved to nothing
           and the field rendered transparent. --surface-primary is what the
           other field-like surfaces use. */
        background: var(--surface-primary);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
        padding: var(--space-xs) var(--space-sm);
        width: 100%;
        min-width: 0;
        transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
      }

      .command-bar:focus-within {
        border-color: var(--interactive);
        box-shadow: var(--interactive-focus);
      }

      .command-bar__icon {
        display: flex;
        align-items: center;
        color: var(--text-muted);
        flex-shrink: 0;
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

      .command-bar__hint {
        display: flex;
        align-items: center;
        flex-shrink: 0;
      }
    `,
  ];

  constructor() {
    super();
    this.placeholder = 'Search…';
    this.value = '';
    this.icon = 'magnifying-glass';
    this.label = '';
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
          aria-label=${this.label || 'Search'}
          placeholder=${this.placeholder}
          @input=${this._onInput}
          @keydown=${this._onKeyDown}
        />
        <span class="command-bar__hint" part="hint">
          <slot name="hint"></slot>
        </span>
      </div>
    `;
  }
}
