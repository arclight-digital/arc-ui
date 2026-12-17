import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, flag } from '../shared/props.js';
import { cascadedDisabled } from '../shared/form-control-mixin.js';
import { sanitizeUrl } from '../shared/sanitize-markup.js';

const DISABLEABLE_TAGS = new Set([
  'INPUT',
  'SELECT',
  'TEXTAREA',
  'BUTTON',
  'ARC-BUTTON',
  'ARC-ICON-BUTTON',
  'ARC-SEARCH',
]);

/**
 * Form wrapper with built-in validation, error aggregation, and submit handling. Composes Input,
 * Textarea, and Button into one data-entry workflow.
 *
 * @tag arc-form
 * @child arc-button
 * @status stable
 * @prop {string} action - Form action URL for native form submission. When set, a valid submit navigates to this URL with the browser's own form submission, carrying the same entries as `arc-submit`'s `formData`.
 * @prop {string} method - HTTP method for native form submission (GET or POST). Only applies when action is set.
 * @prop {boolean} novalidate - When true, skips built-in constraint validation on submit. Use this when you need to implement a fully custom validation flow while still using Form for data serialisation.
 * @prop {boolean} loading - Marks an asynchronous submission in progress. Submits are ignored, the form dims and stops taking pointer input, and every `arc-button` with `type="submit"` inside it shows its spinner and is disabled. Clearing it releases only the buttons it set.
 * @prop {boolean} disabled - Disables the entire form, propagating the disabled state to every child field. Useful for read-only previews or while awaiting permissions.
 * @prop {boolean} errorSummary - When true, renders an aggregated list of validation errors above the submit area after a failed submission attempt. Set to false to handle error display manually.
 * @fires {CustomEvent<{ values: Record<string, unknown>, formData: FormData, valid: boolean }>} arc-submit - Fired on valid form submission with serialized form data
 * @fires {CustomEvent<{ errors: Array<{ name: string, message: string, element: Element }> }>} arc-invalid - Fired when validation fails, with error details
 * @fires {CustomEvent<void>} arc-reset - Fired when the form is reset via the .reset() method
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart form
 * @csspart layout
 * @csspart errors
 */
export class ArcForm extends DeclaredPropsMixin(LitElement) {
  static properties = {
    action: { type: String },
    method: { type: String },
    novalidate: flag(false),
    loading: flag(false),
    disabled: flag(false),
    errorSummary: flag(true, { attribute: 'error-summary', negative: 'no-error-summary' }),
    _errors: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; font-family: var(--font-body); }

      form {
        display: contents;
      }

      .form-layout {
        display: flex;
        flex-direction: column;
        gap: var(--space-md);
      }

      ::slotted(*) {
        margin: 0;
      }

      /* Loading state */
      :host([loading]) .form-layout {
        pointer-events: none;
        opacity: 0.7;
      }

      /* Disabled state */
      :host([disabled]) .form-layout {
        pointer-events: none;
        opacity: 0.5;
      }

      /* Error summary */
      .form-errors {
        border: 1px solid var(--feedback-error-border);
        border-radius: var(--radius-md);
        background: rgba(var(--color-error-rgb), 0.06);
        padding: var(--space-sm) var(--space-md);
        margin-bottom: var(--space-sm);
      }

      .form-errors__title {
        font-family: var(--font-label);
        font-size: var(--_text-xs);
        font-weight: var(--font-label-weight, 600);
        letter-spacing: var(--label-spacing);
        text-transform: uppercase;
        color: var(--color-error);
        margin: 0 0 var(--space-xs) 0;
      }

      .form-errors__list {
        margin: 0;
        padding: 0 0 0 var(--space-md);
        font-size: var(--_text-sm);
        color: var(--color-error);
        line-height: var(--body-lh);
      }
    `,
  ];

  constructor() {
    super();
    this.action = '';
    this.method = '';
    this.disabled = false;
    this._errors = [];
    // Controls this form disabled via its own `disabled` prop, so removing a
    // control or re-enabling leaves individually disabled children untouched
    // while coordinating with nested <arc-fieldset> via shared cascadedDisabled.
    this._ownCascaded = new Set();
    // Controls this form has written an error onto, so it can clear its own
    // messages without clobbering ones the consumer set.
    this._flagged = new WeakSet();
    // Submit buttons this form put in their loading state, so clearing
    // `loading` releases only those — even if a button's `type` changed.
    this._loadingButtons = new Set();
    // The entries an action-mode submit validated, held for the `formdata`
    // event that follows it.
    this._pendingFormData = null;
    this._onKeyDown = this._onKeyDown.bind(this);
  }

  connectedCallback() {
    super.connectedCallback();
    this.addEventListener('keydown', this._onKeyDown);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener('keydown', this._onKeyDown);
  }

  /**
   * Implicit submission: Enter in a slotted single-line input submits the
   * form. The browser only provides this for controls associated with the
   * form element itself, which never happens across shadow boundaries.
   */
  _onKeyDown(e) {
    if (this.loading || this.disabled) return;
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key !== 'Enter' || e.defaultPrevented) return;
    const target = e.composedPath()[0];
    if (!target || target.tagName !== 'INPUT') return;
    if (
      ['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'range', 'color'].includes(
        target.type,
      )
    )
      return;
    e.preventDefault();
    this.submit();
  }

  /** Gather all form controls and propagate disabled */
  _getFormControls() {
    const slot = this.shadowRoot.querySelector('slot');
    const children = slot ? slot.assignedElements({ flatten: true }) : [];
    const controls = [];

    const gather = (elements) => {
      for (const el of elements) {
        // Any ARC form-associated control (FormControlMixin) participates.
        if (el.tagName?.startsWith('ARC-') && el.constructor?.formAssociated) {
          controls.push(el);
        }
        // Descend unconditionally. An element's `children` are its *light* DOM
        // whether or not it has a shadow root, so the old `!el.shadowRoot`
        // guard didn't skip shadow content; it skipped the light content of
        // every wrapper that has a shadow root, which is every ARC layout
        // component. Controls inside <arc-fieldset>, <arc-card> or any grid
        // were invisible to the form: not validated, not serialized, not
        // disabled with it.
        if (el.children?.length) {
          gather([...el.children]);
        }
      }
    };

    gather(children);
    return controls;
  }

  _isDisableableControl(el) {
    if (!el || !el.tagName) return false;
    if (DISABLEABLE_TAGS.has(el.tagName)) return true;
    return !!(el.constructor?.formAssociated || customElements.get(el.localName)?.formAssociated);
  }

  _syncDisabled() {
    for (const el of this.querySelectorAll('*')) {
      if (this._isDisableableControl(el)) {
        if (el.shadowRoot && !el.hasUpdated) {
          customElements
            .whenDefined(el.localName)
            .then(() => el.updateComplete)
            .then(() => this._syncDisabledControl(el));
        } else {
          this._syncDisabledControl(el);
        }
      } else if (el.localName.includes('-') && !customElements.get(el.localName)) {
        customElements
          .whenDefined(el.localName)
          .then(() => el.updateComplete)
          .then(() => {
            if (this._isDisableableControl(el)) this._syncDisabledControl(el);
          });
      }
    }
    this._releaseDetachedCascaded();
  }

  _syncDisabledControl(el) {
    if (!this.contains(el)) return;
    if (this.disabled) {
      if (el.hasAttribute('disabled')) return;
      cascadedDisabled.add(el);
      this._ownCascaded.add(el);
      el.setAttribute('disabled', '');
    } else if (
      cascadedDisabled.has(el) &&
      !el.parentElement?.closest('arc-fieldset[disabled], arc-form[disabled]')
    ) {
      cascadedDisabled.delete(el);
      this._ownCascaded.delete(el);
      el.removeAttribute('disabled');
    } else {
      this._ownCascaded.delete(el);
    }
  }

  _releaseDetachedCascaded() {
    for (const el of [...this._ownCascaded]) {
      if (this.contains(el) && this.disabled) continue;
      this._ownCascaded.delete(el);
      if (
        cascadedDisabled.has(el) &&
        !el.parentElement?.closest('arc-fieldset[disabled], arc-form[disabled]')
      ) {
        cascadedDisabled.delete(el);
        el.removeAttribute('disabled');
      }
    }
  }

  firstUpdated() {
    this._onSlotChange();
  }

  _onSlotChange() {
    if (this.disabled) this._syncDisabled();
    else if (this._ownCascaded.size) this._releaseDetachedCascaded();
    if (this.loading) this._syncLoading();
  }

  updated(changed) {
    super.updated(changed);

    if (changed.has('disabled')) this._syncDisabled();

    if (changed.has('loading')) this._syncLoading();
  }

  /**
   * Put every slotted `arc-button type="submit"` in its loading state while the
   * form is loading: spinner shown, button disabled. A server-rendered button
   * that hasn't hydrated waits for its own first update, so its first client
   * render matches the server's.
   */
  _syncLoading() {
    if (!this.loading) {
      for (const button of [...this._loadingButtons]) {
        this._loadingButtons.delete(button);
        button.removeAttribute('loading');
      }
      return;
    }
    for (const button of this.querySelectorAll('arc-button')) {
      if ((button.type ?? button.getAttribute('type')) !== 'submit') continue;
      if (button.shadowRoot && !button.hasUpdated) {
        customElements
          .whenDefined('arc-button')
          .then(() => button.updateComplete)
          .then(() => this._syncLoadingButton(button));
      } else {
        this._syncLoadingButton(button);
      }
    }
  }

  _syncLoadingButton(button) {
    if (this.loading) {
      if (!this.contains(button)) return;
      if ((button.type ?? button.getAttribute('type')) !== 'submit') return;
      if (button.hasAttribute('loading')) return;
      this._loadingButtons.add(button);
      button.setAttribute('loading', '');
    } else if (this._loadingButtons.has(button)) {
      this._loadingButtons.delete(button);
      button.removeAttribute('loading');
    }
  }

  /**
   * Action mode: add the fields to the native submission.
   *
   * The controls are light DOM and the `<form>` is in the shadow root, so none
   * of them is associated with it, and the browser's own entry list is empty.
   * `formdata` fires while the browser builds that list, after `submit` was not
   * cancelled, so the entries appended here are exactly what `arc-submit`
   * reported.
   */
  _onFormData(e) {
    const data = this._pendingFormData ?? this._collectValues().formData;
    this._pendingFormData = null;
    for (const [name, value] of data) e.formData.append(name, value);
  }

  _collectValues() {
    const controls = this._getFormControls();
    const values = {};
    const formData = new FormData();
    const errors = [];

    for (const control of controls) {
      if (control.disabled || control.hasAttribute('disabled')) continue;

      const attrName = control.getAttribute('name') || control.name || '';
      const name = attrName || control.label || control.tagName.toLowerCase();

      if (typeof control.checked === 'boolean') {
        values[name] = control.checked;
        if (attrName && control.checked) {
          const fv =
            typeof control._formValue === 'function' ? control._formValue() : control.value || 'on';
          if (fv != null) formData.append(attrName, String(fv));
        }
      } else {
        if (Array.isArray(control.files)) {
          values[name] = [...control.files];
        } else if (typeof control.low === 'number' && typeof control.high === 'number') {
          values[name] = { low: control.low, high: control.high };
        } else {
          values[name] = control.value ?? '';
        }
        if (attrName) {
          if (typeof control._formValue === 'function') {
            const fv = control._formValue();
            if (typeof FormData !== 'undefined' && fv instanceof FormData) {
              for (const [entryKey, entryVal] of fv.entries()) {
                formData.append(entryKey, entryVal);
              }
            } else if (fv != null) {
              formData.append(attrName, String(fv));
            }
          } else {
            formData.append(attrName, control.value ?? '');
          }
        }
      }

      // Ask the control, don't re-derive. Every form-associated ARC control
      // runs constraint validation through FormControlMixin (or owns the flags
      // itself via autoValidates = false), so its own validity is the answer.
      // The form used to re-implement `required` here with a string trim that
      // only understood text and checkboxes; it called a date range with both
      // ends unset valid, and a multi-select's array `[]` truthy-non-empty.
      if (control.checkValidity && !control.checkValidity()) {
        const message = control.validationMessage || `${control.label || name} is required`;
        errors.push({ name, message, element: control });
        if (typeof control.error !== 'undefined') {
          control.error = message;
          this._flagged.add(control);
        }
      } else if (this._flagged.has(control)) {
        // Only clear what this form put there. A consumer's own error string
        // (a server-side rejection, say) survives a later submit.
        control.error = '';
        this._flagged.delete(control);
      }
    }

    return { values, formData, errors, valid: errors.length === 0 };
  }

  _handleSubmit(e) {
    if (this.loading || this.disabled) {
      e.preventDefault();
      return;
    }

    const { values, formData, errors, valid } = this._collectValues();

    if (!valid && !this.novalidate) {
      e.preventDefault();
      this._errors = errors;
      this.dispatchEvent(
        new CustomEvent('arc-invalid', {
          detail: { errors },
          bubbles: true,
          composed: true,
        }),
      );
      return;
    }

    this._errors = [];

    // Native form submission: dispatch cancelable arc-submit first so listeners
    // can call preventDefault() to veto navigation; otherwise _onFormData adds
    // these entries to what the browser sends.
    if (sanitizeUrl(this.action)) {
      const ev = new CustomEvent('arc-submit', {
        detail: { values, formData, valid },
        bubbles: true,
        composed: true,
        cancelable: true,
      });
      this.dispatchEvent(ev);
      if (ev.defaultPrevented) {
        e.preventDefault();
        this._pendingFormData = null;
        return;
      }
      this._pendingFormData = formData;
      return;
    }

    // JS-only mode: prevent default and let the listener handle it
    e.preventDefault();
    this.dispatchEvent(
      new CustomEvent('arc-submit', {
        detail: { values, formData, valid },
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
  }

  /**
   * Submit the form as though its submit button had been pressed: validation
   * runs, and `arc-submit` fires cancelably.
   *
   * The path for a submit control the form cannot own: a wizard's "Next" in a
   * parent toolbar, a keyboard shortcut, since a button outside the form does
   * not trigger it. Routed through the real `<form>` so action-mode submits
   * still navigate.
   *
   * @returns {void}
   */
  submit() {
    // Route through the real <form> so action-mode submits actually navigate;
    // requestSubmit() fires a genuine cancelable submit event into
    // _handleSubmit. Fallback keeps JS-only mode working pre-render.
    const form = this.shadowRoot?.querySelector('form');
    if (form) {
      form.requestSubmit();
    } else {
      this._handleSubmit(new Event('submit', { cancelable: true }));
    }
  }

  /**
   * Reset every child control to the state it had when it first connected,
   * and clear error display.
   *
   * Delegates to each control's formResetCallback: the same path a native
   * form.reset() takes, which never reaches these controls because they live
   * in this element's light DOM rather than inside the shadow <form>. The form
   * used to blank them instead (`value = ''`, `checked = false`), which is not
   * what reset means: a control that shipped with a default lost it, and a
   * non-string value (a multi-select's array, a date range's object) was left
   * untouched entirely.
   *
   * @returns {void}
   */
  reset() {
    const controls = this._getFormControls();

    for (const control of controls) {
      if (typeof control.error !== 'undefined') {
        control.error = '';
      }
      control.formResetCallback?.();
    }

    this._flagged = new WeakSet();
    this._errors = [];

    this.dispatchEvent(
      new CustomEvent('arc-reset', {
        bubbles: true,
        composed: true,
      }),
    );
  }

  render() {
    return html`
      <form
        part="base form"
        action=${sanitizeUrl(this.action) || nothing}
        method=${this.method || nothing}
        ?novalidate=${this.novalidate}
        @submit=${this._handleSubmit}
        @formdata=${this._onFormData}
      >
        <div class="form-layout" part="layout">
          ${
            this.errorSummary && this._errors.length > 0
              ? html`
            <div class="form-errors" role="alert" part="errors">
              <p class="form-errors__title">Please fix the following errors</p>
              <ul class="form-errors__list">
                ${this._errors.map((err) => html`<li>${err.message}</li>`)}
              </ul>
            </div>
          `
              : nothing
          }
          <slot @slotchange=${this._onSlotChange}></slot>
        </div>
      </form>
    `;
  }
}
