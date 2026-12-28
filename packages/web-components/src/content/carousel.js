import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { hydrateSlots } from '../shared/hydrate-slots.js';
import { isEditingTarget } from '../shared/editing-target.js';
import { DeclaredPropsMixin, flag, num } from '../shared/props.js';

/**
 * A scrollable slide container with navigation arrows, dot indicators, auto-play, looping, and
 * keyboard controls.
 *
 * @tag arc-carousel
 * @arc-group marketing
 * @status stable
 * @prop {boolean} autoPlay - Enables automatic slide advancement on a timer. Pauses on hover and focus, respects prefers-reduced-motion.
 * @prop {number} interval - Auto-play interval in milliseconds between slide transitions.
 * @prop {boolean} loop - Enables wrapping at the edges so the last slide connects to the first and vice versa.
 * @prop {boolean} showDots - Shows dot indicators below the viewport for direct slide navigation.
 * @prop {boolean} showArrows - Shows previous/next arrow buttons on the left and right edges of the viewport.
 * @prop {string} label - Accessible label for the carousel region. Defaults to `"Carousel"`.
 * @fires {CustomEvent<{ value: number, index: number }>} arc-change - Fired when the active slide changes
 * @slot - Default content.
 * @csspart base - The root element.
 * @csspart carousel
 * @csspart viewport
 * @csspart arrow-prev
 * @csspart arrow-next
 * @csspart dots
 * @csspart dot
 */
export class ArcCarousel extends DeclaredPropsMixin(LitElement) {
  /**
   * The three true-by-default flags each take a negative attribute: a true
   * default has no presence-based markup for its false state, and reflecting
   * `="false"` would make `:host([loop])` match while looping is off. See
   * findings #20, #48 and #49.
   */
  static properties = {
    autoPlay: flag(false, { attribute: 'auto-play' }),
    interval: num({ default: 5000, min: 0 }),
    loop: flag(true, { negative: 'no-loop' }),
    showDots: flag(true, { attribute: 'show-dots', negative: 'no-dots' }),
    showArrows: flag(true, { attribute: 'show-arrows', negative: 'no-arrows' }),
    label: { type: String },
    _current: { state: true },
    _total: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; position: relative; }

      .carousel {
        position: relative;
        overflow: hidden;
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
      }

      .carousel__viewport {
        display: flex;
        overflow-x: auto;
        scroll-snap-type: x mandatory;
        scroll-behavior: smooth;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none;
      }

      .carousel__viewport::-webkit-scrollbar { display: none; }

      ::slotted(*) {
        flex: 0 0 100%;
        width: 100%;
        scroll-snap-align: start;
        scroll-snap-stop: always;
      }

      /* Arrows */
      .carousel__arrow {
        position: absolute;
        top: 50%;
        transform: translateY(-50%);
        z-index: 2;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 40px;
        height: 40px;
        border-radius: var(--radius-full);
        corner-shape: round;
        border: 1px solid var(--border-default);
        background: var(--surface-primary);
        color: var(--text-primary);
        cursor: pointer;
        transition: background var(--transition-fast),
                    border-color var(--transition-fast),
                    box-shadow var(--transition-fast),
                    opacity var(--transition-fast);
        opacity: 0.85;
        font-size: var(--_text-md);
        line-height: var(--glyph-lh);
        padding: 0;
      }

      .carousel__arrow:hover {
        background: var(--surface-overlay);
        box-shadow: var(--glow-sm);
        opacity: 1;
      }

      .carousel__arrow:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
      }

      .carousel__arrow--prev { left: var(--space-sm); }
      .carousel__arrow--next { right: var(--space-sm); }

      .carousel__arrow[disabled] {
        opacity: 0.3;
        pointer-events: none;
      }

      /* Dots */
      .carousel__dots {
        display: flex;
        justify-content: center;
        gap: var(--space-sm);
        padding: var(--space-sm) 0;
      }

      .carousel__dot {
        width: 8px;
        height: 8px;
        border-radius: var(--radius-full);
        corner-shape: round;
        border: none;
        background: var(--border-default);
        cursor: pointer;
        padding: 0;
        transition: background var(--transition-fast), transform var(--transition-fast);
      }

      .carousel__dot:hover {
        background: var(--text-muted);
        transform: scale(1.25);
      }

      .carousel__dot--active {
        background: var(--interactive);
        transform: scale(1.25);
      }

      .carousel__dot:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus-ring);
      }

      /* Reduced motion */
      @media (prefers-reduced-motion: reduce) {
        .carousel__viewport { scroll-behavior: auto; }
      }
    `,
  ];

  /** @internal Slots read on the server and before hydration; see ssr.js. */
  static slotReaders = { '': '_onSlotChange' };

  constructor() {
    super();
    this.label = '';
    this._current = 0;
    this._total = 0;
    this._autoPlayTimer = null;
    this._scrollTimer = null;
    this._hovered = false;
    this._focused = false;
    this._programmaticUntil = 0;
  }

  get _paused() {
    return this._hovered || this._focused;
  }

  connectedCallback() {
    super.connectedCallback();
    this._startAutoPlay();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._stopAutoPlay();
    clearTimeout(this._scrollTimer);
    this._scrollTimer = null;
  }

  /* ---- Slide management ---- */

  _onSlotChange(e) {
    const slides = e.target.assignedElements({ flatten: true });
    this._total = slides.length;
    // Ensure current is still valid
    if (this._current >= this._total) {
      this._current = Math.max(0, this._total - 1);
    }
  }

  _slides() {
    const slot = this.shadowRoot?.querySelector('slot');
    return slot ? slot.assignedElements({ flatten: true }) : [];
  }

  _goTo(index) {
    const slides = this._slides();
    if (slides.length === 0) return;

    let next = index;
    if (this.loop) {
      next = (index + slides.length) % slides.length;
    } else {
      next = Math.max(0, Math.min(index, slides.length - 1));
    }

    // The no-op guard, and it used to be `next === this._current && index ===
    // next`, so when clamping *changed* the index the second condition was
    // false, the guard did not fire, and the component re-assigned the same
    // slide, scrolled to it again and announced a change that did not happen
    // (finding #19). The arrow buttons were safe because they carry ?disabled
    // at the rails; `_onKeydown` calls _prev()/_next() directly and reached it.
    //
    // Where the request pointed before clamping is not the component's
    // business. Only whether the slide moved is.
    if (next === this._current) return;
    this._current = next;

    const viewport = this.shadowRoot?.querySelector('.carousel__viewport');
    if (viewport && slides[next]) {
      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const delta =
        slides[next].getBoundingClientRect().left - viewport.getBoundingClientRect().left;
      this._programmaticUntil = performance.now() + (reducedMotion ? 50 : 600);
      viewport.scrollTo({
        left: viewport.scrollLeft + delta,
        behavior: reducedMotion ? 'instant' : 'smooth',
      });
    }

    this.dispatchEvent(
      new CustomEvent('arc-change', {
        detail: { value: this._current, index: this._current },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _onViewportScroll() {
    clearTimeout(this._scrollTimer);
    this._scrollTimer = setTimeout(() => {
      this._scrollTimer = null;
      this._syncFromScroll();
    }, 120);
  }

  _onViewportScrollEnd() {
    clearTimeout(this._scrollTimer);
    this._scrollTimer = null;
    this._programmaticUntil = 0;
    this._syncFromScroll();
  }

  _syncFromScroll() {
    if (performance.now() < this._programmaticUntil) return;
    const viewport = this.shadowRoot?.querySelector('.carousel__viewport');
    const slides = this._slides();
    if (!viewport || slides.length === 0 || viewport.clientWidth === 0) return;
    const vpLeft = viewport.getBoundingClientRect().left;
    let closest = this._current;
    let bestDist = Infinity;
    for (let i = 0; i < slides.length; i++) {
      const dist = Math.abs(slides[i].getBoundingClientRect().left - vpLeft);
      if (dist < bestDist) {
        bestDist = dist;
        closest = i;
      }
    }
    if (closest !== this._current) {
      this._current = closest;
      this.dispatchEvent(
        new CustomEvent('arc-change', {
          detail: { value: this._current, index: this._current },
          bubbles: true,
          composed: true,
        }),
      );
    }
  }

  _prev() {
    this._goTo(this._current - 1);
  }
  _next() {
    this._goTo(this._current + 1);
  }

  /* ---- Auto-play ---- */

  _startAutoPlay() {
    this._stopAutoPlay();
    if (!this.autoPlay || !Number.isFinite(this.interval) || this.interval <= 0) return;
    // Respect prefers-reduced-motion
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    )
      return;
    this._autoPlayTimer = setInterval(
      () => {
        if (!this._paused) this._next();
      },
      Math.max(16, this.interval),
    );
  }

  _stopAutoPlay() {
    if (this._autoPlayTimer) {
      clearInterval(this._autoPlayTimer);
      this._autoPlayTimer = null;
    }
  }

  _onMouseEnter() {
    this._hovered = true;
  }
  _onMouseLeave() {
    this._hovered = false;
  }
  _onFocusIn() {
    this._focused = true;
  }
  _onFocusOut(e) {
    const next = e.relatedTarget;
    if (next && (e.currentTarget?.contains(next) || this.contains(next))) return;
    this._focused = false;
  }

  updated(changed) {
    if (changed.has('autoPlay') || changed.has('interval')) {
      this._startAutoPlay();
    }
  }

  /* ---- Keyboard ---- */

  _onKeydown(e) {
    if (isEditingTarget(e)) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      this._prev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      this._next();
    }
  }

  /* ---- Render ---- */

  /** The slotchange DSD swallows. See shared/hydrate-slots.js. */
  firstUpdated() {
    hydrateSlots(this);
  }

  render() {
    const canPrev = this.loop || this._current > 0;
    const canNext = this.loop || this._current < this._total - 1;
    const dots = Array.from({ length: this._total }, (_, i) => i);

    return html`
      <div
        class="carousel"
        part="base carousel"
        role="region"
        aria-roledescription="carousel"
        aria-label=${this.label || 'Carousel'}
        @keydown=${this._onKeydown}
        @mouseenter=${this._onMouseEnter}
        @mouseleave=${this._onMouseLeave}
        @focusin=${this._onFocusIn}
        @focusout=${this._onFocusOut}
      >
        <div
          class="carousel__viewport"
          part="viewport"
          tabindex="0"
          @scroll=${this._onViewportScroll}
          @scrollend=${this._onViewportScrollEnd}
        >
          <slot @slotchange=${this._onSlotChange}></slot>
        </div>

        ${
          this.showArrows
            ? html`
          <button
            type="button"
            class="carousel__arrow carousel__arrow--prev"
            part="arrow-prev"
            aria-label="Previous slide"
            ?disabled=${!canPrev}
            @click=${this._prev}
          ><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M10 3.5L5.5 8 10 12.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
          <button
            type="button"
            class="carousel__arrow carousel__arrow--next"
            part="arrow-next"
            aria-label="Next slide"
            ?disabled=${!canNext}
            @click=${this._next}
          ><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        `
            : ''
        }

        ${
          this.showDots && this._total > 1
            ? html`
          <div class="carousel__dots" part="dots" role="tablist" aria-label="Slide controls">
            ${dots.map(
              (i) => html`
              <button
                type="button"
                class="carousel__dot ${i === this._current ? 'carousel__dot--active' : ''}"
                part="dot"
                role="tab"
                aria-selected=${i === this._current ? 'true' : 'false'}
                aria-label="Go to slide ${i + 1}"
                @click=${() => this._goTo(i)}
              ></button>
            `,
            )}
          </div>
        `
            : ''
        }
      </div>
    `;
  }
}
