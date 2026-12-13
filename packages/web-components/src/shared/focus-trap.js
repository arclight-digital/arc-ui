/**
 * Composed-tree focus utilities for modal overlays (modal, sheet, drawer,
 * command palette). Unlike shadowRoot.querySelectorAll, these walk slotted
 * light-DOM content and nested shadow roots, so traps see the consumer's
 * buttons/inputs inside header/body/footer slots.
 */
const FOCUSABLE =
  'button, [href], input:not([type="hidden"]), select, textarea, details > summary:first-of-type, iframe, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]:not([tabindex="-1"])';

function isVisible(el) {
  if (!(el.offsetWidth || el.offsetHeight || el.getClientRects().length)) return false;
  if (typeof getComputedStyle === 'function') {
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || style.visibility === 'collapse') return false;
  }
  return true;
}

/**
 * Collect focusable elements under `node` in composed-tree order.
 * Walks into shadow roots and follows slot assignments (or fallback content).
 */
export function collectFocusable(node, out = []) {
  if (node.nodeType !== Node.ELEMENT_NODE) return out;
  if (node.inert) return out;

  const disabled = node.matches(':disabled') || node.hasAttribute('disabled');
  if (node.matches(FOCUSABLE) && !disabled && isVisible(node)) {
    out.push(node);
  }
  if (node.tagName === 'SLOT') {
    const assigned = node.assignedElements({ flatten: true });
    const children = assigned.length ? assigned : [...node.children];
    for (const child of children) {
      collectFocusable(child, out);
    }
    return out;
  }
  const root = node.shadowRoot ?? node;
  for (const child of root.children) {
    collectFocusable(child, out);
  }
  return out;
}

/** The actually-focused element, descending through nested shadow roots. */
export function deepActiveElement() {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement;
  }
  return active;
}

/**
 * Handle a Tab keydown so focus cycles within `container`.
 * Call from the overlay's keydown handler when open.
 */
export function trapTabKey(e, container) {
  const focusable = collectFocusable(container);
  if (focusable.length === 0) {
    e.preventDefault();
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const idx = focusable.indexOf(deepActiveElement());

  if (e.shiftKey && idx <= 0) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (idx === -1 || idx === focusable.length - 1)) {
    e.preventDefault();
    first.focus();
  }
}

/** Focus the first focusable element under `container`, else the container. */
export function focusFirst(container) {
  const focusable = collectFocusable(container);
  if (focusable.length > 0) {
    focusable[0].focus();
  } else if (container.focus) {
    container.tabIndex = -1;
    container.focus();
  }
}
