import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { sanitizeUrl } from '../shared/sanitize-markup.js';

function queryDeep(root, selector) {
  try {
    const direct = root.querySelector(selector);
    if (direct) return direct;
  } catch {
    return null;
  }
  const walker = document.createTreeWalker(root, 1 /* NodeFilter.SHOW_ELEMENT */);
  let node = walker.nextNode();
  while (node) {
    if (node.shadowRoot) {
      const found = queryDeep(node.shadowRoot, selector);
      if (found) return found;
    }
    node = walker.nextNode();
  }
  return null;
}

/**
 * Accessible skip-to-content link, invisible until focused. On focus shows as accent-primary
 * filled pill with glow ring above the page.
 *
 * @tag arc-skip-link
 * @status stable
 * @prop {string} target - CSS selector for the element that should receive focus when the skip link is activated. Typically an ID like #main.
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart link
 */
export class ArcSkipLink extends LitElement {
  static properties = {
    target: { type: String },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: contents;
      }

      .skip-link {
        position: fixed;
        top: var(--space-md);
        left: 50%;
        transform: translateX(-50%) translateY(-200%);
        z-index: var(--z-max);
        background: var(--interactive);
        color: var(--on-accent);
        padding: var(--space-xs) var(--space-lg);
        border-radius: var(--radius-full);
        font-family: var(--font-label);
        font-size: var(--_text-sm);
        font-weight: var(--font-label-weight, 600);
        text-decoration: none;
        transition: transform var(--duration-fast) var(--ease-out-expo);
        white-space: nowrap;
      }

      .skip-link:focus,
      .skip-link:focus-visible {
        transform: translateX(-50%) translateY(0);
        box-shadow: var(--interactive-focus), 0 0 20px rgba(var(--interactive-rgb), 0.3);
        outline: 2px solid transparent;
        outline-offset: 2px;
      }
    `,
  ];

  constructor() {
    super();
    this.target = '#main';
  }

  _onClick(e) {
    if (!this.target) return;
    const dest = queryDeep(document, this.target);
    if (!dest) return;
    e.preventDefault();
    const hadTabIndex = dest.hasAttribute('tabindex');
    if (!hadTabIndex && dest.tabIndex < 0) {
      dest.setAttribute('tabindex', '-1');
      dest.addEventListener(
        'blur',
        () => {
          dest.removeAttribute('tabindex');
        },
        { once: true },
      );
    }
    dest.focus({ preventScroll: false });
    dest.scrollIntoView?.({ block: 'start' });
  }

  render() {
    const safeHref = sanitizeUrl(this.target, { fragmentOnly: true });
    return html`
      <a
        class="skip-link"
        href=${safeHref || '#'}
        @click=${this._onClick}
        part="base link"
      >
        <slot>Skip to content</slot>
      </a>
    `;
  }
}
