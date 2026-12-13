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
  if (typeof document === 'undefined' || !document.documentElement || !document.body) return;
  if (locks.size === 0) {
    const html = document.documentElement;
    const body = document.body;
    savedBodyOverflow = body.style.overflow;
    savedHtmlOverflow = html.style.overflow;
    savedPaddingRight = body.style.paddingRight;

    // Compensate classic OS scrollbar width before hiding overflow so opening a
    // modal does not cause a ~15px horizontal layout shift.
    const scrollbarWidth = typeof window !== 'undefined' ? window.innerWidth - html.clientWidth : 0;
    if (scrollbarWidth > 0) {
      const existing = parseFloat(getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = `${existing + scrollbarWidth}px`;
    }

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
  }
  locks.add(owner);
}

export function unlockScroll(owner) {
  if (!locks.delete(owner)) return;
  if (
    locks.size === 0 &&
    typeof document !== 'undefined' &&
    document.documentElement &&
    document.body
  ) {
    document.body.style.overflow = savedBodyOverflow;
    document.documentElement.style.overflow = savedHtmlOverflow;
    document.body.style.paddingRight = savedPaddingRight;
  }
}
