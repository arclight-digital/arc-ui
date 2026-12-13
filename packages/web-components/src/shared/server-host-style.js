import { isServer } from 'lit';
import { sanitizeCssValue } from './sanitize-markup.js';

const SAFE_PROP = /^(?:--[a-zA-Z0-9_-]+|[a-z][a-z0-9-]*)$/;

/**
 * On the server, write inline styles onto the host's `style` attribute.
 *
 * Some components size or place their own host from a prop: arc-icon's
 * numeric `size`, arc-center's `max-width`, arc-sticky's `offset`,
 * arc-sidebar's `width`. In the browser they set `this.style` from
 * updated(), which the server never runs, so a server-rendered one kept its
 * default box until its script arrived. The server does run willUpdate, and
 * lit-ssr writes the host's attributes after it, so a component calls this
 * from willUpdate and the declarations arrive in the page. It does nothing in
 * the browser, where updated() goes on doing the work.
 *
 * Values are validated against `sanitizeCssValue` so server-side attribute
 * serialization matches client-side CSSOM `style.setProperty()` (no declaration
 * breakout via `;`, `{`, `}`, `/*`, or `url(`).
 *
 * @param {HTMLElement} host
 * @param {Record<string, string | null | undefined>} declarations Property
 *   (a custom property or a CSS property name) to value; empty or unsafe values skip.
 */
export function serverHostStyle(host, declarations) {
  if (!isServer) return;
  const set = [];
  for (const [k, v] of Object.entries(declarations)) {
    if (!SAFE_PROP.test(k) || v === null || v === undefined || v === '') continue;
    const safe = sanitizeCssValue(v);
    if (safe) set.push([k, safe]);
  }
  if (!set.length) return;
  const existing = (host.getAttribute('style') ?? '').trim();
  const joined = set.map(([k, v]) => `${k}: ${v}`).join('; ');
  host.setAttribute('style', existing ? `${existing.replace(/;?$/, ';')} ${joined}` : joined);
}
