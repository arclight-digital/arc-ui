import { html } from 'lit';

/**
 * Returns a crisp inline SVG status icon for the given variant.
 * Shared by Alert, Banner, and Toast.
 */
export function getStatusIcon(variant) {
  switch (variant) {
    case 'success':
      return html`<svg class="arc-status-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6.25" stroke="currentColor" stroke-width="1.4"/><path d="M5.5 8.25L7.25 10L10.75 6.25" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    case 'warning':
      return html`<svg class="arc-status-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 2.25L14.25 13.25H1.75L8 2.25Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 6.25V9.25" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="8" cy="11.25" r="0.75" fill="currentColor"/></svg>`;
    case 'error':
      return html`<svg class="arc-status-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6.25" stroke="currentColor" stroke-width="1.4"/><path d="M5.75 5.75L10.25 10.25M10.25 5.75L5.75 10.25" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`;
    case 'tip':
      return html`<svg class="arc-status-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 1.75L9.5 6.5L14.25 8L9.5 9.5L8 14.25L6.5 9.5L1.75 8L6.5 6.5L8 1.75Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
    default:
      return html`<svg class="arc-status-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6.25" stroke="currentColor" stroke-width="1.4"/><path d="M8 7.25V11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="8" cy="5" r="0.75" fill="currentColor"/></svg>`;
  }
}
