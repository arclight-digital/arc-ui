import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { statusVars, accentStatusVars } from '../status-styles.js';
import { DeclaredPropsMixin, oneOf } from '../shared/props.js';
import { sanitizeRgbTriplet } from '../shared/sanitize-markup.js';

/**
 * Compact pill-shaped label for status indicators, category tags, and notification counts. Seven
 * color variants let you encode meaning at a glance across dashboards, tables, and card layouts.
 *
 * @tag arc-badge
 * @status stable
 *
 * NOT merged into arc-tag in 4.2, against V4-SCOPE §3 row 3. That row reads
 * "arc-tag is the superset (it has removable) ... no new prop needed", which is
 * true of the props and false of the styles: arc-badge is `--font-mono`, normal
 * letter-spacing, sentence case, `--space-xs`/`--space-sm` padding; arc-tag is
 * `--font-label`, 2px tracking, UPPERCASE, and `min-height: var(--touch-min)`.
 * Merging as written would silently re-set every badge on every page in an
 * uppercase label face (`v3.2.0` becomes `V3.2.0` in a taller box), which is
 * the "quietly delete a visual capability" failure §3.2 rules out by name for
 * arc-callout's accent bar.
 *
 * The fix is a typography decision (does ARC have one chip face or two?), and
 * V4-PLAN 4.5 owns typography by name: one type scale as font-role tokens, no
 * component styling text outside a role. Deciding it here would be inventing
 * design API in a merge commit and then re-deciding it three workstreams later.
 * The `info` variant arc-tag gained in 4.2 stands on its own: every other
 * status set in the library has one, and the merge is unblocked either way.
 * @prop {'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info'} variant - Controls the badge color scheme. Default renders a neutral gray. Primary and secondary use the accent token colors. Success, warning, error, and info map to the corresponding semantic color tokens for status-oriented labels.
 * @prop {'sm' | 'md' | 'lg'} size - Controls the badge size. Options: 'sm', 'md', 'lg'.
 * @prop {string} color - Custom RGB color value (e.g. `"255, 100, 50"`) that overrides the variant color. Sets the border, text, background tint, and hover glow to the specified color.
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart badge
 */
export class ArcBadge extends DeclaredPropsMixin(LitElement) {
  static properties = {
    variant: oneOf(['default', 'primary', 'secondary', 'success', 'warning', 'error', 'info']),
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),
    color: { type: String },
  };

  static styles = [
    tokenStyles,
    statusVars,
    accentStatusVars,
    css`
      :host { display: inline-flex; }

      .badge {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: var(--space-xs);
        font-family: var(--font-mono);
        font-weight: var(--font-body-weight, 500);
        font-size: var(--_text-xs);
        letter-spacing: normal;
        text-transform: none;
        color: var(--text-muted);
        padding: var(--space-xs) var(--space-sm);
        --_bdr: var(--border-default);
        border: 1px solid color-mix(in srgb, var(--_bdr) calc(var(--_sq-ctrl-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-control) * var(--_sq-ctrl-br, 1));
        corner-shape: var(--control-corner-shape, round);
        clip-path: var(--_sq-ctrl-clip, none);
        background: var(--surface-hover);
        transition: box-shadow var(--transition-base), border-color var(--transition-base);
        line-height: var(--ui-lh);
      }

      .badge::after {
        content: '';
        display: var(--_sq-ctrl-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--_bdr);
        clip-path: var(--_sq-ctrl-ring, none);
        transition: background var(--transition-base);
      }

      :host([variant="primary"]) .badge {
        --_bdr: var(--accent-primary-border);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-ctrl-br, 1) * 100%), transparent);
        color: var(--accent-primary);
        background: rgba(var(--accent-primary-rgb), 0.06);
      }

      :host([variant="secondary"]) .badge {
        --_bdr: var(--accent-secondary-border);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-ctrl-br, 1) * 100%), transparent);
        color: var(--accent-secondary);
        background: rgba(var(--accent-secondary-rgb), 0.06);
      }

      :host([variant="success"]) .badge {
        --_bdr: rgba(var(--color-success-rgb), 0.2);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-ctrl-br, 1) * 100%), transparent);
        color: var(--color-success);
        background: rgba(var(--color-success-rgb), 0.06);
      }

      :host([variant="warning"]) .badge {
        --_bdr: rgba(var(--color-warning-rgb), 0.2);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-ctrl-br, 1) * 100%), transparent);
        color: var(--color-warning);
        background: rgba(var(--color-warning-rgb), 0.06);
      }

      :host([variant="error"]) .badge {
        --_bdr: rgba(var(--color-error-rgb), 0.2);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-ctrl-br, 1) * 100%), transparent);
        color: var(--color-error);
        background: rgba(var(--color-error-rgb), 0.06);
      }

      :host([variant="info"]) {
        --_status-rgb: var(--accent-primary-rgb);
      }

      :host([variant="info"]) .badge {
        --_bdr: var(--accent-primary-border);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-ctrl-br, 1) * 100%), transparent);
        color: var(--accent-primary);
        background: rgba(var(--accent-primary-rgb), 0.06);
      }

      /* One hover rule for every variant — and custom color="R, G, B" on
         .badge, so re-compute --glow-status here where inline --_status-rgb
         takes effect. The border is left alone, hover adds light. */
      .badge {
        --glow-status: var(--_arc-glow-status, 0 0 12px rgba(var(--_status-rgb), var(--glow-status-alpha, 0.15)));
      }
      :host(:hover) .badge { box-shadow: var(--glow-status); }

      /* Sizes */
      :host([size="sm"]) .badge { font-size: calc(var(--_text-xs) - 1px); padding: 2px var(--space-xs); }
      :host([size="lg"]) .badge { font-size: var(--_text-sm); padding: var(--space-sm) var(--space-md); }
    `,
  ];

  constructor() {
    super();
    this.color = '';
  }

  render() {
    const safeColor = sanitizeRgbTriplet(this.color);
    const colorStyle = safeColor
      ? `--_status-rgb: ${safeColor}; --_bdr: rgba(${safeColor}, 0.2); border-color: color-mix(in srgb, rgba(${safeColor}, 0.2) calc(var(--_sq-ctrl-br, 1) * 100%), transparent); color: color-mix(in srgb, rgb(${safeColor}), var(--text-primary) var(--accent-text-mix, 0%)); background: rgba(${safeColor}, 0.06);`
      : nothing;

    return html`<span class="badge" part="base badge" style=${colorStyle}><slot></slot></span>`;
  }
}
