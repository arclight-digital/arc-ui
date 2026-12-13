import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, flag, oneOf } from '../shared/props.js';

/**
 * Groups multiple toggle switches under a shared label with consistent sizing and disabled state.
 * Supports vertical and horizontal layouts.
 *
 * @tag arc-switch-group
 * @status stable
 * @child arc-toggle
 * @prop {string} label - Group heading rendered as a `<legend>` element.
 * @prop {'vertical' | 'horizontal'} orientation - Layout direction. Vertical stacks toggles, horizontal arranges them in a row.
 * @prop {'sm' | 'md' | 'lg'} size - Size cascaded to all child arc-toggle elements.
 * @prop {boolean} disabled - Disables all child toggles and dims the group.
 * @slot - `arc-toggle` elements.
 * @csspart base - The root element.
 * @csspart fieldset
 * @csspart legend
 * @csspart group
 */
export class ArcSwitchGroup extends DeclaredPropsMixin(LitElement) {
  static properties = {
    label: { type: String },
    orientation: oneOf(['vertical', 'horizontal']),
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),
    disabled: flag(false),
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
      }

      :host([disabled]) {
        opacity: 0.5;
        pointer-events: none;
      }

      fieldset {
        border: none;
        padding: 0;
        margin: 0;
        min-width: 0;
      }

      legend {
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        font-weight: var(--font-label-weight, 600);
        color: var(--text-secondary);
        padding: 0;
        margin-bottom: var(--space-sm);
      }

      .switch-group {
        display: flex;
        flex-direction: column;
        gap: var(--space-sm);
      }

      :host([orientation="horizontal"]) .switch-group {
        flex-direction: row;
        flex-wrap: wrap;
        gap: var(--space-lg);
      }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_onSlotChange' };

  constructor() {
    super();
    this.label = '';
    this._disabledToggles = new WeakSet();
  }

  _syncToggleDisabled(toggle) {
    if (this.disabled) {
      if (toggle.hasAttribute('disabled')) return;
      this._disabledToggles.add(toggle);
      toggle.setAttribute('disabled', '');
    } else if (
      this._disabledToggles.has(toggle) &&
      !toggle.parentElement?.closest('arc-fieldset[disabled], arc-form[disabled]')
    ) {
      this._disabledToggles.delete(toggle);
      toggle.removeAttribute('disabled');
    }
  }

  _onSlotChange(e) {
    const children = e.target
      .assignedElements({ flatten: true })
      .filter((el) => el.tagName === 'ARC-TOGGLE');

    for (const toggle of children) {
      if (this.size) toggle.setAttribute('size', this.size);
      if (this.disabled) this._syncToggleDisabled(toggle);
    }
  }

  updated(changed) {
    super.updated?.(changed);
    const toggles =
      changed.has('size') || changed.has('disabled') ? this.querySelectorAll('arc-toggle') : null;
    if (!toggles) return;

    if (changed.has('size') && this.size) {
      for (const toggle of toggles) {
        toggle.setAttribute('size', this.size);
      }
    }

    if (changed.has('disabled')) {
      for (const toggle of toggles) {
        this._syncToggleDisabled(toggle);
      }
    }
  }

  /** The slotchange DSD swallows; see shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    return html`
      <fieldset ?disabled=${this.disabled} part="base fieldset">
        ${this.label ? html`<legend part="legend">${this.label}</legend>` : ''}
        <div class="switch-group" role="group" aria-label=${this.label || 'Switch group'} part="group">
          <slot @slotchange=${this._onSlotChange}></slot>
        </div>
      </fieldset>
    `;
  }
}
