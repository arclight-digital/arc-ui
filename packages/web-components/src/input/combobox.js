import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { PositionController } from '../shared/position-controller.js';
import { ListboxController } from '../shared/listbox-controller.js';
import { isOptionDisabled } from '../shared/option.js';
import { managedPanelStyles } from '../shared/position-styles.js';
import { FormControlMixin } from '../shared/form-control-mixin.js';
import { DismissController } from '../shared/dismiss-controller.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, oneOf } from '../shared/props.js';

/**
 * Searchable dropdown with type-ahead filtering.
 *
 * @tag arc-combobox
 * @status stable
 * @child arc-option
 * @requires arc-option
 * @prop {string} value - The currently selected option value. Reflected as an attribute so it can be read from the DOM. Updated automatically when the user selects an option.
 * @prop {string} placeholder - Placeholder text shown in the input when no value is entered.
 * @prop {string} label - Visible label rendered above the input. Also used as the accessible label for the combobox.
 * @prop {boolean} disabled - Disables the input and prevents interaction. The host element receives reduced opacity and pointer-events: none.
 * @prop {boolean} readonly - Prevents typing and selecting an option while the input stays focusable; the list can still be opened for viewing and the value still submits.
 * @prop {'sm' | 'md' | 'lg'} size - Control size. `md` is the default; `sm` and `lg` scale the field padding.
 * @fires {CustomEvent<{ value: string }>} arc-input - Fired on every keystroke in the filter input. `event.detail.value` contains the current query text.
 * @fires {CustomEvent<{ value: string, item: { value: string, label: string } }>} arc-change - Fired when an option is selected. `event.detail.value` contains the selected option value.
 * @slot - `arc-option` elements. Read as data: the component renders its own copy of each, and the elements you author stay hidden. Target the rendered copy, by role and text, in tests.
 * @csspart base - The root element.
 * @csspart label
 * @csspart wrapper
 * @csspart input
 * @csspart listbox
 * @csspart option
 */
export class ArcCombobox extends DeclaredPropsMixin(FormControlMixin(LitElement)) {
  static properties = {
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),

    value: { type: String, reflect: true },
    placeholder: { type: String },
    label: { type: String },
    name: { type: String, reflect: true },
    // NOT flag(): a form-associated custom element whose `disabled` content
    // attribute is merely *present* is "actually disabled" per the HTML spec,
    // so the platform calls formDisabledCallback(true) and the mixin sets the
    // property back. `disabled="false"` is a disabled control here for exactly
    // the reason it is on a native <input>. Native semantics win; see
    // shared/props.js.
    disabled: { type: Boolean, reflect: true },
    _query: { state: true },
    _open: { state: true },
    _options: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
        position: relative;
        font-family: var(--font-body);
      }

      :host([disabled]) {
        opacity: 0.5;
        pointer-events: none;
      }

      .combobox__label {
        display: block;
        font-size: var(--_text-xs);
        font-weight: var(--font-label-weight, 600);
        color: var(--text-secondary);
        margin-bottom: var(--space-xs);
        letter-spacing: var(--ui-accent-spacing);
      }

      .combobox__wrapper {
        position: relative;
        --_bdr: var(--border-default);
      }

      .combobox__wrapper::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: 0;
        z-index: 2;
        pointer-events: none;
        background: var(--_bdr);
        clip-path: var(--_sq-ring-md, none);
        transition: background var(--transition-fast);
      }

      .combobox__wrapper:hover:not(:focus-within) {
        --_bdr: var(--border-bright);
      }

      .combobox__wrapper:focus-within {
        --_bdr: rgba(var(--interactive-rgb), 0.4);
      }

      .combobox__input {
        width: 100%;
        box-sizing: border-box;
        font-family: var(--font-body);
        font-size: var(--body-size);
        font-weight: var(--field-weight, 400);
        color: var(--text-primary);
        background: var(--surface-raised);
        border: 1px solid color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
        padding: var(--space-sm) var(--space-md);
        outline: none;
        transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
        box-shadow: var(--shadow-inset);
      }

      /* Sizes. md is the base rule above, so an unrecognized value lands on it. */
      :host([size="sm"]) .combobox__input { padding: var(--space-xs) var(--space-sm); font-size: var(--_text-sm); }
      :host([size="lg"]) .combobox__input { padding: var(--space-md) var(--space-lg); font-size: var(--_text-md); }

      .combobox__input::placeholder {
        color: var(--text-muted);
      }

      .combobox__input:hover:not(:focus) {
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--shadow-inset), var(--interactive-hover);
      }

      .combobox__input:focus-visible {
        outline: none;
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--shadow-inset), var(--interactive-focus);
      }

      .combobox__listbox {
        position: absolute;
        top: calc(100% + 4px);
        inset-inline-start: 0;
        inset-inline-end: 0;
        max-height: 220px;
        overflow-y: auto;
        overflow-x: hidden;
        background: var(--surface-raised);
        border: 1px solid var(--border-default);
        border-radius: var(--radius-md);
        box-shadow: var(--shadow-overlay);
        z-index: var(--z-dropdown);
        padding: var(--space-xs) 0;
        display: none;
        opacity: 0;
        transform: translateY(-4px);
        transition:
          opacity var(--duration-fast) var(--ease-in),
          transform var(--duration-fast) var(--ease-in),
          display var(--duration-fast) var(--ease-in);
        transition-behavior: allow-discrete;
      }

      .combobox__listbox--open {
        display: block;
        opacity: 1;
        transform: none;
        transition:
          opacity var(--duration-fast) var(--ease-out),
          transform var(--duration-fast) var(--ease-out),
          display var(--duration-fast) var(--ease-out);
        transition-behavior: allow-discrete;
      }

      @starting-style {
        .combobox__listbox--open {
          opacity: 0;
          transform: translateY(-4px);
        }
      }

      .combobox__listbox::before {
        content: '';
        display: block;
        height: 1px;
        background: var(--divider-glow);
      }

      .combobox__option {
        display: block;
        width: 100%;
        text-align: start;
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        color: var(--text-primary);
        background: none;
        border: none;
        padding: var(--space-sm) var(--space-md);
        cursor: pointer;
        transition: background var(--transition-fast);
      }

      .combobox__option:hover:not(.combobox__option--disabled),
      .combobox__option--active {
        background: rgba(var(--interactive-rgb), 0.1);
      }

      .combobox__option--selected {
        color: var(--interactive);
      }

      /* Per-option disabled (finding #6). Still rendered and still counted,
         dropping it would renumber the list under aria-activedescendant. */
      .combobox__option--disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .combobox__empty {
        padding: var(--space-sm) var(--space-md);
        font-size: var(--_text-sm);
        color: var(--text-muted);
      }

      .combobox__slot-host { display: none; }
    `,
    managedPanelStyles('combobox__listbox', {
      openCls: 'combobox__listbox--open',
      closedTransform: 'translateY(-4px)',
      duration: 'var(--duration-fast)',
    }),
  ];

  static _idCounter = 0;

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_onSlotChange' };

  constructor() {
    super();
    this.value = '';
    this.placeholder = '';
    this.label = '';
    this.name = '';
    this.disabled = false;
    this._query = '';
    this._open = false;
    this._options = [];
    this._userInteracted = false;
    this._comboId = `combobox-${++ArcCombobox._idCounter}`;
    this._dismiss = new DismissController(this, {
      onDismiss: () => {
        this._open = false;
      },
    });
    this._position = new PositionController(this, {
      anchor: () => this.shadowRoot?.querySelector('.combobox__wrapper'),
      floating: () => this.shadowRoot?.querySelector('.combobox__listbox'),
      matchWidth: true,
      offset: 4,
    });
    this._listbox = new ListboxController(this, {
      getItemCount: () => this._filteredItems.length,
      isOpen: () => this._open,
      onOpen: () => {
        this._open = true;
      },
      onClose: () => {
        this._open = false;
      },
      onSelect: (i) => this._selectItem(this._filteredItems[i]),
      optionId: (i) => `${this._comboId}-opt-${i}`,
      scrollContainer: () => this.shadowRoot?.querySelector('.combobox__listbox'),
      isItemDisabled: (i) => this._filteredItems[i]?.disabled === true,
    });
  }

  /**
   * The visible text is derived from `value` only when a matching option
   * exists, so restoring `value` alone leaves stale text after form.reset()
   * clears it: capture and restore the query alongside the value.
   */
  _formResetState() {
    return { value: this.value, query: this._query };
  }

  _applyFormState(state) {
    this.value = state.value ?? '';
    this._query = state.query ?? '';
  }

  _onSlotChange(e) {
    this._options = e.target
      .assignedElements({ flatten: true })
      .filter((el) => el.tagName === 'ARC-OPTION');
  }

  get _normalizedItems() {
    // `disabled` rides along because the listbox renders these plain objects,
    // not the arc-option elements they came from (finding #6).
    return this._options.map((opt) => ({
      label: opt.label,
      value: opt.value,
      disabled: isOptionDisabled(opt),
    }));
  }

  get _filteredItems() {
    const q = this._query.toLowerCase();
    if (!q) return this._normalizedItems;
    return this._normalizedItems.filter((item) => item.label.toLowerCase().includes(q));
  }

  _onInput(e) {
    this._userInteracted = true;
    this._query = e.target.value;
    this._open = true;
    this._listbox.reset();
    this.dispatchEvent(
      new CustomEvent('arc-input', {
        detail: { value: this._query },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _onFocus() {
    this._open = true;
  }

  _selectItem(item) {
    if (this.disabled || this.readonly || item?.disabled) return;
    this._userInteracted = true;
    this.value = item.value;
    this._query = item.label;
    this._open = false;
    this._listbox.reset();
    this._updateFormValue();

    this.dispatchEvent(
      new CustomEvent('arc-change', {
        detail: { value: item.value, item },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _onKeyDown(e) {
    // Home/End belong to the text cursor while there is a query to move through;
    // ListboxController only gets them when the field is empty.
    if ((e.key === 'Home' || e.key === 'End') && this._query) return;
    this._listbox.handleKeydown(e);
  }

  willUpdate(changed) {
    super.willUpdate(changed);
    if (changed.has('_open') && !this._open) {
      this._listbox.reset();
      if (this.value) {
        const item = this._normalizedItems.find((i) => i.value === this.value);
        this._query = item ? item.label : '';
      } else {
        this._query = '';
      }
    }
    // The field shows the chosen option's label. Written before the pass, not
    // after it, so a bound value (or late-arriving slotted options) renders its
    // label in the same update.
    if ((changed.has('value') || changed.has('_options')) && !this._open) {
      if (!this.value) {
        this._query = '';
      } else {
        const item = this._normalizedItems.find((i) => i.value === this.value);
        if (item) {
          this._query = item.label;
          if (changed.has('_options') && !this._userInteracted) {
            this._recaptureFormResetState();
          }
        }
      }
    }
    // Virtual focus is render-time state, so it is settled here, before the
    // pass, rather than in updated(): moved afterwards, it paints one frame
    // stale and schedules a second update to correct it (Lit's change-in-update).
    // Filtering can leave fewer options than the active index, which would point
    // aria-activedescendant at an option that no longer exists.
    if (changed.has('_query') || changed.has('_options')) this._listbox.clampToCount();
  }

  updated(changed) {
    super.updated(changed);
    if (changed.has('_open')) {
      this._open ? this._position.show() : this._position.hide();
      if (this._open) this._dismiss.activate();
      else this._dismiss.deactivate();
    }
  }

  /** The slotchange DSD swallows; see shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    const filtered = this._filteredItems;
    const listboxId = `${this._comboId}-listbox`;
    const activeId = this._open ? this._listbox.activeDescendantId : undefined;

    return html`
      <div part="base" class="combobox__slot-host">
        <slot @slotchange=${this._onSlotChange}></slot>
      </div>
      ${this.label ? html`<label class="combobox__label" for="${this._comboId}-input" part="label">${this.label}</label>` : ''}
      <div class="combobox__wrapper" part="wrapper">
        <input
          id="${this._comboId}-input"
          class="combobox__input"
          type="text"
          role="combobox"
          autocomplete="off"
          .value=${this._query}
          placeholder=${this.placeholder}
          ?disabled=${this.disabled}
          ?readonly=${this.readonly}
          aria-expanded=${String(this._open)}
          aria-controls=${listboxId}
          aria-activedescendant=${activeId || nothing}
          aria-autocomplete="list"
          @input=${this._onInput}
          @focus=${this._onFocus}
          @keydown=${this._onKeyDown}
          part="input"
        />
        <div
          id=${listboxId}
          class="combobox__listbox ${this._open ? 'combobox__listbox--open' : ''}"
          role="listbox"
          part="listbox"
        >
          ${
            filtered.length > 0
              ? filtered.map(
                  (item, i) => html`
                <div
                  id="${this._comboId}-opt-${i}"
                  class="combobox__option ${i === this._listbox.activeIndex ? 'combobox__option--active' : ''} ${item.value === this.value ? 'combobox__option--selected' : ''} ${item.disabled ? 'combobox__option--disabled' : ''}"
                  role="option"
                  aria-selected=${item.value === this.value ? 'true' : 'false'}
                  aria-disabled=${item.disabled ? 'true' : nothing}
                  @mousedown=${(e) => e.preventDefault()}
                  @click=${() => this._selectItem(item)}
                  part="option"
                >${item.label}</div>
              `,
                )
              : html`<div class="combobox__empty">No results found</div>`
          }
        </div>
      </div>
    `;
  }
}
