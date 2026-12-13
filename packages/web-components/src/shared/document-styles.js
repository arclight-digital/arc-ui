/**
 * Styles a component needs outside its shadow root, once per root.
 *
 * A component with light-DOM content its own ::slotted() rules can't reach
 * (arc-prose's list items and inline code) declares `static documentStyles`,
 * a CSS string. This puts it in the document, or in the shadow root the
 * element lives in, the first time an instance connects there. The server
 * renderer emits the same string, under the same attribute, into the page it
 * renders (ssr.js), and the check below finds it and adds nothing.
 */
export const DOCUMENT_STYLES_ATTR = 'data-arc-document-styles';

/** Cached constructable CSSStyleSheets keyed by component tag name. */
const sheetCache = new Map();
/** Per-root set of already-adopted tag names to avoid repeated scans. */
const adoptedByRoot = new WeakMap();

export function adoptDocumentStyles(element) {
  const css = element.constructor.documentStyles;
  if (!css || !element.isConnected) return;
  const root = element.getRootNode();
  const isShadow = typeof ShadowRoot !== 'undefined' && root instanceof ShadowRoot;
  if (!isShadow && root !== document) return;

  const tag = element.localName;
  let adopted = adoptedByRoot.get(root);
  if (adopted?.has(tag)) return;

  // A server-rendered page puts it in <head>; a component inside a shadow root
  // still needs its own adoption because document styles don't pierce it.
  if (root === document && document.querySelector(`style[${DOCUMENT_STYLES_ATTR}="${tag}"]`)) {
    if (!adopted) adoptedByRoot.set(root, (adopted = new Set()));
    adopted.add(tag);
    return;
  }

  // Prefer constructable CSSStyleSheet via adoptedStyleSheets so strict CSP
  // (`style-src 'self'`) succeeds and enclosing shadow roots are not mutated.
  if (typeof CSSStyleSheet !== 'undefined' && 'adoptedStyleSheets' in root) {
    try {
      let sheet = sheetCache.get(tag);
      if (!sheet) {
        sheet = new CSSStyleSheet();
        sheet.replaceSync(css);
        sheetCache.set(tag, sheet);
      }
      if (!root.adoptedStyleSheets.includes(sheet)) {
        root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
      }
      if (!adopted) adoptedByRoot.set(root, (adopted = new Set()));
      adopted.add(tag);
      return;
    } catch {
      // Fall back to <style> injection below if constructable sheets fail.
    }
  }

  const target = isShadow ? root : document.head;
  if (!target) return;
  if (target.querySelector(`style[${DOCUMENT_STYLES_ATTR}="${tag}"]`)) return;
  const style = document.createElement('style');
  style.setAttribute(DOCUMENT_STYLES_ATTR, tag);
  style.textContent = css;
  target.append(style);
  if (!adopted) adoptedByRoot.set(root, (adopted = new Set()));
  adopted.add(tag);
}
