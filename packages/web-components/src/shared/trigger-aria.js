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

/**
 * Sets (or removes) attributes on the first assigned element of a slot.
 * Call on `slotchange` and whenever the forwarded state changes.
 *
 * @param {HTMLSlotElement|null} slotEl - The trigger slot
 * @param {Record<string, string|null|undefined>} attrs - Attribute map; null/undefined/'' removes the attribute
 */
export function setTriggerAria(slotEl, attrs) {
  if (!slotEl) return;
  const target = slotEl.assignedElements({ flatten: true })[0] ?? null;
  const prev = slotState.get(slotEl);

  // Strip attributes we wrote onto a previously slotted trigger when the
  // trigger element is removed or replaced.
  if (prev && prev.target !== target) {
    for (const name of prev.names) prev.target.removeAttribute(name);
  }

  if (!target) {
    slotState.delete(slotEl);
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
  slotState.set(slotEl, { target, names });
}

export { deepActiveElement } from './focus-trap.js';
