import { LitElement, html, css } from 'lit';
import { DeclaredPropsMixin, flag } from '../shared/props.js';
import { notifyOwner, requestOwnerUpdate } from './hydrate-slots.js';

/**
 * Whether an `arc-option` element refuses selection.
 *
 * Shared because all four consumers need the same answer and all four had the
 * same wrong one: they read the *group's* `disabled` and never the option's
 * (finding #6). Reads the attribute as well as the property: on the slotchange
 * that builds a listbox an arc-option may not have upgraded yet, and an
 * un-upgraded element has no `disabled` property at all.
 *
 * @param {Element | null | undefined} option
 * @returns {boolean}
 */
export function isOptionDisabled(option) {
  if (!option) return false;
  if (typeof option.disabled === 'boolean') return option.disabled;
  const attr = option.getAttribute('disabled');
  return attr !== null && attr !== 'false';
}

/**
 * Individual option element slotted into the segmented control. The `value` attribute identifies
 * the option and the text content becomes the label.
 *
 * Also used inside Select and MultiSelect, where each option provides a value for form submission
 * and its text content becomes the label shown in the dropdown.
 *
 * @tag arc-option
 * @status stable
 * @prop {string} value - The value identifier for this option, used to match against the parent control value.
 * @prop {string} label - Optional display label override. Falls back to the element's text content when unset.
 * @prop {boolean} disabled - When true, dims this option and prevents it from being selected.
 * @slot - Default content.
 */
export class ArcOption extends DeclaredPropsMixin(LitElement) {
  static properties = {
    value: { type: String, reflect: true },
    label: { type: String, noAccessor: true },
    disabled: flag(false),
  };

  static styles = css`
    :host { display: none; }
  `;

  constructor() {
    super();
    this.value = '';
    this._label = undefined;
  }

  /**
   * Display label. Settable via property or attribute, falling back to text
   * content when empty.
   *
   * @returns {string}
   */
  get label() {
    return this._label || this.textContent.trim();
  }

  set label(val) {
    const prev = this.hasUpdated ? (this._label ?? '') : this._label;
    const next = val == null ? '' : String(val);
    if (next === this._label) return;
    this._label = next;
    this.requestUpdate('label', prev);
  }

  /**
   * Consumers render an arc-option's state into *their* shadow DOM (the option
   * itself is `display: none`), so a change here is invisible until the owner
   * re-renders, and nothing else asks it to (finding #6).
   */
  updated(changed) {
    notifyOwner(this, changed, ['disabled', 'value', 'label']);
  }

  _onSlotChange() {
    if (this.hasUpdated) requestOwnerUpdate(this);
  }

  render() {
    return html`<slot @slotchange=${this._onSlotChange}></slot>`;
  }
}
