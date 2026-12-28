import { LitElement, html, css, nothing } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { tokenStyles } from '../shared-styles.js';
import { getStatusIcon } from '../status-utils.js';
import { DeclaredPropsMixin, flag, oneOf, int } from '../shared/props.js';

/** Returns inline style string setting --_status-color/rgb for a given variant */
function statusStyle(variant) {
  const map = {
    info: { color: 'var(--accent-primary)', rgb: 'var(--accent-primary-rgb)' },
    success: { color: 'var(--color-success)', rgb: 'var(--color-success-rgb)' },
    warning: { color: 'var(--color-warning)', rgb: 'var(--color-warning-rgb)' },
    error: { color: 'var(--color-error)', rgb: 'var(--color-error-rgb)' },
  };
  const v = map[variant] || map.info;
  return `--_status-color:${v.color};--_status-rgb:${v.rgb}`;
}

/**
 * Stack-managed notification toasts with auto-dismiss, variant-colored indicators, configurable
 * position, smooth enter/exit animations, and the stacking policy that used to live in a separate
 * arc-toast-manager: a cap on how many show at once, a FIFO queue for the overflow, and
 * deduplication of repeated messages.
 *
 * Queueing belongs here rather than in a wrapper. As a separate component it could only reach
 * arc-toast's public surface, so a duplicate of a *visible* toast had to be dismissed and re-shown
 * to gain its "(×N)" suffix: a visible flicker for what is conceptually a counter increment. Owning
 * the render state makes that an in-place update.
 *
 * Every method has a document-level event beside it, so a consumer who cannot
 * reach the element (a framework wrapper that exposes no handle, a module with
 * no reference to the page's toast host) can still drive it:
 * `arc-toast` (show), `arc-toast-update`, `arc-toast-complete`,
 * `arc-toast-dismiss` and `arc-toast-clear`. Pass `detail.id` to `arc-toast` to
 * name the toast yourself; the other four take that id back. A CustomEvent's
 * `detail` is never cloned, so an `action` callback survives the trip.
 *
 * @tag arc-toast
 * @status stable
 * @requires arc-button
 * @requires arc-icon-button
 * @prop {'top-right' | 'top-left' | 'top-center' | 'bottom-right' | 'bottom-left' | 'bottom-center'} position - Anchors the toast stack to a fixed edge of the viewport. Top-right is the most conventional position for web applications. Bottom positions work well for media players or editors where the top area is occupied by toolbars.
 * @prop {number} duration - Time in milliseconds before a toast auto-dismisses. Applies as the default for every show() call but can be overridden per-toast via the duration option in the show() payload. Set to 0 to disable auto-dismiss entirely, requiring the user to click the close button.
 * @prop {number} maxVisible - Maximum toasts on screen at once (attribute: max-visible). Further show() calls queue FIFO and release as visible toasts dismiss. Set to 0 for no cap.
 * @prop {boolean} dedupe - When true, a show() whose message and variant match a visible or queued toast is coalesced: the existing toast gains a "(×N)" counter and a fresh timer instead of a second toast appearing. Set the property to false from JS to disable.
 * @prop {number} queueLimit - Maximum queued (not visible) toasts (attribute: queue-limit). Beyond it the oldest queued entries are dropped and arc-queue-overflow fires with the drop count.
 * @fires {CustomEvent<{ id: string | number }>} arc-close - Fired when a toast notification is dismissed. detail: { id }, the id show() returned.
 * @fires {CustomEvent<{ visible: number, queued: number }>} arc-queue-change - Fired whenever the visible or queued count changes. detail: { visible, queued }.
 * @fires {CustomEvent<{ dropped: number }>} arc-queue-overflow - Fired when the queue exceeds queueLimit and the oldest queued entries are dropped. detail: { dropped }.
 * @fires {CustomEvent<{ id: string | number }>} arc-action - Fired when the user clicks a toast's action button, before it dismisses. detail: { id }. Absorbed from arc-snackbar, whose action was reachable as an event as well as the `action` callback; a callback cannot be attached declaratively.
 * @fires {CustomEvent<{ id: string | number }>} arc-complete - Fired when a progress toast is completed with complete(id). detail: { id }.
 * @fires {CustomEvent<{ id: string | number }>} arc-cancel - Fired when the user clicks a progress toast's cancel button. detail: { id }.
 * @slot none
 * @csspart base - The root element.
 * @csspart container
 * @csspart toast
 * @csspart action
 * @csspart dismiss
 * @csspart track
 * @csspart fill
 * @csspart cancel
 */
export class ArcToast extends DeclaredPropsMixin(LitElement) {
  static properties = {
    position: oneOf([
      'top-right',
      'top-left',
      'top-center',
      'bottom-right',
      'bottom-left',
      'bottom-center',
    ]),
    duration: { type: Number },
    maxVisible: { type: Number, attribute: 'max-visible' },
    dedupe: flag(true, { negative: 'no-dedupe', reflect: false }),
    queueLimit: int({ default: 20, min: 0, clamp: 'toRange', attribute: 'queue-limit' }),
    _toasts: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
      }

      .toast-container {
        position: fixed;
        z-index: var(--z-toast);
        display: flex;
        flex-direction: column;
        gap: var(--space-sm);
        pointer-events: none;
        --_edge: var(--space-lg);
        max-width: 400px;
        width: calc(100% - 2 * var(--_edge));
        filter: var(--_sq-shadow-overlay, none);
      }

      /* Positions */
      :host([position="top-right"]) .toast-container,
      :host(:not([position="bottom-center"]):not([position="bottom-left"]):not([position="bottom-right"]):not([position="top-center"]):not([position="top-left"])) .toast-container {
        top: var(--_edge); right: var(--_edge);
      }
      :host([position="top-left"]) .toast-container {
        top: var(--_edge); left: var(--_edge);
      }
      :host([position="top-center"]) .toast-container {
        top: var(--_edge); left: 50%; transform: translateX(-50%);
      }
      :host([position="bottom-right"]) .toast-container {
        bottom: var(--_edge); right: var(--_edge);
      }
      :host([position="bottom-left"]) .toast-container {
        bottom: var(--_edge); left: var(--_edge);
      }
      :host([position="bottom-center"]) .toast-container {
        bottom: var(--_edge); left: 50%; transform: translateX(-50%);
      }

      .toast {
        pointer-events: auto;
        position: relative;
        display: flex;
        align-items: center;
        gap: var(--space-sm);
        padding: var(--space-sm);
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
        background: var(--surface-overlay);
        border: 1px solid color-mix(in srgb, var(--border-default) calc(var(--_sq-br, 1) * 100%), transparent);
        box-shadow: var(--shadow-overlay);
        animation: toast-in 300ms var(--ease-out-expo);
        font-family: var(--font-body);
        font-size: var(--_text-sm);
        color: var(--text-secondary);
        overflow: var(--_sq-overflow, hidden);
      }

      .toast::before {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--border-default);
        clip-path: var(--_sq-ring-md, none);
      }

      /* Bottom gradient indicator: reads per-toast --_status-rgb set inline
         on .toast while still honoring minimal.css's --_arc-lobe-line hook. */
      .toast::after {
        content: '';
        position: absolute;
        bottom: 0;
        inset-inline-start: 0;
        inset-inline-end: 0;
        height: 2px;
        background: var(
          --_arc-lobe-line,
          linear-gradient(
            90deg,
            rgba(var(--_status-rgb, var(--border-default-rgb)), 0),
            rgba(var(--_status-rgb, var(--border-default-rgb)), 1),
            rgba(var(--_status-rgb, var(--border-default-rgb)), 0)
          )
        );
      }

      .toast__icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        color: var(--_status-color);
      }

      .toast__body {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: var(--space-xs);
      }

      .toast__message { flex: 1; }

      /* Progress track, absorbed from arc-progress-toast (4.2). Copied rather
         than reinterpreted; a merge that also restyles is two changes wearing
         one commit. */
      .toast__track {
        height: 4px;
        border-radius: var(--radius-full);
        corner-shape: round;
        background: var(--border-subtle);
        overflow: hidden;
      }

      .toast__fill {
        height: 100%;
        border-radius: var(--radius-full);
        corner-shape: round;
        background: var(--gradient-accent-text);
        transition: width var(--transition-base);
        box-shadow: var(--glow-sm);
      }

      @media (prefers-reduced-motion: reduce) {
        .toast__fill { transition: none; }
      }


      .toast.is-exiting {
        animation: toast-out 200ms var(--ease-in) forwards;
      }

      @keyframes toast-in {
        from { opacity: 0; transform: translateY(-8px) scale(0.96); }
        to   { opacity: 1; transform: translateY(0) scale(1); }
      }

      @keyframes toast-out {
        to { opacity: 0; transform: translateY(-8px) scale(0.96); }
      }

      @media (prefers-reduced-motion: reduce) {
        .toast, .toast.is-exiting { animation: none; }
      }

      @media (max-width: 640px) { /* --breakpoint-sm */
        /* Only the edge changes. Insets here would lose to the position
           rules above, which are more specific. */
        .toast-container {
          --_edge: var(--space-sm);
          max-width: none;
        }
      }
    `,
  ];

  constructor() {
    super();
    this.duration = 4000;
    this.maxVisible = 3;
    this._toasts = [];
    this._queue = [];
    this._counter = 0;
    this._uidCounter = 0;
    this._timers = new Set();
    this._lastCounts = { visible: 0, queued: 0 };
    /*
     * The document route, and the whole of it.
     *
     * `arc-toast` has always let any component raise a toast without holding a
     * reference to this one: the useful half of an imperative API made
     * declarative, and the half that survives a framework wrapper that exposes
     * no element handle. The other three methods had no such route, so a
     * consumer who could raise a toast could not dismiss, complete or clear
     * one: `show()` returns the id those need, and the return value of a method
     * you did not call goes nowhere.
     *
     * `detail.id` on the way in closes that. Supply one and it is the toast's
     * id, so the caller already holds what dismiss() and complete() take.
     * Omit it and the counter names the toast as before.
     */
    this._docHandlers = {
      'arc-toast': (e) => this.show(e.detail ?? {}),
      'arc-toast-dismiss': (e) => this.dismiss(e.detail?.id),
      'arc-toast-update': (e) => this.updateToast(e.detail?.id, e.detail ?? {}),
      'arc-toast-complete': (e) => this.complete(e.detail?.id),
      'arc-toast-clear': () => this.clear(),
    };
  }

  connectedCallback() {
    super.connectedCallback();
    for (const [name, handler] of Object.entries(this._docHandlers)) {
      document.addEventListener(name, handler);
    }
    // Clear any toasts that were mid-exit on disconnect and re-arm active timers.
    const surviving = this._toasts.filter((t) => !t.exiting);
    if (surviving.length !== this._toasts.length) {
      this._toasts = surviving;
      this._release();
      this._notify();
    }
    for (const entry of this._toasts) {
      entry._hovered = false;
      entry._focused = false;
      if (!entry.options?.persistent) {
        this._armTimer(entry, entry._remainingMs ?? entry.options?.duration ?? this.duration);
      }
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    for (const [name, handler] of Object.entries(this._docHandlers)) {
      document.removeEventListener(name, handler);
    }
    for (const timer of this._timers) clearTimeout(timer);
    this._timers.clear();
  }

  _setTimer(fn, ms) {
    const timer = setTimeout(() => {
      this._timers.delete(timer);
      fn();
    }, ms);
    this._timers.add(timer);
    return timer;
  }

  _clearEntryTimer(entry) {
    if (entry._timer) {
      clearTimeout(entry._timer);
      this._timers.delete(entry._timer);
      entry._timer = null;
    }
  }

  /**
   * Show a toast, or coalesce it into an identical one that is already showing.
   *
   * Passing `progress` puts the toast in progress mode, absorbed from
   * arc-progress-toast in 4.2: it renders a track beneath the message, exempts
   * itself from dedupe and from the auto-dismiss timer, and, given `onCancel`,
   * offers a cancel button that fires `arc-cancel`. Move the bar with
   * `updateToast(id, { progress })` and end it with `complete(id)`, which fires
   * `arc-complete`. The mode is chosen here and is not switchable afterwards: a
   * track appearing mid-life would relayout a notification the reader is
   * already reading.
   *
   * `action` and `actionLabel` arrive from arc-snackbar the same way. The label
   * renders a ghost button; a click runs the callback and fires `arc-action`
   * before the toast dismisses.
   *
   * @param {{
   *   id?: number|string,
   *   message?: string,
   *   variant?: 'info' | 'success' | 'warning' | 'error',
   *   duration?: number,
   *   persistent?: boolean,
   *   progress?: number,
   *   action?: () => void,
   *   actionLabel?: string,
   *   onCancel?: () => void,
   * }} [options] `duration` overrides the element's own for this toast alone and
   *   `persistent` pins it until something dismisses it; progress mode ignores
   *   both, being persistent by definition.
   * @returns {number|string} the toast's id, for a later dismiss(). A dedupe hit
   *   returns the id of the toast it merged into, including over a supplied
   *   `id`, so a caller that tracks ids never ends up holding one that was
   *   never created.
   */
  show(options = {}) {
    const { message = '', variant = 'info', progress, id: givenId } = options;
    const isProgress = typeof progress === 'number' && Number.isFinite(progress);

    // A progress toast is never deduped and never auto-dismisses. Two uploads
    // of a file with the same name are two uploads, not one that happened
    // twice, coalescing them would leave one bar tracking two operations. And
    // it persists by definition: it is finished by complete(), not by a timer.
    // Absorbed from arc-progress-toast (4.2), which had neither a queue nor a
    // dedupe to have to except itself from.
    if (this.dedupe && !isProgress) {
      const existing = [...this._toasts, ...this._queue].find(
        (t) => !t.exiting && t.message === message && t.variant === variant,
      );
      if (existing) {
        existing.count += 1;
        // A visible duplicate gets its timer restarted, so a repeating message
        // stays on screen while it keeps repeating.
        if (this._toasts.includes(existing)) this._restartTimer(existing);
        this._toasts = [...this._toasts];
        this._notify();
        return existing.id;
      }
    }

    const entry = {
      // Internal monotonic key for Lit's repeat() and DOM lookup so duplicate
      // or special-character caller ids never collide or break CSS selectors.
      _uid: ++this._uidCounter,
      // A caller-supplied id is the one case where this element is not the
      // source of truth for a toast's identity; see the document route in the
      // constructor. Uniqueness is the caller's to keep; nothing here can check
      // it against ids that have already been dismissed.
      id: givenId ?? ++this._counter,
      message,
      variant,
      count: 1,
      exiting: false,
      options: isProgress ? { ...options, persistent: true } : options,
      progress: isProgress ? progress : undefined,
      onCancel: options.onCancel,
      _timer: null,
      _timerStartedAt: 0,
      _remainingMs: null,
      _hovered: false,
      _focused: false,
    };

    if (this._hasRoom()) {
      this._present(entry);
    } else {
      this._queue.push(entry);
      let dropped = 0;
      while (this.queueLimit > 0 && this._queue.length > this.queueLimit) {
        this._queue.shift();
        dropped += 1;
      }
      if (dropped > 0) {
        this.dispatchEvent(
          new CustomEvent('arc-queue-overflow', {
            detail: { dropped },
            bubbles: true,
            composed: true,
          }),
        );
      }
    }

    this._notify();
    return entry.id;
  }

  /**
   * Dismiss a toast by the id show() returned, whether it is visible or still
   * queued. Unknown ids are ignored.
   *
   * @param {number|string} id
   *
   * @returns {void}
   */
  dismiss(id) {
    if (this._toasts.some((t) => t.id === id)) {
      this._dismiss(id);
      return;
    }
    const before = this._queue.length;
    this._queue = this._queue.filter((t) => t.id !== id);
    if (this._queue.length !== before) this._notify();
  }

  /**
   * Dismiss everything on screen and discard the queue.
   *
   * @returns {void}
   */
  clear() {
    this._queue = [];
    for (const t of [...this._toasts]) this._dismiss(t.id);
    this._notify();
  }

  /** Whether another toast may be shown without queueing. maxVisible 0 = no cap. */
  _hasRoom() {
    return this.maxVisible <= 0 || this._toasts.length < this.maxVisible;
  }

  /** Put an entry on screen and start its auto-dismiss timer. */
  _present(entry) {
    this._toasts = [...this._toasts, entry];
    this._restartTimer(entry);
  }

  _armTimer(entry, ms) {
    this._clearEntryTimer(entry);
    if (entry.options.persistent || !(ms > 0) || entry.exiting) {
      entry._remainingMs = null;
      return;
    }
    entry._remainingMs = ms;
    if (entry._hovered || entry._focused) return;
    entry.timerGeneration = (entry.timerGeneration ?? 0) + 1;
    const generation = entry.timerGeneration;
    entry._timerStartedAt = Date.now();
    entry._timer = this._setTimer(() => {
      entry._timer = null;
      if (entry.timerGeneration === generation && !entry.exiting) {
        this._dismiss(entry.id);
      }
    }, ms);
  }

  _restartTimer(entry) {
    const dur = entry.options.duration ?? this.duration;
    this._armTimer(entry, dur);
  }

  _pauseTimer(entry) {
    if (entry.options.persistent || entry.exiting || !entry._timer) return;
    const elapsed = Date.now() - entry._timerStartedAt;
    entry._remainingMs = Math.max(0, (entry._remainingMs ?? 0) - elapsed);
    this._clearEntryTimer(entry);
  }

  _resumeTimer(entry) {
    if (entry.options.persistent || entry.exiting || entry._hovered || entry._focused) return;
    if (entry._remainingMs != null && entry._remainingMs > 0) {
      this._armTimer(entry, entry._remainingMs);
    } else if (entry._remainingMs === 0) {
      this._dismiss(entry.id);
    }
  }

  /** Release queued toasts into any free slots. */
  _release() {
    while (this._queue.length > 0 && this._hasRoom()) {
      this._present(this._queue.shift());
    }
  }

  _notify() {
    const counts = { visible: this._toasts.length, queued: this._queue.length };
    if (counts.visible === this._lastCounts.visible && counts.queued === this._lastCounts.queued)
      return;
    this._lastCounts = counts;
    this.dispatchEvent(
      new CustomEvent('arc-queue-change', {
        detail: counts,
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** The rendered text: the message, plus a counter once it has repeated. */
  _label(entry) {
    return entry.count > 1 ? `${entry.message} (×${entry.count})` : entry.message;
  }

  /**
   * Move a progress toast's bar, its message, or both. Unknown ids are ignored,
   * matching dismiss().
   *
   * Named `updateToast` rather than `update` because `update` is Lit's. It is
   * the name arc-progress-toast used, and the reason that component carried a do-nothing
   * `update(changedProps) { super.update(changedProps); }` override that read
   * as if it meant something.
   *
   * @param {number|string} id
   * @param {{ progress?: number, message?: string }} changes
   *
   * @returns {void}
   */
  updateToast(id, { progress, message } = {}) {
    let touched = false;
    const apply = (t) => {
      if (t.id !== id) return;
      touched = true;
      if (progress !== undefined && Number.isFinite(progress)) t.progress = progress;
      if (message !== undefined) t.message = message;
    };
    for (const t of this._toasts) apply(t);
    // Queued entries too: a progress toast can be behind maxVisible, and an
    // upload does not pause because its toast is not on screen yet.
    for (const t of this._queue) apply(t);
    if (touched) {
      this._toasts = [...this._toasts];
      this.requestUpdate();
    }
  }

  /**
   * Finish a progress toast: dismiss it and fire `arc-complete`.
   *
   * Distinct from `dismiss()` on purpose: the operation finishing and the user
   * closing the toast are different events, and a consumer waiting on the first
   * should not be woken by the second.
   *
   * @param {number|string} id
   *
   * @returns {void}
   */
  complete(id) {
    if (!this._toasts.some((t) => t.id === id) && !this._queue.some((t) => t.id === id)) return;
    this._dismiss(id, { silent: true });
    this._queue = this._queue.filter((t) => t.id !== id);
    this.dispatchEvent(
      new CustomEvent('arc-complete', { detail: { id }, bubbles: true, composed: true }),
    );
    this._notify();
  }

  _cancel(toast) {
    if (toast.onCancel) toast.onCancel();
    this.dispatchEvent(
      new CustomEvent('arc-cancel', { detail: { id: toast.id }, bubbles: true, composed: true }),
    );
    this._dismiss(toast.id, { silent: true });
  }

  _handleAction(toast) {
    // The callback first, then the event: a consumer who passed `action` gets
    // it called whether or not anyone is listening, and arc-snackbar's
    // declarative consumers get the event they had.
    if (toast.options?.action) toast.options.action();
    this.dispatchEvent(
      new CustomEvent('arc-action', { detail: { id: toast.id }, bubbles: true, composed: true }),
    );
    this._dismiss(toast.id);
  }

  /**
   * @param {number|string} id
   * @param {{ silent?: boolean }} [opts] - `silent` suppresses `arc-close`, for
   *   the two paths that have already announced themselves: `complete()` fires
   *   `arc-complete` and `_cancel()` fires `arc-cancel`. Emitting `arc-close`
   *   as well would make every progress operation look like it was closed by
   *   the user, which is the one thing `arc-close` is supposed to mean.
   */
  _dismiss(id, { silent = false } = {}) {
    const entry = this._toasts.find((t) => t.id === id && !t.exiting);
    if (!entry) return;
    this._clearEntryTimer(entry);
    const el = this.shadowRoot?.querySelector(`[data-toast-uid="${entry._uid}"]`);
    const finish = () => {
      if (!this._toasts.includes(entry)) return;
      this._toasts = this._toasts.filter((t) => t !== entry);
      if (!silent) {
        this.dispatchEvent(
          new CustomEvent('arc-close', {
            detail: { id },
            bubbles: true,
            composed: true,
          }),
        );
      }
      this._release();
      this._notify();
    };
    if (el) {
      entry.exiting = true;
      this._toasts = [...this._toasts];
      let done = false;
      const cleanup = () => {
        if (done) return;
        done = true;
        finish();
      };
      el.addEventListener('animationend', cleanup, { once: true });
      // Safety fallback if animation doesn't fire (e.g. prefers-reduced-motion)
      this._setTimer(cleanup, 300);
    } else {
      finish();
    }
  }

  render() {
    return html`
      <div class="toast-container" role="region" aria-label="Notifications" part="base container">
        ${repeat(
          this._toasts,
          (t) => t._uid,
          (t) => {
            const isUrgent = t.variant === 'error' || t.variant === 'warning';
            const pct = Number.isFinite(t.progress) ? Math.min(100, Math.max(0, t.progress)) : null;
            return html`
          <div
            class="toast ${t.exiting ? 'is-exiting' : ''}"
            role=${isUrgent ? 'alert' : 'status'}
            aria-live=${isUrgent ? 'assertive' : 'polite'}
            aria-atomic="true"
            style=${statusStyle(t.variant)}
            data-toast-id=${t.id}
            data-toast-uid=${t._uid}
            @mouseenter=${() => {
              t._hovered = true;
              this._pauseTimer(t);
            }}
            @mouseleave=${() => {
              t._hovered = false;
              this._resumeTimer(t);
            }}
            @focusin=${() => {
              t._focused = true;
              this._pauseTimer(t);
            }}
            @focusout=${(e) => {
              if (e.currentTarget?.contains(e.relatedTarget)) return;
              t._focused = false;
              this._resumeTimer(t);
            }}
            part="toast"
          >
            <span class="toast__icon" aria-hidden="true">${getStatusIcon(t.variant)}</span>
            <div class="toast__body">
              <span class="toast__message">${this._label(t)}</span>
              ${
                pct !== null
                  ? html`
                <div
                  class="toast__track"
                  role="progressbar"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  aria-valuenow=${Math.round(pct)}
                  aria-label=${t.message || 'Progress'}
                  part="track"
                >
                  <div
                    class="toast__fill"
                    style="width:${pct}%"
                    part="fill"
                  ></div>
                </div>
              `
                  : nothing
              }
            </div>
            ${
              t.options?.actionLabel
                ? html`
              <arc-button variant="ghost" size="sm" @click=${() => this._handleAction(t)} part="action">${t.options.actionLabel}</arc-button>
            `
                : nothing
            }
            ${
              t.onCancel
                ? html`
              <arc-icon-button name="x" label="Cancel" variant="ghost" size="sm" @click=${() => this._cancel(t)} part="cancel"></arc-icon-button>
            `
                : html`
              <arc-icon-button name="x" label="Dismiss" variant="ghost" size="sm" @click=${() => this._dismiss(t.id)} part="dismiss"></arc-icon-button>
            `
            }
          </div>
        `;
          },
        )}
      </div>
    `;
  }
}
