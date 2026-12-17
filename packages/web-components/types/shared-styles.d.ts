/**
 * Inject the low-priority `@layer arc-defaults` `:root` fallback stylesheet
 * once per document (main window, iframes, or popups), placed strictly before
 * the first `<link rel="stylesheet">` or `<style>` in `<head>` so
 * `@layer arc-defaults` is always the earliest cascade layer — strictly beneath
 * Tailwind v4 / consumer `@layer`s, unlayered `base.css`, and theme presets.
 *
 * @param {Document | null} [doc]
 */
export declare function ensureRootDefaults(doc?: Document | null): void;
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
export declare const resetStyles: import("lit").CSSResult;
/**
 * Shared CSS adopted into every ARC UI component's shadow root.
 *
 * Only shadow-local compositions (`--font-*`, `--_text-*`, `--lobe-*`,
 * `--glow-status`) live on `:host` — all public tokens inherit natively from
 * `:root` / themes / `[data-density]` across arbitrary Shadow DOM depth.
 */
export declare const tokenStyles: import("lit").CSSResult;
