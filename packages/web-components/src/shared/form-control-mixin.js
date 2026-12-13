/**
 * FormControlMixin: standard ElementInternals form participation for input
 * components. Gives every consumer:
 *
 *   - formAssociated + attachInternals (this._internals)
 *   - native <form> value submission via _updateFormValue()
 *   - formDisabledCallback: <fieldset disabled> / <form disabled> works
 *   - formResetCallback: form.reset() restores the initial state
 *   - formStateRestoreCallback: bfcache/autofill restore
 *   - form/validity/validationMessage/checkValidity/reportValidity passthrough
 *
 * Consuming components:
 *   - call _updateFormValue() whenever their public value changes
 *   - override _formValue() when the submitted value isn't `this.value`
 *     (e.g. checkbox submits value-when-checked / null)
 *   - override _formResetState()/_applyFormState() when reset needs more than
 *     restoring `value` (e.g. checked flags, selected arrays)
 *   - may call _setValidity(flags, message, anchor) for constraint validation
 *
 * It also marks the host with `data-arc-editing` while a text-entry element in
 * its shadow root holds focus. Retargeting means an outside listener sees
 * `<arc-textarea>` rather than the `<textarea>` inside it, and no selector
 * crosses a shadow boundary, so without the marker there is no way to tell from
 * the outside that a keypress landed in a text field, which is how a bare-key
 * shortcut ends up firing mid-sentence. See shared/editing-target.js, whose
 * isEditingTarget() is the more reliable check where an event is available.
 */
import { isEditingNode, setEditingMarker } from './editing-target.js';
import { flag } from './props.js';

const VALIDATION_ANCHOR_SELECTOR =
  'input:not([type="hidden"]):not(:disabled), textarea:not(:disabled), select:not(:disabled), button:not(:disabled), [tabindex]:not([tabindex="-1"]), [role="combobox"], [role="listbox"], [role="slider"], [role="checkbox"], [role="switch"], [role="radio"]';

/**
 * @template {new (...args: any[]) => HTMLElement} T
 * @param {T} superClass
 */
export const FormControlMixin = (superClass) =>
  class extends superClass {
    static formAssociated = true;

    /**
     * Lit merges static properties up the prototype chain, so every consumer
     * gets these without declaring them. `required` participates in constraint
     * validation below; `readonly` reflects for styling and is enforced by
     * each component's interaction handlers (the mixin can't know which
     * gestures mutate state).
     */
    static properties = {
      // flag(), unlike `disabled`. The exclusion in props.js is specifically
      // about form-associated *platform* semantics: a `disabled` content
      // attribute that is merely present makes the element actually disabled
      // per the HTML spec, and formDisabledCallback assigns the property back,
      // so no converter can win. Neither of these is platform-mapped:
      // `required` is enforced by _computeValidity() below and `readonly` by
      // each component's own interaction handlers, so the stock converter buys
      // nothing here and costs the usual bug: `required="false"` read as true,
      // blocking submission of a form the author meant to leave optional.
      // Finding #48's shape, across all 26 form controls at once.
      required: flag(false),
      readonly: flag(false),
    };

    /**
     * Intercept `disabled` property declarations so reflection is controlled
     * by the mixin rather than Lit's generic `reflect: true`. That lets an
     * ancestor `<fieldset disabled>` make `this.disabled === true` via
     * `formDisabledCallback(true)` WITHOUT writing a `disabled=""` content
     * attribute onto the host (which per HTML §4.10.18.5 would make the
     * element self-disabled and prevent `formDisabledCallback(false)` when
     * the fieldset is re-enabled).
     */
    static createProperty(name, options) {
      if (name === 'disabled') {
        super.createProperty(name, {
          ...options,
          type: Boolean,
          converter: undefined,
          reflect: false,
          noAccessor: true,
        });
        return;
      }
      super.createProperty(name, options);
    }

    constructor() {
      super();
      this._internals = this.attachInternals();
      this.__ownDisabled = false;
      this.__fieldsetDisabled = false;
      this.__reflectOwnDisabled = false;
      this.__reflectingDisabled = false;
      this.__anchorSynced = false;
      // Sync own `disabled` attribute reflection before render, and bind a
      // real validation anchor as soon as the shadow root renders once.
      this.addController({
        hostUpdate: () => {
          if (this.__reflectOwnDisabled) {
            this.__reflectOwnDisabled = false;
            this._syncDisabledAttribute();
          }
        },
        hostUpdated: () => {
          if (!this.__anchorSynced) {
            this.__anchorSynced = true;
            if (this.constructor.autoValidates !== false && !this._internals.validity.valid) {
              this._syncRequiredValidity();
            }
          }
        },
      });
      // Bound once so the same reference removes cleanly on disconnect.
      this.__onEditingFocusIn = (e) => {
        setEditingMarker(this, isEditingNode(e.composedPath()[0]));
      };
      this.__onEditingFocusOut = () => setEditingMarker(this, false);
    }

    /** Effective disabled state: own `disabled` attribute/property OR disabled `<fieldset>`. */
    get disabled() {
      return Boolean(this.__ownDisabled || this.__fieldsetDisabled);
    }

    set disabled(value) {
      const next = Boolean(value);
      const old = this.disabled;
      this.__ownDisabled = next;
      this.__reflectOwnDisabled = true;
      if (!next && this.__fieldsetDisabled && !this.hasAttribute?.('disabled')) {
        try {
          if (typeof this.matches === 'function' && !this.matches(':disabled')) {
            this.__fieldsetDisabled = false;
          }
        } catch {
          // Non-DOM / SSR environments.
        }
      }
      this.requestUpdate('disabled', old);
    }

    attributeChangedCallback(name, old, value) {
      if (name === 'disabled' && this.__reflectingDisabled) return;
      super.attributeChangedCallback(name, old, value);
    }

    _syncDisabledAttribute() {
      if (typeof this.setAttribute !== 'function') return;
      if (this.__ownDisabled) {
        if (!this.hasAttribute('disabled')) {
          this.__reflectingDisabled = true;
          try {
            this.setAttribute('disabled', '');
          } finally {
            this.__reflectingDisabled = false;
          }
        }
      } else {
        if (this.hasAttribute('disabled')) {
          this.__reflectingDisabled = true;
          try {
            this.removeAttribute('disabled');
          } finally {
            this.__reflectingDisabled = false;
          }
        }
        // If our own `disabled` attribute was just removed while still inside
        // a disabled `<fieldset>`, `:disabled` remains true even though the
        // platform does not fire `formDisabledCallback` on a no-op transition.
        if (typeof this.matches === 'function') {
          try {
            const stillDisabled = this.matches(':disabled');
            if (stillDisabled !== this.__fieldsetDisabled) {
              const old = this.disabled;
              this.__fieldsetDisabled = stillDisabled;
              if (this.disabled !== old) this.requestUpdate('disabled', old);
            }
          } catch {
            // Non-DOM / SSR environments.
          }
        }
      }
    }

    connectedCallback() {
      super.connectedCallback();
      // Capture the reset baseline on first connect
      if (this.__resetState === undefined) {
        this.__resetState = this._formResetState();
      }
      // A parse-time `required` attribute must be visible to checkValidity()
      // before any value change triggers _updateFormValue.
      if (this.constructor.autoValidates !== false) this._syncRequiredValidity();
      // focusin/focusout are composed, so they cross the shadow boundary and
      // arrive here with the real focused node still at the head of the path.
      // Focus moving between two elements inside fires focusout then focusin, so
      // the marker is dropped and re-set within the same task, nothing can
      // observe the gap.
      this.addEventListener('focusin', this.__onEditingFocusIn);
      this.addEventListener('focusout', this.__onEditingFocusOut);
    }

    disconnectedCallback() {
      super.disconnectedCallback?.();
      this.removeEventListener('focusin', this.__onEditingFocusIn);
      this.removeEventListener('focusout', this.__onEditingFocusOut);
      setEditingMarker(this, false);
    }

    /**
     * Focusable shadow-DOM element passed as the 3rd `anchor` argument to
     * `ElementInternals.setValidity()` so native `reportValidity()` and form
     * submission can focus the control and position the validation bubble.
     * Override to target a specific internal control.
     *
     * @returns {HTMLElement | undefined}
     */
    _validationAnchor() {
      return /** @type {HTMLElement | undefined} */ (
        this.shadowRoot?.querySelector(VALIDATION_ANCHOR_SELECTOR) ?? undefined
      );
    }

    /**
     * Forward programmatic `focus()` calls to the primary interactive element
     * inside the shadow root.
     *
     * @param {FocusOptions} [options]
     * @returns {void}
     */
    focus(options) {
      const target = this._validationAnchor();
      if (target && typeof target.focus === 'function') {
        target.focus(options);
        return;
      }
      super.focus(options);
    }

    /** State captured for form.reset(). Override for non-`value` controls. */
    _formResetState() {
      return { value: this.value };
    }

    /** Apply captured state on reset/restore. Override alongside _formResetState. */
    _applyFormState(state) {
      Object.assign(this, state);
    }

    /** The value submitted with the form. Override when it isn't `this.value`. */
    _formValue() {
      return this.value ?? null;
    }

    /**
     * Components that run their own constraint-validation logic (pattern
     * checks, range checks) opt out of the automatic required sync by
     * overriding this to false, and own the whole validity flag set instead.
     */
    static autoValidates = true;

    /** Whether a submitted value counts as empty for `required`. */
    _formValueIsEmpty(value) {
      if (value == null || value === '') return true;
      if (Array.isArray(value)) return value.length === 0;
      if (typeof FormData !== 'undefined' && value instanceof FormData) {
        return [...value.keys()].length === 0;
      }
      return false;
    }

    /** valueMissing tracks required + emptiness; readonly controls are barred per HTML §4.10.21.2. */
    _syncRequiredValidity() {
      if (this.required && !this.readonly && this._formValueIsEmpty(this._formValue())) {
        this._setValidity(
          { valueMissing: true },
          'Please fill out this field.',
          this._validationAnchor(),
        );
      } else {
        this._setValidity({});
      }
    }

    /** Sync the current value into the form. Call on every value change. */
    _updateFormValue() {
      this._internals.setFormValue(this._formValue());
      if (this.constructor.autoValidates !== false) this._syncRequiredValidity();
    }

    /**
     * Constraint-validation passthrough with a stable signature.
     *
     * @param {ValidityStateFlags} [flags]
     * @param {string} [message]
     * @param {HTMLElement} [anchor]
     */
    _setValidity(flags = {}, message = '', anchor = undefined) {
      const invalid = Object.values(flags).some(Boolean);
      const resolvedAnchor = invalid ? (anchor ?? this._validationAnchor()) : undefined;
      this._internals.setValidity(flags, message, resolvedAnchor);
    }

    updated(changed) {
      super.updated?.(changed);
      // Programmatic value/name changes must reach the form: most controls only
      // call _updateFormValue() from their interaction handlers, and FormData
      // controls key their entries by `this.name`.
      if (changed.has('value') || changed.has('checked') || changed.has('name')) {
        this._updateFormValue();
      }
      // Toggling `required` or `readonly` after mount must resync without a value change.
      if (
        (changed.has('required') || changed.has('readonly')) &&
        this.constructor.autoValidates !== false
      ) {
        this._syncRequiredValidity();
      }
    }

    formDisabledCallback(disabled) {
      const old = this.disabled;
      this.__fieldsetDisabled = Boolean(disabled) && !this.hasAttribute('disabled');
      if (this.disabled !== old) {
        this.requestUpdate('disabled', old);
      }
    }

    /**
     * Re-capture the reset baseline, for controls whose initial value does not
     * exist yet at connect time.
     *
     * connectedCallback captures the baseline before the first slotchange, so
     * a control that derives its initial value from slotted children (the
     * segmented control auto-selecting its first option) captures the empty
     * pre-slot state, and form.reset() then *clears* it instead of restoring
     * it. Call this immediately after assigning such a derived initial value.
     */
    _recaptureFormResetState() {
      this.__resetState = this._formResetState();
    }

    formResetCallback() {
      if (this.__resetState !== undefined) {
        this._applyFormState(this.__resetState);
        this._updateFormValue();
      }
    }

    /**
     * Restore control state from bfcache or autofill. Override for controls
     * whose state is not a plain string `value`, boolean `checked`, or string
     * array `value`.
     *
     * @param {string | File | FormData | Array<[string, FormDataEntryValue]> | null} state
     * @param {'restore' | 'autocomplete'} [_mode]
     * @returns {boolean} True when state was applied and form value should resync.
     */
    _restoreFormState(state, _mode) {
      if (typeof state === 'string') {
        if (typeof this.checked === 'boolean') {
          this.checked = state !== '' && state !== 'false';
        } else {
          this.value = state;
        }
        return true;
      }
      const entries = Array.isArray(state)
        ? state
        : typeof FormData !== 'undefined' && state instanceof FormData
          ? [...state.entries()]
          : null;
      if (entries && entries.length && Array.isArray(this.value)) {
        this.value = entries.map(([, v]) => (typeof v === 'string' ? v : String(v)));
        return true;
      }
      return false;
    }

    formStateRestoreCallback(state, mode) {
      if (this._restoreFormState(state, mode)) {
        this._updateFormValue();
      }
    }

    /** @returns {HTMLFormElement | null} */
    get form() {
      return this._internals.form;
    }
    /** @returns {ValidityState} */
    get validity() {
      return this._internals.validity;
    }
    /** @returns {string} */
    get validationMessage() {
      return this._internals.validationMessage;
    }
    /**
     * Whether the control currently satisfies its constraints, per the native
     * constraint-validation API. Fires `invalid` on the element when it does
     * not, and reports nothing to the user.
     *
     * @returns {boolean}
     */
    checkValidity() {
      return this._internals.checkValidity();
    }
    /**
     * As checkValidity(), but also shows the browser's validation message
     * against the control when it fails.
     *
     * @returns {boolean}
     */
    reportValidity() {
      return this._internals.reportValidity();
    }
  };
