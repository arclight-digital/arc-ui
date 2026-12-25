import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { DeclaredPropsMixin, oneOf } from '../shared/props.js';

/**
 * Connects multiple buttons into a single visual unit with shared borders and collapsed radii.
 * Supports horizontal and vertical orientations.
 *
 * @tag arc-button-group
 * @status stable
 * @prop {'horizontal' | 'vertical'} orientation - Layout direction. Vertical stacks buttons top-to-bottom.
 * @prop {'sm' | 'md' | 'lg'} size - Size cascaded to all child buttons.
 * @prop {string} variant - Button variant cascaded to all children (e.g., "ghost", "outline").
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart group
 */
export class ArcButtonGroup extends DeclaredPropsMixin(LitElement) {
  static properties = {
    orientation: oneOf(['horizontal', 'vertical']),
    size: oneOf(['sm', 'md', 'lg'], { default: 'md' }),
    variant: { type: String, reflect: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: inline-flex;
        /* Follows the button shape rather than restating it: buttons are
           pills, so the outer corners of a group of them are pill ends. In
           CSS, where the server's paint has it too; it was written from
           connectedCallback, which only the client runs. */
        --_group-radius: var(--radius-control);
      }

      .button-group {
        display: inline-flex;
        border-radius: calc(var(--_group-radius) * var(--_sq-ctrl-br, 1));
        corner-shape: var(--control-corner-shape, round);
        clip-path: var(--_sq-ctrl-clip, none);
      }

      :host([orientation="vertical"]) .button-group {
        flex-direction: column;
      }

      /* Remove inner radii via inheritable corner custom properties (piercing
         arc-button's shadow root) as well as logical corners for plain slotted
         <button> elements. */
      ::slotted(*) {
        --_btn-radius-ss: 0;
        --_btn-radius-se: 0;
        --_btn-radius-es: 0;
        --_btn-radius-ee: 0;
        --_btn-clip: none;
        --_sq-ctrl-br: 1;
        --_sq-ctrl-ring-display: none;
        border-radius: 0;
      }

      /* Horizontal: first/last get logical inline start/end outer radii */
      :host(:not([orientation="vertical"])) ::slotted(:first-child) {
        --_btn-radius-ss: var(--_group-radius);
        --_btn-radius-es: var(--_group-radius);
        border-start-start-radius: var(--_group-radius);
        border-end-start-radius: var(--_group-radius);
      }

      :host(:not([orientation="vertical"])) ::slotted(:last-child) {
        --_btn-radius-se: var(--_group-radius);
        --_btn-radius-ee: var(--_group-radius);
        border-start-end-radius: var(--_group-radius);
        border-end-end-radius: var(--_group-radius);
      }

      :host(:not([orientation="vertical"])) ::slotted(:only-child) {
        --_btn-radius-ss: var(--_group-radius);
        --_btn-radius-se: var(--_group-radius);
        --_btn-radius-es: var(--_group-radius);
        --_btn-radius-ee: var(--_group-radius);
        border-radius: var(--_group-radius);
      }

      /* Vertical: first/last get top/bottom outer radii */
      :host([orientation="vertical"]) ::slotted(:first-child) {
        --_btn-radius-ss: var(--_group-radius);
        --_btn-radius-se: var(--_group-radius);
        border-start-start-radius: var(--_group-radius);
        border-start-end-radius: var(--_group-radius);
      }

      :host([orientation="vertical"]) ::slotted(:last-child) {
        --_btn-radius-es: var(--_group-radius);
        --_btn-radius-ee: var(--_group-radius);
        border-end-start-radius: var(--_group-radius);
        border-end-end-radius: var(--_group-radius);
      }

      :host([orientation="vertical"]) ::slotted(:only-child) {
        --_btn-radius-ss: var(--_group-radius);
        --_btn-radius-se: var(--_group-radius);
        --_btn-radius-es: var(--_group-radius);
        --_btn-radius-ee: var(--_group-radius);
        border-radius: var(--_group-radius);
      }

      /* Collapse borders between items */
      :host(:not([orientation="vertical"])) ::slotted(:not(:first-child)) {
        margin-inline-start: -1px;
      }

      :host([orientation="vertical"]) ::slotted(:not(:first-child)) {
        margin-top: -1px;
      }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_onSlotChange' };

  constructor() {
    super();
    this.variant = '';
  }

  _onSlotChange(e) {
    const children = e.target.assignedElements({ flatten: true });
    for (const child of children) {
      if (this.size) child.setAttribute('size', this.size);
      if (this.variant) child.setAttribute('variant', this.variant);
    }
  }

  updated(changed) {
    if (changed.has('size') || changed.has('variant')) {
      const children = Array.from(this.children);
      for (const child of children) {
        if (this.size) child.setAttribute('size', this.size);
        if (this.variant) child.setAttribute('variant', this.variant);
      }
    }
  }

  /** The slotchange DSD swallows; see shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    return html`
      <div class="button-group" role="group" part="base group">
        <slot @slotchange=${this._onSlotChange}></slot>
      </div>
    `;
  }
}
