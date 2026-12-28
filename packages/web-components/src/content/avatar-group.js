import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, oneOf } from '../shared/props.js';

/**
 * Stack of avatars with overflow count badge.
 *
 * @tag arc-avatar-group
 * @status stable
 * @prop {number} max - Maximum number of avatars to display. Excess avatars are hidden and a "+N" overflow badge is shown.
 * @prop {'sm' | 'md' | 'lg'} overlap - Overlap density preset. sm = -8px, md = -12px, lg = -16px negative margin between avatars.
 * @prop {string} label - Accessible label for the avatar group. Defaults to `"Avatar group"`.
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart group
 * @csspart overflow
 */
export class ArcAvatarGroup extends DeclaredPropsMixin(LitElement) {
  static properties = {
    max: {
      type: Number,
      converter: {
        fromAttribute(value) {
          if (value === null || value.trim() === '') return Infinity;
          return Number(value);
        },
      },
    },
    overlap: oneOf(['sm', 'md', 'lg'], { default: 'md' }),
    label: { type: String },
    _overflow: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: inline-flex; isolation: isolate; }

      .group {
        display: flex;
        align-items: center;
      }

      ::slotted(*) {
        position: relative;
        box-sizing: border-box;
        box-shadow: 0 0 0 3px var(--surface-base);
        border-radius: var(--radius-full);
        corner-shape: round;
        transition: transform var(--transition-fast), box-shadow var(--transition-fast);
      }

      ::slotted(:hover) {
        transform: translateY(-2px) scale(1.08);
        z-index: 9999 !important;
        box-shadow: 0 0 0 3px var(--surface-base), var(--shadow-md);
      }

      .group__overflow {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-family: var(--font-label);
        font-weight: var(--font-label-weight, 600);
        font-size: var(--_text-sm);
        letter-spacing: var(--ui-accent-spacing);
        color: var(--text-ghost);
        user-select: none;
        padding-inline-start: var(--space-sm);
      }

      :host([overlap="sm"]) .group__overflow { padding-inline-start: var(--space-xs); }
      :host([overlap="lg"]) .group__overflow { padding-inline-start: var(--space-md); }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_handleSlotChange' };

  constructor() {
    super();
    this.max = Infinity;
    this.label = '';
    this._overflow = 0;
  }

  updated(changed) {
    if (changed.has('max') || changed.has('overlap')) {
      const slot = this.shadowRoot?.querySelector('slot');
      if (slot) this._syncAvatars(slot.assignedElements());
    }
  }

  /** @private */
  _handleSlotChange(e) {
    this._syncAvatars(e.target.assignedElements());
  }

  /** @private */
  _syncAvatars(nodes) {
    const limit =
      this.max === null ||
      this.max === undefined ||
      this.max === '' ||
      this.max === Infinity ||
      Number.isNaN(Number(this.max))
        ? Infinity
        : Math.max(0, Math.floor(Number(this.max)));
    const overflow = limit === Infinity ? 0 : nodes.length - limit;
    const margins = { sm: -8, md: -12, lg: -16 };
    const ml = margins[this.overlap] ?? margins.md;

    nodes.forEach((node, i) => {
      node.style.display = i < limit ? '' : 'none';
      node.style.zIndex = nodes.length - i;
      node.style.marginInlineStart = i === 0 ? '0' : `${ml}px`;
    });

    // State the template renders, not text written into the counter: the
    // server runs this reader too but has no rendered counter to write into,
    // so a server-rendered group showed no "+N" until its script arrived.
    this._overflow = Math.max(0, overflow);
  }

  /** The slotchange DSD swallows. See shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    return html`
      <div class="group" part="base group" role="group" aria-label=${this.label || 'Avatar group'}>
        <slot @slotchange=${this._handleSlotChange}></slot>
        ${
          this._overflow > 0
            ? html`<span class="group__overflow" part="overflow">+${this._overflow}</span>`
            : ''
        }
      </div>
    `;
  }
}
