import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { FormControlMixin } from '../shared/form-control-mixin.js';
import { DismissController } from '../shared/dismiss-controller.js';
import { PositionController } from '../shared/position-controller.js';
import { ListboxController } from '../shared/listbox-controller.js';
import { isOptionDisabled } from '../shared/option.js';
import { managedPanelStyles } from '../shared/position-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, flag, oneOf } from '../shared/props.js';

/**
 * Dropdown select with searchable options, keyboard navigation, and full ARIA listbox semantics
 * for accessible form inputs.
 *
 * @tag arc-select
 * @status stable
 * @child arc-option
 * @requires arc-option
 * @prop {string} value - The currently selected value. Must match one of the child `arc-option` value attributes. Setting this programmatically updates the displayed label and internal selection state.
 * @prop {string} placeholder - Hint text displayed inside the trigger button when no option is selected. Use it to communicate what kind of choice the user should make, such as "Choose a team member..." or "Pick a status". The placeholder disappears once a value is chosen.
 * @prop {string} label - Visible label rendered above the select trigger. Also serves as the accessible name for assistive technologies. Always provide a label for accessibility compliance.
 * @prop {'sm' | 'md' | 'lg'} size - Controls the select trigger size.
 * @prop {string} name - Form field name submitted with the selected value. Required for native form integration via ElementInternals.
 * @prop {boolean} disabled - When true, the select trigger becomes non-interactive: it cannot be opened, focused via keyboard, or clicked. The component renders with reduced opacity to visually convey the unavailable state.
 * @prop {string} error - Error message displayed below the select. When set, the trigger border turns red.
 * @prop {boolean} open - Controls whether the dropdown is visible. Set programmatically to open or close the dropdown. Automatically set to `false` when an option is selected or the user clicks outside. Held at `false` while `disabled`.
 * @fires {CustomEvent<{ value: string, label: string }>} arc-change - Fired when the selected option changes
 * @slot - `arc-option` elements. Read as data: the component renders its own copy of each, and the elements you author stay hidden. Target the rendered copy, by role and text, in tests.
 * @csspart base - The root element.
 * @csspart select
 * @csspart label
 * @csspart trigger - The button that opens the list, showing the chosen value.
 *   Its border, radius and shadow read `--input-border`, `--input-radius` and
 *   `--input-shadow`, so a container such as arc-input-group can draw the box itself.
 * @csspart dropdown
 * @csspart error
 */
export class ArcSelect extends DeclaredPropsMixin(FormControlMixin(LitElement)) {
  static properties = {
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
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),

    error: { type: String },
    open: flag(false, { blockedBy: 'disabled' }),
    _options: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; position: relative; }
      :host([disabled]) { pointer-events: none; opacity: 0.5; }

      .select__label {
        display: block;
        font-family: var(--font-label);
        font-weight: var(--font-label-weight, 600);
        font-size: var(--label-inline-size);
        letter-spacing: var(--label-inline-spacing);
        text-transform: uppercase;
        color: var(--text-muted);
        margin-bottom: var(--space-xs);
      }

      .select__trigger {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100%;
        min-height: var(--touch-min);
        padding: var(--space-sm) var(--space-md);
        font-family: var(--font-body);
        font-size: var(--body-size);
        font-weight: var(--field-weight, 400);
        color: var(--text-primary);
        background: var(--surface-primary);
        --_bdr: var(--border-default);
        border: var(--input-border, 1px solid color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent));
        border-radius: calc(var(--input-radius, var(--radius-md)) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
        cursor: pointer;
        transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
        box-sizing: border-box;
        box-shadow: var(--input-shadow, var(--shadow-inset));
      }

      .select__trigger::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        pointer-events: none;
        background: var(--_bdr);
        clip-path: var(--_sq-ring-md, none);
        transition: background var(--transition-fast);
      }

      .select__trigger:hover:not(:focus-visible) {
        --_bdr: var(--border-bright);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--input-shadow, var(--shadow-inset), var(--interactive-hover));
      }
      .select__trigger:focus-visible {
        outline: none;
        --_bdr: rgba(var(--interactive-rgb), 0.4);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--input-shadow, var(--shadow-inset), var(--interactive-focus));
      }
      :host(:has(.select__trigger:focus-visible)) { filter: var(--_sq-focus-filter, none); }

      :host([open]) .select__trigger {
        --_bdr: rgba(var(--interactive-rgb), 0.4);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--input-shadow, var(--shadow-inset), var(--interactive-focus));
      }

      .select__placeholder { color: var(--text-ghost); }

      /* One line, whatever the width. A narrow select wrapped its value, so
         "2026-09-10" split as "2026-09-" / "10" and the trigger grew a line
         taller (finding #116). The same rule arc-tree-select already had. */
      .select__value,
      .select__placeholder {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        text-align: start;
      }

      .select__chevron {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 16px;
        height: 16px;
        flex-shrink: 0;
        margin-inline-start: var(--space-xs);
        color: var(--text-muted);
        transition:
          transform var(--duration-base) var(--ease-out),
          color var(--transition-fast);
      }
      .select__trigger:hover .select__chevron { color: var(--text-primary); }
      :host([open]) .select__chevron {
        transform: rotate(180deg);
        color: var(--interactive);
      }

      /* Resting position for a dropdown PositionController hasn't adopted:
         pre-upgrade and in prism's static HTML export. Once managed, the
         controller writes fixed viewport coordinates and the panel paints in
         the top layer, so it no longer clips at a viewport edge or inside an
         overflow:hidden ancestor. */
      .select__dropdown {
        position: absolute;
        top: 100%;
        inset-inline-start: 0;
        inset-inline-end: 0;
        margin-top: var(--space-xs);
        background: var(--surface-overlay);
        border: 1px solid var(--border-default);
        border-radius: var(--radius-md);
        box-shadow: var(--shadow-overlay);
        max-height: 240px;
        overflow-y: auto;
        overflow-x: hidden;
        z-index: var(--z-dropdown);
        display: none;
        opacity: 0;
        transform: translateY(-4px) scale(0.98);
        transition:
          opacity var(--duration-fast) var(--ease-in),
          transform var(--duration-fast) var(--ease-in),
          display var(--duration-fast) var(--ease-in);
        transition-behavior: allow-discrete;
      }

      :host([open]) .select__dropdown {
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
        :host([open]) .select__dropdown {
          opacity: 0;
          transform: translateY(-4px) scale(0.98);
        }
      }

      .select__dropdown::before {
        content: '';
        display: block;
        height: 1px;
        background: var(--divider-glow);
      }

      .select__option {
        display: block;
        width: 100%;
        min-height: var(--touch-min);
        padding: var(--touch-pad) var(--space-md);
        font-family: var(--font-body);
        font-size: var(--body-size);
        color: var(--text-secondary);
        background: none;
        border: none;
        cursor: pointer;
        text-align: start;
        transition: background var(--transition-fast), color var(--transition-fast);
      }

      .select__option:hover:not(.select__option--disabled),
      .select__option--active {
        background: rgba(var(--interactive-rgb), 0.08);
        color: var(--text-primary);
        outline: none;
      }

      /* Per-option disabled (finding #6). It stays rendered and stays counted,
         hiding it would silently renumber the list under aria-activedescendant. */
      .select__option--disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .select__option[aria-selected="true"] {
        color: var(--interactive);
      }

      /* Sizes */
      :host([size="sm"]) .select__trigger { padding: var(--space-xs) var(--space-sm); font-size: var(--_text-sm); }
      :host([size="sm"]) .select__label { font-size: calc(var(--label-inline-size) - 1px); }
      :host([size="lg"]) .select__trigger { padding: var(--space-md) var(--space-lg); font-size: var(--_text-md); }

      /* Error state */
      .select--error .select__trigger {
        border-color: var(--color-error);
      }

      .select--error .select__trigger:focus-visible,
      :host([open]) .select--error .select__trigger {
        border-color: var(--color-error);
        box-shadow: var(--input-shadow, var(--interactive-focus-error));
      }

      .select__error {
        font-size: var(--_text-xs);
        color: var(--color-error);
        line-height: var(--ui-lh);
        margin-top: var(--space-xs);
      }

      .select__slot-host { display: none; }
    `,
    managedPanelStyles('select__dropdown', {
      closedTransform: 'translateY(-4px) scale(0.98)',
      duration: 'var(--duration-fast)',
    }),
  ];

  static _idCounter = 0;

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_onSlotChange' };

  constructor() {
    super();
    this._selectId = `select-${++ArcSelect._idCounter}`;
    this.value = '';
    this.placeholder = 'Select...';
    this.label = '';
    this.name = '';
    this.disabled = false;
    this.error = '';
    this._options = [];
    this._dismiss = new DismissController(this, {
      onDismiss: () => {
        this.open = false;
      },
    });
    this._position = new PositionController(this, {
      anchor: () => this.shadowRoot?.querySelector('.select__trigger'),
      floating: () => this.shadowRoot?.querySelector('.select__dropdown'),
      // The dropdown belongs directly under its trigger and spans its width, so
      // there is no cross-axis alignment choice to make: only whether it has
      // room below, which flip decides.
      matchWidth: true,
      offset: 4,
    });
    this._listbox = new ListboxController(this, {
      getItemCount: () => this._options.length,
      isOpen: () => this.open,
      onOpen: () => {
        if (!this.disabled && !this.readonly) this.open = true;
      },
      onClose: () => {
        this.open = false;
        // Virtual focus means the trigger never lost real focus, so there is
        // nothing to restore, but a click-opened select may not have had it.
        this.shadowRoot.querySelector('.select__trigger')?.focus();
      },
      onSelect: (i) => this._selectOption(this._options[i]),
      optionId: (i) => `${this._selectId}-opt-${i}`,
      scrollContainer: () => this.shadowRoot?.querySelector('.select__dropdown'),
      // A select has no text field of its own, so letter keys can mean
      // "jump to the option starting with this", as a native select does.
      typeahead: true,
      getItemLabel: (i) => this._options[i]?.label ?? '',
      isItemDisabled: (i) => isOptionDisabled(this._options[i]),
    });
  }

  willUpdate(changed) {
    super.willUpdate(changed);
    const blocked =
      (changed.has('readonly') && this.readonly) || (changed.has('disabled') && this.disabled);
    if (blocked && this.open) {
      this.open = false;
    }
    // Virtual focus is render-time state, so it is settled here, before the
    // pass, rather than in updated(): moved afterwards, it paints one frame
    // stale and schedules a second update to correct it (Lit's change-in-update).
    if (changed.has('open') || blocked) {
      if (this.open) {
        // Open onto the selected option unless ListboxController already chose
        // an active option (e.g. closed typeahead or ArrowUp onto the last item).
        if (this._listbox.activeIndex < 0) {
          const selected = this._options.findIndex((o) => o.value === this.value);
          if (selected >= 0) this._listbox.setActive(selected);
        }
      } else {
        this._listbox.reset();
      }
    }
    if (changed.has('_options')) this._listbox.clampToCount();
  }

  updated(changed) {
    super.updated(changed);
    if (changed.has('open')) {
      if (this.open) {
        this._dismiss.activate();
        this._position.show();
      } else {
        this._dismiss.deactivate();
        this._position.hide();
      }
    }
    // Options arriving or filtering out changes the panel's height, which can
    // change whether it still fits below the trigger.
    if (changed.has('_options') && this.open) this._position.show();
  }

  _onSlotChange(e) {
    this._options = e.target
      .assignedElements({ flatten: true })
      .filter((el) => el.tagName === 'ARC-OPTION');
  }

  _toggleOpen() {
    if (this.disabled || this.readonly) return;
    this.open = !this.open;
  }

  _selectOption(opt) {
    // arc-option's own `disabled`: every path in has to read it, not just the
    // keyboard one the controller covers (finding #6).
    if (this.disabled || this.readonly || isOptionDisabled(opt)) return;
    this.value = opt.value;
    this.open = false;
    this._updateFormValue();
    this.dispatchEvent(
      new CustomEvent('arc-change', {
        detail: { value: opt.value, label: opt.label },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _handleTriggerKeydown(e) {
    if (this.disabled || this.readonly) return;
    if (this._listbox.handleKeydown(e)) return;

    // Space and Enter open a closed select, and Space selects the active option
    // in an open one. Enter-when-open is already handled above.
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!this.open) {
        this.open = true;
      } else if (this._listbox.activeIndex >= 0) {
        this._selectOption(this._options[this._listbox.activeIndex]);
      }
    }
  }

  get _selectedLabel() {
    const selected = this._options.find((o) => o.value === this.value);
    return selected ? selected.label : '';
  }

  /** The slotchange DSD swallows; see shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    const display = this._selectedLabel;

    const hasError = !!this.error;
    const listboxId = `${this._selectId}-listbox`;
    const labelId = `${this._selectId}-label`;
    const triggerId = `${this._selectId}-trigger`;

    return html`
      <div class="select ${hasError ? 'select--error' : ''}" part="base select">
        <div class="select__slot-host">
          <slot @slotchange=${this._onSlotChange}></slot>
        </div>
        ${this.label ? html`<span id=${labelId} class="select__label" part="label">${this.label}</span>` : ''}
        <button
          id=${triggerId}
          class="select__trigger"
          role="combobox"
          ?disabled=${this.disabled}
          aria-expanded=${this.open ? 'true' : 'false'}
          aria-haspopup="listbox"
          aria-controls=${listboxId}
          aria-activedescendant=${(this.open && this._listbox.activeDescendantId) || nothing}
          aria-labelledby=${this.label ? labelId : nothing}
          aria-label=${this.label ? nothing : this.placeholder || 'Select an option'}
          @click=${this._toggleOpen}
          @keydown=${this._handleTriggerKeydown}
          part="trigger"
        >
          ${
            display
              ? html`<span class="select__value">${display}</span>`
              : html`<span class="select__placeholder">${this.placeholder}</span>`
          }
          <span class="select__chevron" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </span>
        </button>
        <div id=${listboxId} class="select__dropdown" role="listbox" part="dropdown">
          ${this._options.map(
            (opt, i) => html`
            <div
              id="${this._selectId}-opt-${i}"
              class="select__option ${i === this._listbox.activeIndex ? 'select__option--active' : ''} ${isOptionDisabled(opt) ? 'select__option--disabled' : ''}"
              role="option"
              aria-selected=${opt.value === this.value ? 'true' : 'false'}
              aria-disabled=${isOptionDisabled(opt) ? 'true' : nothing}
              @mousedown=${(e) => e.preventDefault()}
              @click=${() => this._selectOption(opt)}
              part="option"
            >${opt.label}</div>
          `,
          )}
        </div>
        ${hasError ? html`<span class="select__error" role="alert" part="error">${this.error}</span>` : ''}
      </div>
    `;
  }
}
