import { css } from 'lit';
import { hostTokens, rootDefaultsCSS } from './generated/host-tokens.js';

const defaultNodes = new WeakMap();

/**
 * Inject the low-priority `@layer arc-defaults` `:root` fallback stylesheet
 * once per document (main window, iframes, or popups), placed strictly before
 * the first `<link rel="stylesheet">` or `<style>` in `<head>` so
 * `@layer arc-defaults` is always the earliest cascade layer — strictly beneath
 * Tailwind v4 / consumer `@layer`s, unlayered `base.css`, and theme presets.
 *
 * @param {Document | null} [doc]
 */
export function ensureRootDefaults(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc || typeof doc.createElement !== 'function') return;
  const existing = defaultNodes.get(doc);
  if (existing?.isConnected) return;
  const present = doc.querySelector?.('[data-arc-defaults]');
  if (present) {
    defaultNodes.set(doc, present);
    return;
  }
  const target = doc.head || doc.documentElement;
  if (!target) return;
  try {
    const style = doc.createElement('style');
    style.setAttribute('data-arc-defaults', '');
    style.textContent = rootDefaultsCSS;
    const firstSheet = target.querySelector?.('link[rel~="stylesheet"], style');
    if (firstSheet) firstSheet.before(style);
    else target.prepend(style);
    defaultNodes.set(doc, style);
  } catch {
    // Non-DOM or read-only document environments rely on base.css / SSR.
  }
}

globalThis.__arcEnsureDefaults = ensureRootDefaults;
ensureRootDefaults();

/**
 * Just the box-sizing reset, for components an application writes itself.
 *
 * A shadow root does not see the document's global
 * `*, *::before, *::after { box-sizing: border-box }`, so every app component
 * written with Lit needs its own. `tokenStyles` below carries one too, but it
 * also zeroes every margin and padding and adds ARC's static token layer, which
 * restyles an existing component. A consumer tried it and kept a hand-written
 * reset for that reason (test-findings #127). This is the part they asked for.
 */
export const resetStyles = css`
  *, *::before, *::after {
    box-sizing: border-box;
  }
`;

/**
 * Shared CSS adopted into every ARC UI component's shadow root.
 *
 * Only shadow-local compositions (`--font-*`, `--_text-*`, `--lobe-*`,
 * `--glow-status`) live on `:host` — all public tokens inherit natively from
 * `:root` / themes / `[data-density]` across arbitrary Shadow DOM depth.
 */
export const tokenStyles = css`
  *, *::before, *::after {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
    corner-shape: var(--corner-shape, round);
  }

  /* Neutralise the UA stylesheet for [popover]. PositionController promotes
     floating panels to the top layer, and the UA rules for a popover include
     a solid border, padding, a canvas background and inset:0/margin:auto,
     enough to inflate a measured panel by 14px and to paint a border no
     component asked for. :where() keeps this at zero specificity so it beats
     the UA origin but loses to every rule a component writes for itself. */
  :where([popover]) {
    border: 0;
    padding: 0;
    margin: 0;
    inset: auto;
    width: auto;
    height: auto;
    background: none;
    color: inherit;
    overflow: visible;
  }

  :host {
    corner-shape: var(--corner-shape, round);
    transition: opacity var(--transition-fast);

    ${hostTokens}
  }

  /* The hidden attribute hides, on every component. A component's own
     :host display (block, flex, inline-flex…) — or higher-specificity rules
     like :host([orientation="vertical"]) — outranked the UA's [hidden] and
     even plain :host([hidden]). !important guarantees [hidden] always wins. */
  :host([hidden]) {
    display: none !important;
  }

  /* Disabled via an ancestor <fieldset disabled> (no own [disabled] attribute):
     match the native FACE :disabled state without double-dimming hosts that
     already style :host([disabled]). */
  :host(:disabled:not([disabled])) {
    opacity: 0.5;
    pointer-events: none;
  }

  /* Forced Colors (Windows High Contrast): box-shadow is stripped by the UA,
     so every keyboard-focused control gets a guaranteed system Highlight outline
     even where a component suppressed outline in favour of a focus glow. */
  @media (forced-colors: active) {
    :host :focus-visible,
    :host(:focus-visible),
    ::slotted(:focus-visible) {
      outline: 2px solid Highlight !important;
      outline-offset: 2px;
    }
  }

  /* Reduced motion, once, for every component that adopts these styles.
     Includes :host itself and ::backdrop so dialogs/sheets/drawers honor it.
     0.01ms rather than "animation: none" so animationend listeners still fire.
     Components opting into gentle reduced-motion feedback (slow spinners,
     opacity-only fades) live in a later stylesheet and can override with
     !important in their own reduced-motion block. */
  @media (prefers-reduced-motion: reduce) {
    :host,
    :host *,
    :host *::before,
    :host *::after,
    :host *::backdrop {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
    }
  }
`;
