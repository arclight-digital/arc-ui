import { LitElement, html, css, nothing, render as litRender } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { breakpoints } from '../generated/breakpoints.js';
import { lockScroll, unlockScroll } from '../shared/scroll-lock.js';
import { trapTabKey, focusFirst, deepActiveElement } from '../shared/focus-trap.js';
import { DismissController } from '../shared/dismiss-controller.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';

/**
 * Horizontal navigation bar with hover-triggered dropdown sub-menus and full keyboard
 * accessibility. Designed for marketing sites, documentation hubs, and product landing pages where
 * top-level sections expand into categorised link lists.
 *
 * @tag arc-navigation-menu
 * @status stable
 * @child arc-nav-item
 * @requires arc-nav-item
 * @fires {CustomEvent<{ href: string, item: { label: string, href: string, description: string } }>} arc-navigate - Fired when a navigation item is selected
 * @fires {CustomEvent<{ value: boolean }>} arc-mobile-menu-toggle - Fired when the mobile hamburger button is clicked. Bubbles composed from the host, so listening on the element or on document both work.
 * @slot - `arc-nav-item` elements. Read as data: the component renders its own copy of each, and the elements you author stay hidden. Target the rendered copy, by role and text, in tests.
 * @csspart base - The root element.
 * @csspart nav
 * @csspart item
 * @csspart trigger
 * @csspart dropdown
 * @csspart dropdown-item
 */
export class ArcNavigationMenu extends LitElement {
  static properties = {
    label: { type: String },
    _items: { state: true },
    _openIndex: { state: true },
    _mobileOpen: { state: true },
    _mobileClosing: { state: true },
    _mobileExpandedIndex: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
        position: relative;
        font-family: var(--font-body);
        /* container-type: inline-size on .nav__container (below) makes the
           component's intrinsic inline size zero: containment is the point,
           but it means a shrink-to-fit parent has nothing to measure. As a
           flex item this host therefore sized to 0, the collapse query read
           0 <= 900, and the desktop bar display:none'd itself at every
           viewport: the site's own top-bar nav vanished on the day the
           container query landed. A contained container must be sized from
           outside, so the host claims the row's free space instead of asking
           its contents. In non-flex contexts flex is inert and display:block
           already spans. */
        flex: 1 1 auto;
        min-width: 0;
      }

      .nav {
        display: flex;
        align-items: center;
        gap: var(--space-xs);
        /* With the host stretching (above), where the items sit inside it is
           the embedder's call; arc-top-bar sets this from nav-align. */
        justify-content: var(--nav-justify, flex-start);
      }

      .nav__item {
        position: relative;
        display: flex;
        align-items: center;
      }

      .nav__trigger {
        display: inline-flex;
        align-items: center;
        gap: var(--space-xs);
        font-family: var(--font-label);
        font-size: var(--_text-xs);
        font-weight: var(--font-label-weight, 600);
        --_trigger-ls: 2px;
        letter-spacing: var(--_trigger-ls);
        text-transform: uppercase;
        color: var(--text-muted);
        background: transparent;
        /* --border-default, not --border-subtle: this is a standalone control
           floating on a bar, not a hairline between rows, and subtle put its
           outline within a point of the background. */
        border: 1px solid var(--border-default);
        /* Follows --radius-control (pill in round, finite radius in rounded/squircle).
           Dropdown rows and mobile panel links keep --radius-sm. */
        position: relative;
        --_bdr: transparent;
        border-radius: calc(var(--radius-control) * var(--_sq-ctrl-br, 1));
        corner-shape: var(--control-corner-shape, round);
        clip-path: var(--_sq-ctrl-clip, none);
        /* The inline padding is asymmetric by half the letter-spacing, which is
           what puts the word in the middle rather than merely putting its *box*
           there. letter-spacing adds its 2px after the final letter too, and
           that trailing space is inside the box being centered, so the glyphs
           end up sitting half of it, 1px, to the left. Derived from the same
           custom property the letter-spacing uses, so the two cannot drift. */
        padding-block: var(--space-sm);
        padding-inline:
          calc(var(--space-sm) + var(--space-xs) + var(--_trigger-ls) / 2)
          calc(var(--space-sm) + var(--space-xs) - var(--_trigger-ls) / 2);
        cursor: pointer;
        text-decoration: none;
        transition:
          color var(--transition-fast),
          background var(--transition-fast),
          border-color var(--transition-fast),
          box-shadow var(--transition-fast),
          transform 120ms var(--ease-out-expo);
        white-space: nowrap;
      }

      .nav__trigger::after {
        content: '';
        display: var(--_sq-ctrl-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--_bdr);
        clip-path: var(--_sq-ctrl-ring, none);
        transition: background var(--transition-fast);
      }

      .nav__trigger:hover,
      .nav__trigger--open {
        color: var(--text-primary);
        background: var(--surface-hover);
        box-shadow: var(--glow-sm);
      }

      /* Press feedback. There was none: the trigger transitioned color,
         background, border and shadow but had no :active rule and no transform
         in its transition list, so it was the one control in the bar that did
         not move under the pointer while the buttons and icon buttons beside it
         did. 0.97 and 120ms are what arc-button uses for a wide control;
         arc-icon-button's 0.93 is pitched for a small square and reads as a
         lurch across something this long. */
      .nav__trigger:active {
        transform: scale(0.97);
      }

      .nav__trigger--active {
        --_bdr: rgba(var(--interactive-rgb), 0.3);
        color: var(--interactive);
        background: rgba(var(--interactive-rgb), 0.06);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-ctrl-br, 1) * 100%), transparent);
        box-shadow: inset 0 0 8px rgba(var(--interactive-rgb), 0.06), 0 0 8px rgba(var(--interactive-rgb), 0.08);
      }

      .nav__trigger--active:hover {
        --_bdr: rgba(var(--interactive-rgb), 0.5);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-ctrl-br, 1) * 100%), transparent);
        box-shadow: inset 0 0 8px rgba(var(--interactive-rgb), 0.08), 0 0 12px rgba(var(--interactive-rgb), 0.12);
      }

      .nav__trigger--muted {
        --_bdr: transparent;
        color: var(--text-muted);
        font-weight: var(--font-body-weight, 500);
        background: transparent;
        border-color: transparent;
      }

      .nav__trigger--muted:hover,
      .nav__trigger--muted.nav__trigger--open {
        --_bdr: transparent;
        color: var(--text-primary);
        background: rgba(var(--text-primary-rgb), 0.12);
        border-color: transparent;
        box-shadow: 0 0 12px rgba(var(--text-primary-rgb), 0.06);
      }

      .nav__trigger--muted.nav__trigger--active {
        --_bdr: transparent;
        color: var(--text-primary);
        background: rgba(var(--interactive-rgb), 0.08);
        border-color: transparent;
        box-shadow: 0 0 12px rgba(var(--interactive-rgb), 0.1);
      }

      .nav__trigger--muted.nav__trigger--active:hover {
        background: rgba(var(--interactive-rgb), 0.12);
        box-shadow: 0 0 16px rgba(var(--interactive-rgb), 0.14);
      }

      .nav__trigger--primary {
        --_bdr: rgba(var(--interactive-rgb), 0.2);
        color: var(--interactive);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-ctrl-br, 1) * 100%), transparent);
        background: rgba(var(--interactive-rgb), 0.04);
      }

      .nav__trigger--primary:hover,
      .nav__trigger--primary.nav__trigger--open {
        --_bdr: rgba(var(--interactive-rgb), 0.4);
        color: var(--interactive);
        background: rgba(var(--interactive-rgb), 0.1);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-ctrl-br, 1) * 100%), transparent);
        box-shadow: var(--interactive-hover);
      }

      .nav__trigger--primary.nav__trigger--active {
        --_bdr: rgba(var(--interactive-rgb), 0.5);
        color: var(--interactive);
        background: rgba(var(--interactive-rgb), 0.1);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-ctrl-br, 1) * 100%), transparent);
        box-shadow: inset 0 0 10px rgba(var(--interactive-rgb), 0.1), 0 0 14px rgba(var(--interactive-rgb), 0.15);
      }

      .nav__trigger--primary.nav__trigger--active:hover {
        --_bdr: rgba(var(--interactive-rgb), 0.6);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-ctrl-br, 1) * 100%), transparent);
        box-shadow: inset 0 0 12px rgba(var(--interactive-rgb), 0.12), 0 0 18px rgba(var(--interactive-rgb), 0.2);
      }

      .nav__trigger:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
      }

      .nav__chevron {
        display: inline-block;
        width: 10px;
        height: 10px;
        transition: transform var(--transition-fast);
      }

      .nav__chevron--open {
        transform: rotate(180deg);
      }

      .nav__dropdown {
        position: absolute;
        top: 100%;
        inset-inline-start: 0;
        min-width: 280px;
        background: var(--surface-raised);
        border: 1px solid color-mix(in srgb, var(--border-default) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_nav-dd-clip, var(--_sq-clip-md, none));
        padding: var(--space-sm);
        box-shadow: var(--shadow-overlay);
        z-index: var(--z-dropdown);
        display: none;
        opacity: 0;
        transform: translateY(4px);
        pointer-events: none;
        transition:
          opacity var(--transition-fast),
          transform var(--transition-fast),
          display var(--transition-fast),
          overlay var(--transition-fast);
        transition-behavior: allow-discrete;
      }

      .nav__dropdown::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--border-default);
        clip-path: var(--_nav-dd-ring, var(--_sq-ring-md, none));
      }

      .nav__dropdown--open {
        display: block;
        opacity: 1;
        transform: translateY(0);
        pointer-events: auto;
      }

      @starting-style {
        .nav__dropdown--open {
          opacity: 0;
          transform: translateY(4px);
        }
      }

      .nav__dropdown-item {
        display: block;
        text-align: start;
        background: none;
        border: none;
        padding: var(--touch-pad) var(--space-md);
        min-height: var(--touch-min);
        border-radius: var(--radius-sm);
        cursor: pointer;
        text-decoration: none;
        color: var(--text-primary);
        transition: background var(--transition-fast);
      }

      .nav__dropdown-item:hover {
        background: rgba(var(--interactive-rgb), 0.08);
      }

      .nav__dropdown-item:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
      }

      .nav__dropdown-label {
        display: block;
        font-size: var(--_text-sm);
        font-weight: var(--font-body-weight, 500);
        color: var(--text-primary);
        margin-bottom: 2px; /* cosmetic micro-spacing */
      }

      .nav__dropdown-desc {
        display: block;
        font-size: var(--_text-sm);
        color: var(--text-muted);
        line-height: var(--ui-lh);
      }

      .nav__slot-host { display: none; }

      /* The query container for the desktop bar.
       *
       * A wrapper rather than :host, and the reason is that containment is
       * public. container-type: inline-size implies contain: layout style
       * inline-size on whatever carries it, and on :host that is the custom
       * element itself, so a consumer's page would inherit a containing block
       * for fixed-position content and an element whose size stops depending on
       * its contents, neither of which this component asked them to accept.
       *
       * It would also re-create the hazard the mobile overlay already routes
       * around. That overlay renders into a portal rather than this shadow root
       * (finding #67) precisely because ancestors kept clipping and stacking
       * it; a layout-contained host is one more such ancestor, waiting for the
       * next fixed child. Wrapping only the thing the query is about costs one
       * block-level div and leaves both problems unmade. */
      .nav__container {
        container-type: inline-size;
        container-name: nav;
        display: block;
      }

      /* ── Mobile panel ── */
      /* nav-fit: keep in step with tokens.breakpoint.navFit.
         Literal for prism's sake; see the note in arc-top-bar. Guarded by
         check-breakpoint-drift.js.

         A container query, not a media query (V4-PLAN 4.4). The unit here is
         the component: a nav in a narrow sidebar should collapse whatever the
         viewport is doing, and a nav in a wide page should not collapse because
         a phone is holding the page. It is also what makes the desktop bar
         testable: a test can set the container's width, and could never set
         the viewport's.

         navFit, not navCollapse: this measures the *column the pills sit in*,
         not the page. Carrying the 900px viewport number into a container
         query hid the nav on every docs page at every desktop width: the
         search box and actions leave the centre column ~860px inside the
         bar's 1280px cap, which a 900px reading calls mobile while the
         viewport-keyed hamburger stays hidden. See the token's comment. */
      @container nav (max-width: 480px) {
        .nav { display: none; }
      }

      .mobile-backdrop {
        display: none;
        position: fixed;
        inset: 0;
        top: var(--nav-height);
        background: var(--overlay-backdrop);
        z-index: var(--z-overlay);
      }

      .mobile-backdrop--open {
        display: block;
        animation: mobile-fade-in var(--duration-enter) var(--ease-out-expo) both;
      }

      .mobile-backdrop--closing {
        display: block;
        animation: mobile-fade-out var(--duration-exit) var(--ease-in) both;
      }

      .mobile-panel {
        display: none;
        position: fixed;
        top: var(--nav-height);
        inset-inline-start: 0;
        inset-inline-end: 0;
        max-height: calc(100dvh - var(--nav-height));
        overflow-x: hidden;
        overflow-y: auto;
        overscroll-behavior: contain;
        background:
          radial-gradient(120% 80% at 50% 0%, rgba(var(--accent-primary-rgb), 0.07), rgba(var(--accent-primary-rgb), 0) 70%),
          color-mix(in srgb, var(--surface-base) 92%, transparent);
        backdrop-filter: blur(12px) saturate(130%);
        -webkit-backdrop-filter: blur(12px) saturate(130%);
        box-shadow: var(--shadow-lg);
        z-index: var(--z-overlay);
        will-change: clip-path, opacity;
      }

      /* The lit hairline every other v3 surface ends on (the footer's horizon,
         the tooltip's top edge), rather than a flat --divider. The panel hangs
         from the bar, so its own bottom edge is where it meets the page. */
      .mobile-panel::after {
        content: '';
        position: absolute;
        inset-inline: 0;
        bottom: 0;
        height: 1px;
        background: var(--divider-glow);
      }

      .mobile-panel--open {
        display: block;
        animation: mobile-slide-in var(--duration-enter) var(--ease-out-expo) both;
      }

      .mobile-panel--closing {
        display: block;
        animation: mobile-slide-out var(--duration-exit) var(--ease-in) both;
      }

      .mobile-panel--open .mobile-item {
        animation: mobile-item-in 400ms var(--ease-out-expo) both;
      }

      .mobile-panel--closing .mobile-item {
        animation: mobile-item-out var(--duration-exit) var(--ease-in) both;
      }

      @keyframes mobile-fade-in {
        from { opacity: 0; }
        to { opacity: 1; }
      }

      @keyframes mobile-fade-out {
        from { opacity: 1; }
        to { opacity: 0; }
      }

      @keyframes mobile-slide-in {
        from { clip-path: inset(0 0 100% 0); opacity: 0; }
        to { clip-path: inset(0 0 0 0); opacity: 1; }
      }

      @keyframes mobile-slide-out {
        from { clip-path: inset(0 0 0 0); opacity: 1; }
        to { clip-path: inset(0 0 100% 0); opacity: 0; }
      }

      @keyframes mobile-item-in {
        from { opacity: 0; transform: translateY(-8px); }
        to { opacity: 1; transform: translateY(0); }
      }

      @keyframes mobile-item-out {
        from { opacity: 1; transform: translateY(0); }
        to { opacity: 0; transform: translateY(-8px); }
      }

      .mobile-glow {
        height: 2px;
        background: var(--divider-glow);
      }

      .mobile-list {
        list-style: none;
        margin: 0;
        padding: var(--space-md);
        display: flex;
        flex-direction: column;
        gap: var(--space-xs);
      }

      .mobile-item {}

      .mobile-trigger {
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100%;
        padding: var(--space-md) var(--space-lg);
        min-height: var(--touch-min);
        background: transparent;
        border: 1px solid transparent;
        border-radius: var(--radius-md);
        color: var(--text-primary);
        font-family: var(--font-label);
        font-size: var(--section-title-size);
        font-weight: var(--section-title-weight);
        letter-spacing: var(--section-title-spacing);
        text-transform: uppercase;
        text-decoration: none;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
        transition: color var(--transition-fast), background var(--transition-fast),
          border-color var(--transition-fast), box-shadow var(--transition-fast),
          transform 80ms var(--ease-standard);
      }

      .mobile-trigger:hover {
        color: var(--text-primary);
        background: var(--surface-hover);
        box-shadow: var(--glow-sm);
      }

      .mobile-trigger:active {
        transform: scale(0.98);
        background: rgba(var(--interactive-rgb), 0.08);
        border-color: rgba(var(--interactive-rgb), 0.25);
        transition-duration: 0ms;
      }

      /* One row is marked, and it is marked the way v3 marks state everywhere
         else: tint, glow, accent text. A fill and border on every row would
         rank none of them. The color goes through the theme's solved
         text mix, so the label holds AA on the tint in both themes. */
      .mobile-trigger--active {
        color: color-mix(in srgb, var(--interactive), var(--text-primary) var(--accent-text-mix, 0%));
        background: rgba(var(--interactive-rgb), 0.08);
        border-color: rgba(var(--interactive-rgb), 0.28);
        box-shadow: var(--glow-sm);
      }

      .mobile-trigger--active:hover {
        border-color: rgba(var(--interactive-rgb), 0.45);
        box-shadow: var(--glow-md);
      }

      .mobile-trigger--muted {
        color: var(--text-muted);
        font-weight: var(--field-weight, 400);
        border-color: transparent;
        background: transparent;
      }

      .mobile-trigger--muted:hover {
        color: var(--text-primary);
        background: rgba(var(--text-primary-rgb), 0.06);
        box-shadow: var(--glow-sm);
      }

      .mobile-trigger--muted.mobile-trigger--active {
        color: var(--text-primary);
        background: rgba(var(--interactive-rgb), 0.06);
        border-color: rgba(var(--interactive-rgb), 0.2);
        box-shadow: 0 0 8px rgba(var(--interactive-rgb), 0.08);
      }

      .mobile-trigger--muted.mobile-trigger--active:hover {
        background: rgba(var(--interactive-rgb), 0.1);
        box-shadow: var(--interactive-hover);
      }

      .mobile-trigger--primary {
        color: var(--interactive);
        border-color: rgba(var(--interactive-rgb), 0.2);
        background: rgba(var(--interactive-rgb), 0.04);
      }

      .mobile-trigger--primary:hover {
        color: var(--interactive);
        background: rgba(var(--interactive-rgb), 0.1);
        border-color: rgba(var(--interactive-rgb), 0.4);
        box-shadow: var(--interactive-hover);
      }

      .mobile-trigger--primary.mobile-trigger--active {
        color: var(--interactive);
        background: rgba(var(--interactive-rgb), 0.1);
        border-color: rgba(var(--interactive-rgb), 0.5);
        box-shadow: inset 0 0 10px rgba(var(--interactive-rgb), 0.1),
          0 0 14px rgba(var(--interactive-rgb), 0.15);
      }

      .mobile-trigger--primary.mobile-trigger--active:hover {
        border-color: rgba(var(--interactive-rgb), 0.6);
        box-shadow: inset 0 0 12px rgba(var(--interactive-rgb), 0.12),
          0 0 18px rgba(var(--interactive-rgb), 0.2);
      }

      .mobile-chevron {
        width: 12px;
        height: 12px;
        transition: transform var(--transition-fast);
        flex-shrink: 0;
      }

      .mobile-chevron--open {
        transform: rotate(180deg);
      }

      .mobile-children {
        display: grid;
        grid-template-rows: 0fr;
        visibility: hidden;
        transition: grid-template-rows var(--transition-slow), visibility var(--transition-slow);
      }

      .mobile-children--open {
        grid-template-rows: 1fr;
        visibility: visible;
      }

      .mobile-children__inner {
        overflow: hidden;
        padding: 0 var(--space-sm);
      }

      .mobile-child {
        display: block;
        padding: var(--space-sm) var(--space-md);
        min-height: var(--touch-min);
        text-decoration: none;
        color: var(--text-primary);
        font-weight: var(--field-weight, 400);
        font-size: var(--body-size);
        border-radius: var(--radius-sm);
        -webkit-tap-highlight-color: transparent;
        transition: background var(--transition-fast), transform 80ms var(--ease-standard);
        cursor: pointer;
      }

      .mobile-child:hover {
        background: rgba(var(--interactive-rgb), 0.08);
      }

      .mobile-child:active {
        transform: scale(0.98);
        background: rgba(var(--interactive-rgb), 0.12);
        transition-duration: 0ms;
      }

      .mobile-child-label {
        display: block;
      }

      .mobile-child-desc {
        display: block;
        font-size: var(--_text-sm);
        color: var(--text-muted);
        line-height: var(--ui-lh);
        margin-top: 2px;
      }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_onSlotChange' };

  constructor() {
    super();
    this.label = 'Navigation menu';
    this._items = [];
    this._openIndex = -1;
    this._mobileOpen = false;
    this._mobileClosing = false;
    this._mobileExpandedIndex = -1;
    this._closeTimeout = null;
    this._mobileCloseTimer = null;
    this._mobileFocusRaf = 0;
    this._mobileReturnFocus = null;
    this._touchStartY = null;
    this._panelAtTop = false;
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onDocumentKeyDown = this._onDocumentKeyDown.bind(this);
    this._onMobileToggle = this._onMobileToggle.bind(this);
    this._onResize = this._onResize.bind(this);
    this._onPanelAnimEnd = this._onPanelAnimEnd.bind(this);
    this._dismiss = new DismissController(this, {
      onDismiss: () => this._close(),
      onEscape: () => {
        const index = this._openIndex;
        this._close();
        this.shadowRoot?.querySelectorAll('.nav__trigger')?.[index]?.focus();
      },
      when: () => this._openIndex >= 0,
      escape: true,
    });
    this._mobileDismiss = new DismissController(this, {
      pointer: false,
      focus: false,
      escape: true,
      when: () => this._mobileOpen,
      onDismiss: () => this._closeMobile(),
    });
  }

  connectedCallback() {
    super.connectedCallback();
    this.addEventListener('keydown', this._onKeyDown);
    document.addEventListener('arc-mobile-menu-toggle', this._onMobileToggle);
    window.addEventListener('resize', this._onResize);
    if (this._mobileOpen) {
      document.addEventListener('keydown', this._onDocumentKeyDown);
    }
    this._createPortal();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener('keydown', this._onKeyDown);
    document.removeEventListener('keydown', this._onDocumentKeyDown);
    document.removeEventListener('arc-mobile-menu-toggle', this._onMobileToggle);
    window.removeEventListener('resize', this._onResize);
    clearTimeout(this._closeTimeout);
    clearTimeout(this._mobileCloseTimer);
    this._mobileCloseTimer = null;
    if (this._mobileFocusRaf) {
      cancelAnimationFrame(this._mobileFocusRaf);
      this._mobileFocusRaf = 0;
    }
    this._unlockScroll();
    this._destroyPortal();
  }

  _createPortal() {
    this._portal = document.createElement('div');
    this._portal.setAttribute('data-arc-nav-portal', '');
    this._portalRoot = this._portal.attachShadow({ mode: 'open' });
    document.body.appendChild(this._portal);
    // Fill it now rather than waiting for the next render. `updated()` is the
    // only other caller, and a reconnect does not by itself request an update,
    // so a reparented menu was left holding an empty, unstyled portal until
    // something unrelated happened to re-render it (finding #67).
    this._renderPortal();
  }

  _destroyPortal() {
    if (this._portal?.parentNode) {
      this._portal.parentNode.removeChild(this._portal);
    }
    this._portal = null;
    this._portalRoot = null;
  }

  /**
   * Read the items once the first render has a slot to read from.
   *
   * slotchange alone is not enough under declarative shadow DOM: the parser
   * attaches the shadow root and assigns the slot before Lit adopts the tree,
   * so the assignment has already happened by the time this listener exists
   * and the event never arrives. This component mirrors its children into its
   * own nav and hides the light DOM with `.nav__slot-host { display: none }`,
   * so upgrading with zero items doesn't degrade to the plain link list; it
   * renders an empty bar and hides the real links behind it. The site's whole
   * top-bar nav disappeared on the first server-rendered deploy.
   *
   * Same fix, same reason, as arc-segmented-control, and, as there, with no
   * direct read beside this call. hydrateSlots delivers the event the parser
   * ate and `_onSlotChange` does the reading; a second read from inside the
   * update produces Lit's `change-in-update` warning.
   */
  firstUpdated() {
    hydrateSlots(this);
  }

  _onSlotChange(e) {
    this._readItems(e.target);
  }

  _readItems(slot) {
    if (!slot) return;
    const items = slot
      .assignedElements({ flatten: true })
      .filter((el) => el.tagName === 'ARC-NAV-ITEM');
    if (!items.length && !this._items.length) return;
    this._items = items;
  }

  _onDocumentKeyDown(e) {
    if (!this._mobileOpen) return;
    if (e.key === 'Tab') {
      const panel = this._portalRoot?.querySelector('.mobile-panel');
      if (panel) trapTabKey(e, panel);
    }
  }

  _onKeyDown(e) {
    if (e.key === 'Escape') {
      if (this._mobileOpen) {
        e.preventDefault();
        this._closeMobile();
        return;
      }
      if (this._openIndex >= 0) {
        // Captured *before* closing: `_close()` sets `_openIndex` to -1, so
        // reading it afterwards indexed the trigger list with -1, got undefined,
        // and the optional chaining swallowed it. Escape closed the panel and
        // dropped focus to the top of the document, silently (finding #66).
        const index = this._openIndex;
        e.preventDefault();
        this._close();
        const triggers = this.shadowRoot.querySelectorAll('.nav__trigger');
        triggers[index]?.focus();
      }
      return;
    }

    // WAI-ARIA role="menu" keyboard navigation inside the open desktop dropdown.
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      const items = this.shadowRoot?.querySelectorAll('.nav__item') ?? [];
      if (this._openIndex < 0) {
        const trigger = e
          .composedPath?.()
          .find((n) => n?.classList?.contains?.('nav__trigger--has-children'));
        if (trigger && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
          const allTriggers = [...this.shadowRoot.querySelectorAll('.nav__trigger')];
          const idx = allTriggers.indexOf(trigger);
          if (idx >= 0) {
            e.preventDefault();
            this._open(idx);
            this.updateComplete.then(() => {
              const links = [...(items[idx]?.querySelectorAll('[role="menuitem"]') ?? [])];
              if (links.length) (e.key === 'ArrowUp' ? links[links.length - 1] : links[0]).focus();
            });
          }
        }
        return;
      }

      const openDropdown = items[this._openIndex]?.querySelector('.nav__dropdown');
      const links = [...(openDropdown?.querySelectorAll('[role="menuitem"]') ?? [])];
      if (!links.length) return;

      e.preventDefault();
      const active = this.shadowRoot.activeElement;
      const cur = links.indexOf(active);
      let next = 0;
      if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = links.length - 1;
      else if (e.key === 'ArrowDown') next = cur < 0 ? 0 : (cur + 1) % links.length;
      else if (e.key === 'ArrowUp')
        next = cur < 0 ? links.length - 1 : (cur - 1 + links.length) % links.length;
      links[next]?.focus();
    }
  }

  /* ── Desktop dropdown ── */

  _open(index) {
    clearTimeout(this._closeTimeout);
    this._openIndex = index;
  }

  _close() {
    this._openIndex = -1;
  }

  _scheduleClose() {
    clearTimeout(this._closeTimeout);
    this._closeTimeout = setTimeout(() => this._close(), 150);
  }

  _cancelClose() {
    clearTimeout(this._closeTimeout);
  }

  _navigate(e, href, item) {
    this._close();
    if (this._mobileOpen) this._closeMobile();
    const allowed = this.dispatchEvent(
      new CustomEvent('arc-navigate', {
        detail: {
          href,
          item: { label: item.label, href: item.resolvedHref, description: item.description },
        },
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    if (!allowed) {
      e.preventDefault();
    }
  }

  _handleTriggerClick(e, item, index) {
    if (item.hasChildren) {
      if (this._openIndex === index) {
        this._close();
      } else {
        this._open(index);
      }
    } else if (item.resolvedHref) {
      this._navigate(e, item.resolvedHref, item);
    }
  }

  /* ── Mobile panel ── */

  _onMobileToggle(e) {
    const shouldOpen = e.detail?.value ?? !this._mobileOpen;
    if (shouldOpen) {
      this._openMobile();
    } else {
      this._closeMobile();
    }
  }

  /**
   * Close the mobile panel once the bar is wide enough to show itself again.
   *
   * Measured on the component rather than the window, matching the container
   * query that decides the same thing in CSS. Before this the two disagreed
   * whenever the nav was not full-bleed: a nav in a narrow column kept its
   * desktop bar hidden by CSS while the JS, reading a wide viewport, insisted
   * the mobile panel should close, leaving no navigation at all.
   */
  _onResize() {
    const container = this.shadowRoot?.querySelector('.nav__container');
    const width = container?.getBoundingClientRect().width ?? 0;
    if (width > breakpoints.navFit && this._mobileOpen) {
      this._closeMobile();
    }
  }

  _openMobile() {
    clearTimeout(this._mobileCloseTimer);
    this._mobileCloseTimer = null;
    if (this._mobileOpen && !this._mobileClosing) return;
    const reopening = this._mobileClosing;
    this._mobileClosing = false;
    this._mobileOpen = true;
    if (!reopening) {
      this._mobileReturnFocus = deepActiveElement();
    }
    this._lockScroll();
    this._mobileDismiss.activate();
    document.addEventListener('keydown', this._onDocumentKeyDown);
    if (this._mobileFocusRaf) cancelAnimationFrame(this._mobileFocusRaf);
    this._mobileFocusRaf = requestAnimationFrame(() => {
      this._mobileFocusRaf = 0;
      if (!this._mobileOpen || this._mobileClosing) return;
      const panel = this._portalRoot?.querySelector('.mobile-panel');
      if (panel) focusFirst(panel);
    });
  }

  _closeMobile() {
    if (!this._mobileOpen || this._mobileClosing) return;
    this._mobileClosing = true;
    this._mobileExpandedIndex = -1;
    clearTimeout(this._mobileCloseTimer);
    // Safety fallback if animationend never fires (e.g. animation: none).
    this._mobileCloseTimer = setTimeout(() => this._finishMobileClose(), 400);
    this.dispatchEvent(
      new CustomEvent('arc-mobile-menu-toggle', {
        detail: { value: false },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _finishMobileClose() {
    if (!this._mobileOpen && !this._mobileClosing) return;
    clearTimeout(this._mobileCloseTimer);
    this._mobileCloseTimer = null;
    if (this._mobileFocusRaf) {
      cancelAnimationFrame(this._mobileFocusRaf);
      this._mobileFocusRaf = 0;
    }
    this._mobileOpen = false;
    this._mobileClosing = false;
    this._mobileDismiss.deactivate();
    document.removeEventListener('keydown', this._onDocumentKeyDown);
    this._unlockScroll();
    if (this._mobileReturnFocus?.isConnected) {
      this._mobileReturnFocus.focus?.();
    }
    this._mobileReturnFocus = null;
  }

  _onPanelAnimEnd(e) {
    if (e.animationName === 'mobile-slide-out') {
      this._finishMobileClose();
    }
  }

  _lockScroll() {
    lockScroll(this);
  }

  _unlockScroll() {
    unlockScroll(this);
  }

  _onBackdropClick() {
    this._closeMobile();
  }

  /* ── Swipe-to-close ── */

  _onPanelTouchStart(e) {
    if (!this._mobileOpen || this._mobileClosing) return;
    const panel = this._portalRoot?.querySelector('.mobile-panel');
    this._touchStartY = e.touches[0].clientY;
    this._panelAtTop = panel ? panel.scrollTop <= 0 : false;
  }

  _onPanelTouchEnd(e) {
    if (this._touchStartY === null || !this._panelAtTop) {
      this._touchStartY = null;
      return;
    }
    const panel = this._portalRoot?.querySelector('.mobile-panel');
    const stillAtTop = !panel || (panel.scrollTop <= 0 && panel.scrollHeight <= panel.clientHeight);
    const endY = e.changedTouches[0].clientY;
    const delta = this._touchStartY - endY;
    this._touchStartY = null;

    if (stillAtTop && delta > 80) {
      this._closeMobile();
    }
  }

  updated(changed) {
    super.updated(changed);
    if (changed.has('_openIndex')) {
      this._openIndex >= 0 ? this._dismiss.activate() : this._dismiss.deactivate();
    }
    this._renderPortal();
  }

  _renderPortal() {
    if (!this._portalRoot) return;
    // Keyed on the portal root's own state, not on an instance flag.
    // `_createPortal` runs on every connect and builds a *new* shadow root,
    // while a `_portalStyled` boolean survived the reconnect, so after a
    // reparenting the styling step was skipped for a root that had never been
    // styled, and the mobile overlay rendered as unstyled markup over the page.
    // A portal shadow root inherits nothing from its host, so there is no
    // fallback to degrade to (finding #67).
    if (!this._portalRoot.adoptedStyleSheets.length) {
      const sheet = new CSSStyleSheet();
      const cssTexts = (this.constructor.elementStyles || []).map((s) => s.cssText ?? s.toString());
      sheet.replaceSync(cssTexts.join('\n'));
      this._portalRoot.adoptedStyleSheets = [sheet];
    }
    litRender(this._renderMobileOverlay(), this._portalRoot);
  }

  _toggleMobileDropdown(index) {
    this._mobileExpandedIndex = this._mobileExpandedIndex === index ? -1 : index;
  }

  _handleMobileTriggerClick(e, item, index) {
    if (item.hasChildren) {
      this._toggleMobileDropdown(index);
    } else if (item.resolvedHref) {
      this._navigate(e, item.resolvedHref, item);
    }
  }

  render() {
    return html`
      <div part="base" class="nav__slot-host">
        <slot @slotchange=${this._onSlotChange}></slot>
      </div>
      <div class="nav__container">
       <nav class="nav" part="nav" aria-label=${this.label}>
        ${this._items.map((item, i) => {
          const hasChildren = item.hasChildren;
          const isOpen = this._openIndex === i;

          return html`
            <div
              class="nav__item"
              @mouseenter=${hasChildren ? () => this._open(i) : null}
              @mouseleave=${hasChildren ? () => this._scheduleClose() : null}
              part="item"
            >
              ${
                hasChildren
                  ? html`
                <button
                  class="nav__trigger nav__trigger--has-children ${isOpen ? 'nav__trigger--open' : ''} ${item.active ? 'nav__trigger--active' : ''} ${item.variant && item.variant !== 'default' ? `nav__trigger--${item.variant}` : ''}"
                  @click=${(e) => this._handleTriggerClick(e, item, i)}
                  aria-expanded=${String(isOpen)}
                  aria-haspopup="true"
                  part="trigger"
                >
                  ${item.label}
                  <svg class="nav__chevron ${isOpen ? 'nav__chevron--open' : ''}" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                    <path d="M2 3.5L5 6.5L8 3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </button>
              `
                  : html`
                <a
                  class="nav__trigger ${item.active ? 'nav__trigger--active' : ''} ${item.variant && item.variant !== 'default' ? `nav__trigger--${item.variant}` : ''}"
                  href=${item.resolvedHref || nothing}
                  aria-current=${item.active ? 'page' : nothing}
                  @click=${(e) => this._handleTriggerClick(e, item, i)}
                  part="trigger"
                >
                  ${item.label}
                </a>
              `
              }

              ${
                hasChildren
                  ? html`
                <div
                  class="nav__dropdown ${isOpen ? 'nav__dropdown--open' : ''}"
                  @mouseenter=${() => this._cancelClose()}
                  @mouseleave=${() => this._scheduleClose()}
                  role="menu"
                  part="dropdown"
                >
                  ${item.subItems.map(
                    (child) => html`
                    <a
                      class="nav__dropdown-item"
                      href=${child.resolvedHref || nothing}
                      aria-current=${child.active ? 'page' : nothing}
                      role="menuitem"
                      @click=${(e) => this._navigate(e, child.resolvedHref, child)}
                      part="dropdown-item"
                    >
                      <span class="nav__dropdown-label">${child.label}</span>
                      ${
                        child.description
                          ? html`
                        <span class="nav__dropdown-desc">${child.description}</span>
                      `
                          : ''
                      }
                    </a>
                  `,
                  )}
                </div>
              `
                  : ''
              }
            </div>
          `;
        })}
       </nav>
      </div>
    `;
  }

  _renderMobileOverlay() {
    return html`
      <div
        class="mobile-backdrop ${this._mobileOpen && !this._mobileClosing ? 'mobile-backdrop--open' : ''} ${this._mobileClosing ? 'mobile-backdrop--closing' : ''}"
        @click=${this._onBackdropClick}
      ></div>
      <div
        class="mobile-panel ${this._mobileOpen && !this._mobileClosing ? 'mobile-panel--open' : ''} ${this._mobileClosing ? 'mobile-panel--closing' : ''}"
        role="dialog"
        aria-modal="true"
        aria-label=${this.label}
        @animationend=${this._onPanelAnimEnd}
        @touchstart=${this._onPanelTouchStart}
        @touchend=${this._onPanelTouchEnd}
      >
        <div class="mobile-glow"></div>
        <ul class="mobile-list">
          ${this._items.map((item, i) => {
            const hasChildren = item.hasChildren;
            const isExpanded = this._mobileExpandedIndex === i;

            return html`
              <li class="mobile-item" style="animation-delay: ${i * 60}ms">
                ${
                  hasChildren
                    ? html`
                  <button
                    class="mobile-trigger ${item.active ? 'mobile-trigger--active' : ''} ${item.variant && item.variant !== 'default' ? `mobile-trigger--${item.variant}` : ''}"
                    @click=${() => this._toggleMobileDropdown(i)}
                    aria-expanded=${String(isExpanded)}
                  >
                    ${item.label}
                    <svg class="mobile-chevron ${isExpanded ? 'mobile-chevron--open' : ''}" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                      <path d="M2 3.5L5 6.5L8 3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                  </button>
                  <div class="mobile-children ${isExpanded ? 'mobile-children--open' : ''}">
                    <div class="mobile-children__inner">
                      ${item.subItems.map(
                        (child) => html`
                        <a
                          class="mobile-child"
                          href=${child.resolvedHref || nothing}
                          aria-current=${child.active ? 'page' : nothing}
                          @click=${(e) => this._navigate(e, child.resolvedHref, child)}
                        >
                          <span class="mobile-child-label">${child.label}</span>
                          ${
                            child.description
                              ? html`
                            <span class="mobile-child-desc">${child.description}</span>
                          `
                              : ''
                          }
                        </a>
                      `,
                      )}
                    </div>
                  </div>
                `
                    : html`
                  <a
                    class="mobile-trigger ${item.active ? 'mobile-trigger--active' : ''} ${item.variant && item.variant !== 'default' ? `mobile-trigger--${item.variant}` : ''}"
                    href=${item.resolvedHref || nothing}
                    aria-current=${item.active ? 'page' : nothing}
                    @click=${(e) => this._handleMobileTriggerClick(e, item, i)}
                  >
                    ${item.label}
                  </a>
                `
                }
              </li>
            `;
          })}
        </ul>
      </div>
    `;
  }
}
