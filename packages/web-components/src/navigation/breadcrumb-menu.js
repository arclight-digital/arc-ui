import { LitElement, html, css } from 'lit';
import { DeclaredPropsMixin, list } from '../shared/props.js';
import { tokenStyles } from '../shared-styles.js';
import { DismissController } from '../shared/dismiss-controller.js';
import { PositionController } from '../shared/position-controller.js';
import { managedPanelStyles } from '../shared/position-styles.js';

/**
 * Each breadcrumb segment doubles as a dropdown showing sibling pages at that hierarchy level.
 * Dropdown panels match dropdown-menu styling.
 *
 * @tag arc-breadcrumb-menu
 * @status stable
 * @prop {Array<{label: string, href?: string, siblings?: Array<{label: string, href?: string}>}>} items - Array of breadcrumb items. Each item has a label and href. Optionally include a siblings array to enable a dropdown at that level.
 * @prop {string} label - Accessible name for the breadcrumb `<nav>` landmark. Defaults to `"Breadcrumb"`.
 * @fires {CustomEvent<{ href: string }>} arc-navigate - Fired when a breadcrumb link or dropdown item is clicked with detail: { href }.
 * @slot none
 * @csspart base
 * @csspart separator
 * @csspart item
 * @csspart link
 * @csspart dropdown
 * @csspart dropdown-item
 */
export class ArcBreadcrumbMenu extends DeclaredPropsMixin(LitElement) {
  static properties = {
    items: list(),
    label: { type: String },
    _openIndex: { type: Number, state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
      }

      .breadcrumb-menu {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--space-xs);
        font-family: var(--font-body);
        font-size: var(--_text-sm);
      }

      .breadcrumb-menu__list {
        display: contents;
        list-style: none;
        margin: 0;
        padding: 0;
      }

      .breadcrumb-menu__item {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: var(--space-xs);
      }

      .breadcrumb-menu__link {
        color: var(--text-muted);
        text-decoration: none;
        padding: var(--space-xs);
        border-radius: var(--radius-sm);
        transition: color var(--transition-fast), background var(--transition-fast);
        cursor: pointer;
        background: none;
        border: none;
        font: inherit;
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }

      .breadcrumb-menu__link:hover {
        color: var(--text-primary);
        background: var(--surface-hover);
      }

      .breadcrumb-menu__link.is-current {
        color: var(--text-primary);
        font-weight: var(--font-label-weight, 600);
      }

      .breadcrumb-menu__chevron {
        width: 12px;
        height: 12px;
        transition: transform var(--transition-fast);
      }

      .breadcrumb-menu__chevron.is-open {
        transform: rotate(180deg);
      }

      .breadcrumb-menu__separator {
        color: var(--text-ghost);
        user-select: none;
      }

      .breadcrumb-menu__dropdown {
        position: absolute;
        top: 100%;
        inset-inline-start: 0;
        margin-top: var(--space-xs);
        background: var(--surface-overlay);
        border: 1px solid var(--border-default);
        border-radius: var(--radius-md);
        box-shadow: var(--shadow-overlay);
        backdrop-filter: blur(12px);
        padding: var(--space-xs);
        /* Sizes to its longest crumb rather than to the width available from a
           narrow positioned ancestor. See the note in navigation/menubar.js. */
        width: max-content;
        min-width: 160px;
        max-width: var(--menu-max-width, min(420px, calc(100vw - 2 * var(--space-md))));
        z-index: var(--z-dropdown);
      }

      .breadcrumb-menu__dropdown-item {
        display: block;
        padding: var(--space-xs) var(--space-sm);
        border-radius: var(--radius-sm);
        color: var(--text-secondary);
        text-decoration: none;
        font-size: var(--_text-sm);
        transition: background var(--transition-fast), color var(--transition-fast);
        cursor: pointer;
        background: none;
        border: none;
        width: 100%;
        text-align: start;
        font: inherit;
      }

      .breadcrumb-menu__dropdown-item:hover,
      .breadcrumb-menu__dropdown-item:focus-visible {
        background: var(--surface-hover);
        color: var(--text-primary);
        outline: none;
      }

      .breadcrumb-menu__dropdown-item:focus-visible {
        box-shadow: inset var(--interactive-focus);
      }
    `,
    // animate: false: the dropdown is created and destroyed per open crumb
    // rather than toggled, so there is no open state for an enter transition to
    // key on. Asking for one would leave the panel stuck at opacity 0.
    managedPanelStyles('breadcrumb-menu__dropdown', { animate: false }),
  ];

  constructor() {
    super();
    this.label = 'Breadcrumb';
    this.items = [];
    this._openIndex = -1;
    this._onDocumentKeyDown = this._onDocumentKeyDown.bind(this);
    this._dismiss = new DismissController(this, {
      onDismiss: () => {
        this._openIndex = -1;
      },
    });
    this._position = new PositionController(this, {
      // Only one crumb's dropdown is rendered at a time, so "the dropdown" is
      // unambiguous, and its anchor is the crumb it was rendered inside.
      floating: () => this.shadowRoot?.querySelector('.breadcrumb-menu__dropdown'),
      anchor: () => this.shadowRoot?.querySelector('.breadcrumb-menu__dropdown')?.parentElement,
      align: () => 'start',
      offset: 4,
      constrainSize: true,
    });
  }

  connectedCallback() {
    super.connectedCallback();
    if (this._openIndex >= 0) {
      document.addEventListener('keydown', this._onDocumentKeyDown);
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener('keydown', this._onDocumentKeyDown);
  }

  willUpdate(changed) {
    super.willUpdate?.(changed);
    if (changed.has('items') && this._openIndex >= 0) {
      this._openIndex = -1;
    }
  }

  updated(changed) {
    if (changed.has('_openIndex')) {
      const open = this._openIndex >= 0;
      open ? this._position.show() : this._position.hide();
      open ? this._dismiss.activate() : this._dismiss.deactivate();
      if (open) {
        document.addEventListener('keydown', this._onDocumentKeyDown);
      } else {
        document.removeEventListener('keydown', this._onDocumentKeyDown);
      }
    }
  }

  _close(restoreFocus = false) {
    const idx = this._openIndex;
    if (idx < 0) return;
    this._openIndex = -1;
    if (restoreFocus) {
      this.shadowRoot?.querySelectorAll('[part~="link"]')?.[idx]?.focus?.();
    }
  }

  _onDocumentKeyDown(e) {
    if (this._openIndex < 0 || e.defaultPrevented) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this._close(true);
    }
  }

  _onTriggerKeydown(index, e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      this._openIndex = index;
      this.updateComplete.then(() => {
        const items = [...(this.shadowRoot?.querySelectorAll('[role="menuitem"]') ?? [])];
        if (items.length) (e.key === 'ArrowUp' ? items[items.length - 1] : items[0]).focus();
      });
    }
  }

  _onMenuKeydown(e) {
    const items = [...(this.shadowRoot?.querySelectorAll('[role="menuitem"]') ?? [])];
    if (!items.length) return;
    const cur = items.indexOf(this.shadowRoot.activeElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[cur < 0 ? 0 : (cur + 1) % items.length].focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[cur <= 0 ? items.length - 1 : cur - 1].focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      items[0].focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      items[items.length - 1].focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this._close(true);
    }
  }

  _toggleDropdown(index, e) {
    e.stopPropagation();
    this._openIndex = this._openIndex === index ? -1 : index;
  }

  _navigate(href) {
    this._openIndex = -1;
    this.dispatchEvent(
      new CustomEvent('arc-navigate', {
        detail: { href },
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
  }

  render() {
    const lastIndex = this.items.length - 1;

    return html`
      <nav class="breadcrumb-menu" part="base" aria-label=${this.label}>
        <ol class="breadcrumb-menu__list">
          ${this.items.map(
            (item, i) => html`
            <li class="breadcrumb-menu__item" part="item">
              ${i > 0 ? html`<span class="breadcrumb-menu__separator" part="separator" aria-hidden="true">/</span>` : ''}
              ${
                item.siblings?.length
                  ? html`
                  <button
                    type="button"
                    class="breadcrumb-menu__link ${i === lastIndex ? 'is-current' : ''}"
                    part="link"
                    @click=${(e) => this._toggleDropdown(i, e)}
                    @keydown=${(e) => this._onTriggerKeydown(i, e)}
                    aria-haspopup="menu"
                    aria-expanded=${this._openIndex === i ? 'true' : 'false'}
                    aria-current=${i === lastIndex ? 'page' : 'false'}
                  >
                    ${item.label}
                    <svg class="breadcrumb-menu__chevron ${this._openIndex === i ? 'is-open' : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <polyline points="6 9 12 15 18 9"></polyline>
                    </svg>
                  </button>
                  ${
                    this._openIndex === i
                      ? html`
                    <div
                      class="breadcrumb-menu__dropdown"
                      role="menu"
                      part="dropdown"
                      @click=${(e) => e.stopPropagation()}
                      @keydown=${this._onMenuKeydown}
                    >
                      ${item.siblings.map(
                        (sib) => html`
                        <button
                          type="button"
                          role="menuitem"
                          class="breadcrumb-menu__dropdown-item"
                          part="dropdown-item"
                          @click=${() => this._navigate(sib.href)}
                        >${sib.label}</button>
                      `,
                      )}
                    </div>
                  `
                      : ''
                  }
                `
                  : html`
                  <button
                    type="button"
                    class="breadcrumb-menu__link ${i === lastIndex ? 'is-current' : ''}"
                    part="link"
                    @click=${() => {
                      if (i !== lastIndex) this._navigate(item.href);
                    }}
                    aria-current=${i === lastIndex ? 'page' : 'false'}
                  >${item.label}</button>
                `
              }
            </li>
          `,
          )}
        </ol>
      </nav>
    `;
  }
}
