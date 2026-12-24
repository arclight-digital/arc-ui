import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, flag, oneOf } from '../shared/props.js';
import { ArcDialog } from './dialog.js';
import { ArcButton } from '../input/button.js';
import { ArcIconButton } from '../input/icon-button.js';
import { ArcIcon } from '../content/icon.js';

/**
 * Confirmation prompt, in both of the shapes a confirmation needs.
 *
 * **Imperative:** `ArcConfirm.open({ heading, message, variant })` returns a `Promise<boolean>`,
 * the shape you want at a call site that has to decide something before continuing.
 * **Declarative:** the element itself, with `open` bound and `arc-confirm`/`arc-cancel` listened
 * for: the shape you want when the prompt is part of a template.
 *
 * V4-SCOPE §3.3: those two are different shapes rather than duplicates of each other, which is why
 * both survive. The duplicate was the old `<arc-dialog>`, a third spelling of this same prompt,
 * with a strict subset of these props and no slot, and it merged in here. The `arc-dialog` tag
 * now names the modal primitive this is built on (renamed from `arc-modal`), and that component
 * throws in dev if it is handed `message` or `confirmLabel`, so the reuse of the name cannot fail
 * quietly.
 *
 * @tag arc-confirm
 * @status stable
 * @requires arc-dialog
 * @requires arc-button
 * @prop {boolean} open - Controls whether the confirmation dialog is visible. For declarative usage; the imperative API manages this automatically.
 * @prop {string} heading - The heading text displayed at the top of the confirmation dialog.
 * @prop {string} message - The body message explaining what the user is confirming. Used as the fallback for the default slot, so it is the simplest way to set the body and the only one available to the imperative `ArcConfirm.open()` API.
 * @prop {string} confirmLabel - Label for the confirm button. Use a specific verb like "Delete" or "Publish" instead of generic "OK".
 * @prop {string} cancelLabel - Label for the cancel button. Use a specific alternative like "Keep" or "Go back" when possible.
 * @prop {'default' | 'error'} variant - Controls the confirm button style. Use "error" for destructive actions; the confirm button renders in the error color.
 * @fires {CustomEvent<void>} arc-confirm - Fired when the user clicks the confirm button
 * @fires {CustomEvent<void>} arc-cancel - Fired when the user clicks cancel, presses Escape, or clicks the backdrop
 * @slot - Body content, for when the confirmation needs markup the `message` string cannot carry, such as a filename in `<code>`, an emphasized consequence, a short list of what is about to change. Falls back to `message` when nothing is slotted.
 * @csspart base - The root element.
 * @csspart message
 * @csspart cancel
 * @csspart confirm
 */
export class ArcConfirm extends DeclaredPropsMixin(LitElement) {
  static properties = {
    open: flag(false),
    heading: { type: String },
    message: { type: String },
    confirmLabel: { type: String, attribute: 'confirm-label' },
    cancelLabel: { type: String, attribute: 'cancel-label' },
    variant: oneOf(['default', 'error']),
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: contents; }

      .confirm__message {
        font-size: var(--_text-sm);
        color: var(--text-secondary);
        line-height: var(--body-lh);
      }

      /* Slotted bodies are usually a sentence with one thing picked out of it,
         most often the name of whatever is about to be deleted. Inherited
         properties cross the shadow boundary on their own; these two do not,
         and a filename in the UA's default monospace is the tell. */
      .confirm__message ::slotted(code) {
        font-family: var(--font-mono);
        font-size: var(--code-size);
      }
      .confirm__message ::slotted(strong) {
        color: var(--text-primary);
      }

      /* variant="error" recolors the confirm button by moving the accent tokens
         it reads, rather than by adding a fourth arc-button variant. The button
         resolves --interactive from --accent-primary in its own context, so
         setting them on the instance is enough. */
      :host([variant="error"]) arc-button[part~="confirm"] {
        --accent-primary: var(--color-error);
        --accent-primary-rgb: var(--color-error-rgb);
      }
    `,
  ];

  constructor() {
    super();
    this.heading = '';
    this.message = '';
    this.confirmLabel = 'Confirm';
    this.cancelLabel = 'Cancel';
  }

  /**
   * Programmatic API: ArcConfirm.open({ heading, message, ... }) returns Promise<boolean>.
   *
   * @param {{ heading?: string, message?: string, confirmLabel?: string, cancelLabel?: string, variant?: 'default' | 'error' }} [options]
   * @returns {Promise<boolean>}
   */
  static open({ heading, message, confirmLabel, cancelLabel, variant } = {}) {
    if (typeof customElements !== 'undefined') {
      if (!customElements.get('arc-icon')) customElements.define('arc-icon', ArcIcon);
      if (!customElements.get('arc-icon-button')) {
        customElements.define('arc-icon-button', ArcIconButton);
      }
      if (!customElements.get('arc-dialog')) customElements.define('arc-dialog', ArcDialog);
      if (!customElements.get('arc-button')) customElements.define('arc-button', ArcButton);
      if (!customElements.get('arc-confirm')) customElements.define('arc-confirm', ArcConfirm);
    }
    const el = document.createElement('arc-confirm');
    el.heading = heading || '';
    el.message = message || '';
    if (confirmLabel) el.confirmLabel = confirmLabel;
    if (cancelLabel) el.cancelLabel = cancelLabel;
    if (variant) el.variant = variant;
    el.open = true;
    document.body.appendChild(el);

    return new Promise((resolve) => {
      let settled = false;
      const finish = (result) => {
        if (settled) return;
        settled = true;
        resolve(result);
        // Wait for the nested arc-dialog to process open=false (unlocking
        // scroll and restoring focus) and finish its exit transition before
        // detaching the element, so imperative opens animate closed too.
        Promise.resolve(el.updateComplete)
          .then(() => el.shadowRoot?.querySelector('arc-dialog')?.updateComplete)
          .then(() => {
            const dlg = el.shadowRoot
              ?.querySelector('arc-dialog')
              ?.shadowRoot?.querySelector('dialog');
            if (!dlg) return;
            const reduced =
              globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
            if (reduced) return;
            const ms = parseFloat(getComputedStyle(dlg).transitionDuration) * 1000;
            if (!Number.isFinite(ms) || ms <= 0) return;
            return new Promise((done) => {
              const onEnd = (e) => {
                if (e.target !== dlg) return;
                clearTimeout(timer);
                dlg.removeEventListener('transitionend', onEnd);
                done();
              };
              const timer = setTimeout(() => {
                dlg.removeEventListener('transitionend', onEnd);
                done();
              }, ms + 60);
              dlg.addEventListener('transitionend', onEnd);
            });
          })
          .catch(() => {})
          .finally(() => el.remove());
      };

      el._onImperativeDisconnect = () => {
        if (!settled) {
          settled = true;
          resolve(false);
        }
      };

      el.addEventListener('arc-confirm', () => finish(true), { once: true });
      el.addEventListener('arc-cancel', () => finish(false), { once: true });
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._onImperativeDisconnect?.();
    this._onImperativeDisconnect = null;
  }

  _confirm() {
    this.open = false;
    this.dispatchEvent(new CustomEvent('arc-confirm', { bubbles: true, composed: true }));
  }

  _cancel() {
    this.open = false;
    this.dispatchEvent(new CustomEvent('arc-cancel', { bubbles: true, composed: true }));
  }

  _onModalClose(e) {
    e?.stopPropagation?.();
    this._cancel();
  }

  render() {
    return html`
      <arc-dialog part="base"
        ?open=${this.open}
        heading=${this.heading}
        size="sm"
        dismissible
        @arc-close=${this._onModalClose}
      >
        <div class="confirm__message" part="message"><slot>${this.message}</slot></div>
        <div slot="footer">
          <arc-button variant="ghost" size="sm" @click=${this._cancel} part="cancel">${this.cancelLabel}</arc-button>
          <arc-button variant="primary" size="sm" @click=${this._confirm} part="confirm">${this.confirmLabel}</arc-button>
        </div>
      </arc-dialog>
    `;
  }
}
