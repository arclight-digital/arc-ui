/**
 * Helpers for forwarding ARIA state onto slotted (light-DOM) trigger elements.
 *
 * ARIA attributes placed on an inert shadow-DOM wrapper <div> are never seen
 * by assistive technology: the element users actually focus is the slotted
 * light-DOM child. These helpers set/remove attributes directly on the first
 * assigned element of a trigger slot instead.
 */

/** Tracks the last attributed trigger element + attribute names per slot so replacements stay clean. */
const slotState = new WeakMap();

const INTERACTIVE_TRIGGER =
  'button, a[href], input, select, textarea, summary, [role="button"], [role="combobox"], [role="menuitem"], [tabindex]:not([tabindex="-1"]), arc-button, arc-icon-button';

const ARC_BUTTON_TAGS = new Set(['arc-button', 'arc-icon-button']);

/** Resolve the actual focusable button/link inside an `<arc-button>` or `<arc-icon-button>`. */
function resolveInnerButton(el) {
  // Anchor-adoption form: `<arc-button><a href="...">...</a></arc-button>`
  const adoptedAnchor = el.querySelector?.(':scope > a[href]');
  if (adoptedAnchor) return adoptedAnchor;
  // Standard shadow button/link
  const shadowCtrl = el.shadowRoot?.querySelector?.('button, a');
  if (shadowCtrl) return shadowCtrl;
  return null;
}

/**
 * When a consumer wraps a trigger control inside a generic `<div>` or `<span>`
 * (for example to position an unread badge dot over an `<arc-icon-button>`),
 * or slots an `<arc-button>` / `<arc-icon-button>` whose focusable `<button>`
 * lives inside its shadow root, forward ARIA state onto the inner focusable
 * control rather than a role-less host/wrapper (which forbids `aria-expanded`
 * under ARIA 1.2).
 */
function resolveTriggerTarget(assigned) {
  if (!assigned) return { target: null, pendingHost: null };
  let el = assigned;
  const tag = el.localName;
  if (
    (tag === 'div' || tag === 'span') &&
    !el.hasAttribute?.('role') &&
    !el.hasAttribute?.('tabindex') &&
    typeof el.querySelector === 'function'
  ) {
    const inner = el.querySelector(INTERACTIVE_TRIGGER);
    if (inner) el = inner;
  }
  if (ARC_BUTTON_TAGS.has(el.localName)) {
    const innerBtn = resolveInnerButton(el);
    if (innerBtn) return { target: innerBtn, pendingHost: null };
    return { target: null, pendingHost: el };
  }
  return { target: el, pendingHost: null };
}

/**
 * Sets (or removes) attributes on the first assigned trigger element of a slot.
 * Call on `slotchange` and whenever the forwarded state changes.
 *
 * @param {HTMLSlotElement|null} slotEl - The trigger slot
 * @param {Record<string, string|null|undefined>} attrs - Attribute map; null/undefined/'' removes the attribute
 */
export function setTriggerAria(slotEl, attrs) {
  if (!slotEl) return;
  const { target, pendingHost } = resolveTriggerTarget(
    slotEl.assignedElements({ flatten: true })[0] ?? null,
  );
  const prev = slotState.get(slotEl);
  const seq = (prev?.seq ?? 0) + 1;

  // Strip attributes we wrote onto a previously slotted trigger when the
  // trigger element is removed or replaced.
  if (prev?.target && prev.target !== target) {
    for (const name of prev.names) prev.target.removeAttribute(name);
  }

  if (!target) {
    if (pendingHost && typeof window !== 'undefined' && typeof customElements !== 'undefined') {
      const latestAttrs = { ...attrs };
      slotState.set(slotEl, { target: null, names: new Set(), seq });
      customElements
        .whenDefined(pendingHost.localName)
        .then(() => pendingHost.updateComplete)
        .then(() => {
          if (slotState.get(slotEl)?.seq === seq) {
            setTriggerAria(slotEl, latestAttrs);
          }
        })
        .catch(() => {});
    } else {
      slotState.delete(slotEl);
    }
    return;
  }

  const names = prev?.target === target ? prev.names : new Set();
  for (const [name, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === '') {
      target.removeAttribute(name);
      names.delete(name);
    } else {
      target.setAttribute(name, value);
      names.add(name);
    }
  }
  slotState.set(slotEl, { target, names, seq });
}

export { deepActiveElement } from './focus-trap.js';
