import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { PositionController } from '../shared/position-controller.js';
import { ListboxController } from '../shared/listbox-controller.js';
import { isOptionDisabled } from '../shared/option.js';
import { managedPanelStyles } from '../shared/position-styles.js';
import { FormControlMixin } from '../shared/form-control-mixin.js';
import { DismissController } from '../shared/dismiss-controller.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, oneOf, list } from '../shared/props.js';

/**
 * Multi-value select with tag chips, inline search filtering, and keyboard navigation.
 *
 * @tag arc-multi-select
 * @status stable
 * @child arc-option
 * @requires arc-option
 * @prop {string[]} value - Array of selected option values. Updated when items are toggled and emitted via `arc-change`.
 * @prop {string} label - Visible label rendered above the control in a small uppercase style.
 * @prop {string} placeholder - Hint text shown inside the control when no items are selected and the input is empty.
 * @prop {boolean} disabled - Disables the control, preventing interaction and reducing opacity to 50%.
 * @prop {boolean} readonly - Prevents toggling options or removing chips while the control stays focusable; the dropdown can still be opened for viewing and the values still submit.
 * @prop {'sm' | 'md' | 'lg'} size - Control size. `md` is the default; `sm` and `lg` scale the control height and padding.
 * @fires {CustomEvent<{ value: string }>} arc-input - Fired on every keystroke in the filter input. `event.detail.value` contains the current query text.
 * @fires {CustomEvent<{ value: string[] }>} arc-change - Fired when the selected values change
 * @slot - `arc-option` elements. Read as data: the component renders its own copy of each, and the elements you author stay hidden. Target the rendered copy, by role and text, in tests.
 * @csspart base - The root element.
 * @csspart label
 * @csspart control
 * @csspart tag
 * @csspart input
 * @csspart dropdown
 * @csspart option
 */
export class ArcMultiSelect extends DeclaredPropsMixin(FormControlMixin(LitElement)) {
  static properties = {
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),

    value: list(),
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
    _focused: { state: true },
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

      .ms__label {
        display: block;
        font-family: var(--font-label);
        font-size: var(--_text-xs);
        font-weight: var(--font-label-weight, 600);
        letter-spacing: var(--label-spacing);
        text-transform: uppercase;
        color: var(--text-muted);
        margin-bottom: var(--space-xs);
      }

      .ms__control {
        position: relative;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--space-xs);
        min-height: 38px;
        background: var(--surface-raised);
        --_bdr: var(--border-default);
        border: 1px solid color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
        padding: var(--space-xs) var(--space-sm);
        cursor: text;
        transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
        box-shadow: var(--shadow-inset);
      }

      .ms__control::after {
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

      /* Sizes. The control wraps its chips, so height is a floor rather than a
         fixed value, md is the base rule above. */
      :host([size="sm"]) .ms__control { min-height: 32px; padding: 2px var(--space-xs); }
      :host([size="sm"]) .ms__input { font-size: var(--_text-sm); }
      :host([size="lg"]) .ms__input { font-size: var(--_text-md); }
      :host([size="lg"]) .ms__control { min-height: 46px; padding: var(--space-sm) var(--space-md); }

      .ms__control:hover:not(.ms__control--focused) {
        --_bdr: var(--border-bright);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--shadow-inset), var(--interactive-hover);
      }

      .ms__control--focused {
        --_bdr: rgba(var(--interactive-rgb), 0.4);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--shadow-inset), var(--interactive-focus);
      }

      .ms__tag {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: var(--space-xs);
        font-size: var(--_text-xs);
        font-weight: var(--font-body-weight, 500);
        color: var(--text-primary);
        background: var(--surface-overlay);
        border: 1px solid color-mix(in srgb, var(--border-default) calc(var(--_sq-ctrl-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-control) * var(--_sq-ctrl-br, 1));
        corner-shape: var(--control-corner-shape, round);
        clip-path: var(--_sq-ctrl-clip, none);
        padding: 2px calc(var(--space-xs) + 2px) 2px calc(var(--space-sm) + 2px); /* cosmetic 2px vertical for inline tag */
        white-space: nowrap;
      }

      .ms__tag::after {
        content: '';
        display: var(--_sq-ctrl-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--border-default);
        clip-path: var(--_sq-ctrl-ring, none);
      }

      .ms__tag-remove {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 16px;
        height: 16px;
        border: none;
        background: none;
        color: var(--text-muted);
        cursor: pointer;
        border-radius: var(--radius-full);
        corner-shape: round;
        font-size: var(--_text-sm);
        line-height: var(--glyph-lh);
        padding: 0;
        transition: color var(--transition-fast), background var(--transition-fast);
      }

      .ms__tag-remove:hover {
        color: var(--text-primary);
        background: rgba(var(--interactive-rgb), 0.1);
      }

      .ms__tag-remove:focus-visible {
        outline: none;
        color: var(--text-primary);
        box-shadow: var(--interactive-focus);
      }

      .ms__input {
        flex: 1;
        min-width: 60px;
        font-family: var(--font-body);
        font-size: var(--body-size);
        font-weight: var(--field-weight, 400);
        color: var(--text-primary);
        background: none;
        border: none;
        outline: none;
        padding: var(--space-xs) 0;
      }

      .ms__input::placeholder {
        color: var(--text-muted);
      }

      .ms__dropdown {
        position: absolute;
        top: calc(100% + var(--space-xs));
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

      .ms__dropdown--open {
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
        .ms__dropdown--open {
          opacity: 0;
          transform: translateY(-4px);
        }
      }

      .ms__dropdown::before {
        content: '';
        display: block;
        height: 1px;
        background: var(--divider-glow);
      }

      .ms__option {
        display: flex;
        align-items: center;
        gap: var(--space-sm);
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

      .ms__option:hover:not(.ms__option--disabled),
      .ms__option--active {
        background: rgba(var(--interactive-rgb), 0.1);
      }

      /* Per-option disabled (finding #6). Still rendered and still counted,
         dropping it would renumber the list under aria-activedescendant. */
      .ms__option--disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .ms__check {
        width: 16px;
        height: 16px;
        flex-shrink: 0;
        color: var(--interactive);
        opacity: 0;
      }

      .ms__check--visible {
        opacity: 1;
      }

      .ms__empty {
        padding: var(--space-sm) var(--space-md);
        font-size: var(--_text-sm);
        color: var(--text-muted);
      }

      .ms__slot-host { display: none; }
    `,
    managedPanelStyles('ms__dropdown', {
      openCls: 'ms__dropdown--open',
      closedTransform: 'translateY(-4px)',
      duration: 'var(--duration-fast)',
    }),
  ];

  static _idCounter = 0;

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_onSlotChange' };

  constructor() {
    super();
    this.placeholder = '';
    this.label = '';
    this.name = '';
    this.disabled = false;
    this._query = '';
    this._open = false;
    this._focused = false;
    this._suppressOpenOnFocus = false;
    this._options = [];
    this._msId = `multi-select-${++ArcMultiSelect._idCounter}`;
    this._dismiss = new DismissController(this, {
      onDismiss: () => {
        this._open = false;
        this._focused = false;
      },
    });
    this._position = new PositionController(this, {
      anchor: () => this.shadowRoot?.querySelector('.ms__control'),
      floating: () => this.shadowRoot?.querySelector('.ms__dropdown'),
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
      onSelect: (i) => this._toggleItem(this._filteredItems[i]),
      optionId: (i) => `${this._msId}-option-${i}`,
      scrollContainer: () => this.shadowRoot?.querySelector('.ms__dropdown'),
      isItemDisabled: (i) => this._filteredItems[i]?.disabled === true,
    });
  }

  /** Submits one FormData entry per selected value under `name`. */
  _formValue() {
    const selected = this.value || [];
    if (this.name) {
      const data = new FormData();
      for (const val of selected) data.append(this.name, val);
      return data;
    }
    return selected.join(',');
  }

  _formResetState() {
    return { value: [...(this.value || [])] };
  }

  _applyFormState(state) {
    this.value = [...(state.value || [])];
  }

  _onSlotChange(e) {
    this._options = e.target
      .assignedElements({ flatten: true })
      .filter((el) => el.tagName === 'ARC-OPTION');
  }

  willUpdate(changed) {
    super.willUpdate(changed);
    if (changed.has('_open') && !this._open) {
      this._listbox.reset();
    }
    // Virtual focus is render-time state, so it is settled here, before the
    // pass, rather than in updated(): moved afterwards, it paints one frame
    // stale and schedules a second update to correct it (Lit's change-in-update).
    if (changed.has('_query') || changed.has('_options')) {
      this._listbox.clampToCount();
    }
  }

  updated(changed) {
    super.updated(changed);
    if (changed.has('_open')) {
      this._open ? this._position.show() : this._position.hide();
    }
    if (changed.has('_open') || changed.has('_focused')) {
      if (this._open || this._focused) this._dismiss.activate();
      else this._dismiss.deactivate();
    }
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

  _isSelected(item) {
    return (this.value || []).includes(item.value);
  }

  _toggleItem(item) {
    if (this.disabled || this.readonly || item?.disabled) return;
    const current = [...(this.value || [])];
    const idx = current.indexOf(item.value);

    if (idx >= 0) {
      current.splice(idx, 1);
    } else {
      current.push(item.value);
    }

    this.value = current;
    this._query = '';
    this._listbox.reset();
    this._updateFormValue();

    this.dispatchEvent(
      new CustomEvent('arc-change', {
        detail: { value: this.value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _removeItem(val, e, index = -1) {
    e.stopPropagation();
    if (this.disabled || this.readonly) return;
    const removedButtonFocused =
      e.currentTarget && this.shadowRoot?.activeElement === e.currentTarget;
    const wasOpen = this._open;
    const prevList = this.value || [];
    const removeIdx = index >= 0 ? index : prevList.indexOf(val);
    this.value = prevList.filter((v) => v !== val);
    this._updateFormValue();

    this.dispatchEvent(
      new CustomEvent('arc-change', {
        detail: { value: this.value },
        bubbles: true,
        composed: true,
      }),
    );

    if (removedButtonFocused) {
      this.updateComplete.then(() => {
        const remaining = this.shadowRoot?.querySelectorAll('.ms__tag-remove');
        if (remaining?.length > 0) {
          remaining[Math.min(Math.max(removeIdx, 0), remaining.length - 1)].focus();
        } else {
          if (!wasOpen) this._suppressOpenOnFocus = true;
          this.shadowRoot?.querySelector('.ms__input')?.focus();
          this._suppressOpenOnFocus = false;
        }
      });
    }
  }

  _onInput(e) {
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

  _onFocusIn() {
    this._focused = true;
    if (!this._suppressOpenOnFocus) this._open = true;
  }

  _onKeyDown(e) {
    // Home/End move the text cursor while there is a query; the listbox only
    // gets them when the field is empty.
    const textKeys = (e.key === 'Home' || e.key === 'End') && this._query;
    if (!textKeys && this._listbox.handleKeydown(e)) return;

    switch (e.key) {
      case 'ArrowLeft':
        if (
          e.target.selectionStart === 0 &&
          e.target.selectionEnd === 0 &&
          (this.value || []).length > 0
        ) {
          e.preventDefault();
          this._focusTag((this.value || []).length - 1);
        }
        break;
      case 'Backspace':
        if (!this._query && this.value && this.value.length > 0) {
          this._removeItem(this.value[this.value.length - 1], e);
        }
        break;
    }
  }

  _focusTag(index) {
    this.shadowRoot.querySelectorAll('.ms__tag-remove')[index]?.focus();
  }

  _onTagKeyDown(e, index) {
    const selected = this.value || [];

    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault();
        this._focusTag(Math.max(index - 1, 0));
        break;
      case 'ArrowRight':
        e.preventDefault();
        if (index < selected.length - 1) {
          this._focusTag(index + 1);
        } else {
          this.shadowRoot.querySelector('.ms__input')?.focus();
        }
        break;
      case 'Backspace':
      case 'Delete':
        e.preventDefault();
        this._removeItem(selected[index], e);
        this.updateComplete.then(() => {
          const remaining = this.shadowRoot.querySelectorAll('.ms__tag-remove');
          if (remaining.length > 0) {
            remaining[Math.min(index, remaining.length - 1)].focus();
          } else {
            this.shadowRoot.querySelector('.ms__input')?.focus();
          }
        });
        break;
      case 'Escape':
        e.preventDefault();
        this.shadowRoot.querySelector('.ms__input')?.focus();
        break;
    }
  }

  _getLabel(val) {
    const item = this._normalizedItems.find((i) => i.value === val);
    return item ? item.label : val;
  }

  /** The slotchange DSD swallows; see shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    const filtered = this._filteredItems;
    const selected = this.value || [];
    const showPlaceholder = selected.length === 0 && !this._query;
    const listboxId = `${this._msId}-listbox`;
    const activeId =
      this._open && this._listbox.activeIndex >= 0
        ? `${this._msId}-option-${this._listbox.activeIndex}`
        : undefined;
    const inputId = `${this._msId}-input`;

    return html`
      <div part="base" class="ms__slot-host">
        <slot @slotchange=${this._onSlotChange}></slot>
      </div>
      ${this.label ? html`<label class="ms__label" for=${inputId} part="label">${this.label}</label>` : ''}
      <div
        class="ms__control ${this._focused ? 'ms__control--focused' : ''}"
        @click=${() => this.shadowRoot.querySelector('.ms__input')?.focus()}
        part="control"
      >
        ${selected.map(
          (val, i) => html`
          <span class="ms__tag" part="tag">
            ${this._getLabel(val)}
            <button
              class="ms__tag-remove"
              type="button"
              @click=${(e) => this._removeItem(val, e, i)}
              @keydown=${(e) => this._onTagKeyDown(e, i)}
              aria-label="Remove ${this._getLabel(val)}"
              tabindex="-1"
            ><svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>
          </span>
        `,
        )}
        <input
          id=${inputId}
          class="ms__input"
          type="text"
          role="combobox"
          autocomplete="off"
          .value=${this._query}
          placeholder=${showPlaceholder ? this.placeholder : ''}
          ?disabled=${this.disabled}
          ?readonly=${this.readonly}
          aria-label=${this.label ? nothing : this.placeholder || 'Select options'}
          aria-expanded=${String(this._open)}
          aria-controls=${listboxId}
          aria-activedescendant=${activeId || nothing}
          aria-autocomplete="list"
          @input=${this._onInput}
          @focus=${this._onFocusIn}
          @keydown=${this._onKeyDown}
          part="input"
        />
      </div>
      <div
        id=${listboxId}
        class="ms__dropdown ${this._open ? 'ms__dropdown--open' : ''}"
        role="listbox"
        aria-multiselectable="true"
        part="dropdown"
      >
        ${
          filtered.length > 0
            ? filtered.map((item, i) => {
                const checked = this._isSelected(item);
                return html`
                <div
                  id="${this._msId}-option-${i}"
                  class="ms__option ${i === this._listbox.activeIndex ? 'ms__option--active' : ''} ${item.disabled ? 'ms__option--disabled' : ''}"
                  role="option"
                  aria-selected=${String(checked)}
                  aria-disabled=${item.disabled ? 'true' : nothing}
                  @mousedown=${(e) => e.preventDefault()}
                  @click=${() => this._toggleItem(item)}
                  part="option"
                >
                  <svg class="ms__check ${checked ? 'ms__check--visible' : ''}" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M3.5 8L6.5 11L12.5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                  ${item.label}
                </div>
              `;
              })
            : html`<div class="ms__empty">No results found</div>`
        }
      </div>
    `;
  }
}
