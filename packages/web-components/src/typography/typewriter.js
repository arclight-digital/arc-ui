import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, flag } from '../shared/props.js';

/**
 * Character-by-character text reveal animation with blinking cursor.
 *
 * @tag arc-typewriter
 * @arc-group marketing
 * @status stable
 * @prop {string} text - The text to type out character by character
 * @prop {number} speed - Milliseconds per character
 * @prop {number} delay - Initial delay in milliseconds before typing starts
 * @prop {boolean} cursor - Show a blinking cursor during and after typing
 * @prop {boolean} loop - Loop the animation indefinitely
 * @prop {boolean} nowrap - Prevent line wrapping inside the typed text
 * @prop {number} pauseEnd - Milliseconds to pause at the end before looping
 * @fires {CustomEvent<void>} arc-complete - Fired when the typing animation finishes revealing all characters
 * @slot none
 * @csspart base - The root element.
 * @csspart text
 */
export class ArcTypewriter extends DeclaredPropsMixin(LitElement) {
  static properties = {
    text: { type: String },
    speed: { type: Number },
    delay: { type: Number },
    cursor: flag(true, { negative: 'no-cursor' }),
    loop: flag(false),
    nowrap: flag(false),
    pauseEnd: { type: Number, reflect: true, attribute: 'pause-end' },
    _displayText: { state: true },
    _started: { state: true },
    _complete: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: inline;
      }

      .typewriter {
        font: inherit;
        white-space: pre-wrap;
      }

      :host([nowrap]) .typewriter {
        white-space: pre;
      }

      :host([cursor]) .typewriter::after {
        content: '|';
        color: var(--accent-primary);
        animation: blink 1s step-end infinite;
      }

      :host([cursor]) .typewriter--done::after {
        animation: blink 1s step-end 3, fadeout 300ms 3s forwards;
      }

      :host([cursor][loop]) .typewriter--done::after {
        animation: blink 1s step-end infinite;
      }

      .typewriter__sr {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }

      @keyframes blink {
        50% { opacity: 0; }
      }

      @keyframes fadeout {
        to { opacity: 0; }
      }

      @media (prefers-reduced-motion: reduce) {
        :host([cursor]) .typewriter::after {
          animation: none;
        }

        :host([cursor]) .typewriter--done::after {
          animation: none;
        }
      }
    `,
  ];

  constructor() {
    super();
    this.text = '';
    this.speed = 50;
    this.delay = 0;
    this.pauseEnd = 2000;
    this._displayText = '';
    this._started = false;
    this._complete = false;
    this._charIndex = 0;
    this._chars = [];
    this._timeoutId = null;
    this._reducedMotion = false;
  }

  connectedCallback() {
    super.connectedCallback();
    this._mqListener = (e) => {
      this._reducedMotion = e.matches;
      if (this._reducedMotion && this._started && !this._complete) {
        this._clearTimeout();
        this._displayText = this.text || '';
        this._charIndex = this._chars.length;
        this._complete = true;
        this.dispatchEvent(new CustomEvent('arc-complete', { bubbles: true, composed: true }));
      }
    };
    this._mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    this._reducedMotion = Boolean(this._mq?.matches);
    this._mq?.addEventListener('change', this._mqListener);

    if (this.hasUpdated && !this._complete && this._timeoutId === null && this.text) {
      if (this._reducedMotion) {
        this._displayText = this.text;
        this._complete = true;
        this.dispatchEvent(new CustomEvent('arc-complete', { bubbles: true, composed: true }));
      } else {
        this._chars = [...this.text];
        this._timeoutId = setTimeout(() => this._typeNextChar(this._charIndex), this.speed);
      }
    }
  }

  firstUpdated() {
    queueMicrotask(() => {
      if (this.isConnected) this._startAnimation();
    });
  }

  updated(changed) {
    if (changed.has('text') && changed.get('text') !== undefined) {
      this._startAnimation();
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._clearTimeout();
    if (this._mq) {
      this._mq.removeEventListener('change', this._mqListener);
    }
  }

  _clearTimeout() {
    if (this._timeoutId != null) {
      clearTimeout(this._timeoutId);
      this._timeoutId = null;
    }
  }

  _startAnimation() {
    this._clearTimeout();
    this._started = true;
    this._complete = false;
    this._chars = [...(this.text || '')];
    this._charIndex = 0;

    if (this._reducedMotion || !this.text) {
      this._displayText = this.text || '';
      this._charIndex = this._chars.length;
      this._complete = true;
      this.dispatchEvent(new CustomEvent('arc-complete', { bubbles: true, composed: true }));
      return;
    }

    this._displayText = '';
    this._timeoutId = setTimeout(() => this._typeNextChar(0), this.delay);
  }

  _typeNextChar(index) {
    this._timeoutId = null;
    const chars = this._chars;
    if (index >= chars.length) {
      this._complete = true;
      this.dispatchEvent(new CustomEvent('arc-complete', { bubbles: true, composed: true }));

      if (this.loop) {
        this._timeoutId = setTimeout(() => this._startAnimation(), this.pauseEnd);
      }
      return;
    }

    this._charIndex = index + 1;
    this._displayText = chars.slice(0, index + 1).join('');
    this._timeoutId = setTimeout(() => this._typeNextChar(index + 1), this.speed);
  }

  /**
   * Restart the typing animation from the beginning.
   *
   * @returns {void}
   */
  replay() {
    this._startAnimation();
  }

  render() {
    const classes = `typewriter${this._complete ? ' typewriter--done' : ''}`;
    const visible = this._started ? this._displayText : this.text || '';

    return html`${
      this.text ? html`<span class="typewriter__sr">${this.text}</span>` : nothing
    }<span class=${classes} part="base text" aria-hidden="true">${visible}</span>`;
  }
}
