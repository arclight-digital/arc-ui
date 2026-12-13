/**
 * Shared body scroll lock with per-owner tracking.
 *
 * Multiple overlays (modal, sheet, command palette, …) can be open at once;
 * body overflow is only restored when the last lock is released. Locking is
 * idempotent per owner, so a component may safely call unlockScroll() on
 * close/disconnect even if it never locked.
 */
const locks = new Set();
let savedBodyOverflow = '';
let savedHtmlOverflow = '';
let savedPaddingRight = '';

export function lockScroll(owner) {
  const body = globalThis.document?.body;
  if (!body) return;
  if (locks.size === 0) {
    const html = document.documentElement;
    savedBodyOverflow = body.style.overflow;
    savedHtmlOverflow = html.style.overflow;
    savedPaddingRight = body.style.paddingRight;

    // Compensate classic OS scrollbar width before hiding overflow so opening a
    // modal does not cause a ~15px horizontal layout shift.
    const scrollbarWidth = globalThis.innerWidth - html.clientWidth;
    if (scrollbarWidth > 0) {
      const parsed = parseFloat(getComputedStyle(body).paddingRight);
      const existing = Number.isFinite(parsed) ? parsed : 0;
      body.style.paddingRight = `${existing + scrollbarWidth}px`;
    }

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
  }
  locks.add(owner);
}

export function unlockScroll(owner) {
  if (!locks.delete(owner)) return;
  if (locks.size === 0) {
    const body = globalThis.document?.body;
    if (!body) return;
    body.style.overflow = savedBodyOverflow;
    document.documentElement.style.overflow = savedHtmlOverflow;
    body.style.paddingRight = savedPaddingRight;
  }
}
