import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, flag, list } from '../shared/props.js';
import { observeIntersect } from '../shared/subscriptions.js';

/*
 * Pacing between lines when a line carries no explicit delay. A command waits
 * longer (the pause reads as a person deciding what to type next) while
 * output follows its command quickly, like a process answering. Both are
 * per-line overridable via the line's `delay` field.
 */
const COMMAND_DELAY = 500;
const OUTPUT_DELAY = 150;
/* Pause at the end of a completed transcript before a looping replay clears it. */
const LOOP_PAUSE = 2000;

/**
 * Animated terminal window: a chrome'd frame that types commands
 * character-by-character and prints their output line by line.
 *
 * The typing machinery mirrors arc-typewriter's setTimeout chain rather than
 * importing it: typewriter animates one string, this sequences many lines
 * with three behaviors, and a shared chain would fit neither well.
 *
 * Server-side the full completed transcript renders (no animation in Node);
 * on the client, autoplay blanks it before first paint and replays it when
 * the element scrolls into view. Under prefers-reduced-motion the transcript
 * renders complete immediately and nothing animates, as arc-typewriter
 * does.
 *
 * @tag arc-terminal
 * @status stable
 * @prop {Array<{ type: 'command' | 'output' | 'comment', text: string, delay?: number }>} lines - The transcript, as objects of shape { type: 'command' | 'output' | 'comment', text: string, delay?: number }. Commands get the prompt glyph and type character-by-character; output lines appear whole; comments render muted. `delay` is milliseconds before the line starts (default 500 for commands, 150 otherwise). Set it from script, a framework binding, or a JSON attribute.
 * @prop {string} prompt - Prompt glyph rendered before each command line.
 * @prop {string} title - Text centered in the window chrome bar. When empty, only the window orbs render.
 * @prop {number} speed - Milliseconds per character when typing command lines.
 * @prop {boolean} autoplay - Start the animation when the element scrolls into view. Defaults to true; disable from JS or a framework wrapper with a false property value, then drive it with play().
 * @prop {boolean} loop - Replay the transcript indefinitely, pausing briefly at the end of each cycle.
 * @fires {CustomEvent<void>} arc-complete - Fired when the whole sequence has finished printing (each cycle, when looping)
 * @slot none
 * @csspart base - The root element.
 * @csspart terminal
 * @csspart titlebar
 * @csspart orbs
 * @csspart title
 * @csspart body
 * @csspart line
 * @csspart prompt
 * @csspart text
 * @csspart cursor
 */
export class ArcTerminal extends DeclaredPropsMixin(LitElement) {
  static properties = {
    lines: list(),
    prompt: { type: String },
    title: { type: String },
    speed: { type: Number },
    autoplay: flag(true, { negative: 'no-autoplay', reflect: false }),
    loop: flag(false),
    _lineIndex: { state: true },
    _charIndex: { state: true },
    _started: { state: true },
    _complete: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: block;
        filter: var(--_sq-shadow-overlay, none);
      }

      .terminal {
        position: relative;
        background: var(--surface-primary);
        border: 1px solid color-mix(in srgb, var(--border-default) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-lg) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-lg, none);
        overflow: var(--_sq-overflow, hidden);
        box-shadow: var(--shadow-overlay);
      }

      .terminal::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--border-default);
        clip-path: var(--_sq-ring-lg, none);
      }

      /* The house window chrome: same family as arc-code-block's window
         variant: three orbs, hairline divider, centered mono title.
         3-column grid keeps the title centered while space is available and
         truncates it with ellipsis instead of colliding with the orbs on narrow
         viewports. */
      .terminal__titlebar {
        display: grid;
        grid-template-columns: minmax(max-content, 1fr) minmax(0, auto) minmax(max-content, 1fr);
        align-items: center;
        gap: var(--space-sm);
        padding: var(--space-sm) var(--space-md);
        border-bottom: 1px solid var(--divider);
        background: var(--surface-primary);
        position: relative;
      }

      .terminal__orbs {
        grid-column: 1;
        justify-self: start;
        display: flex;
        gap: 8px;
      }

      .terminal__orb {
        width: 12px;
        height: 12px;
        border-radius: var(--radius-full);
        corner-shape: round;
      }

      .terminal__orb--close    { background: var(--orb-close); }
      .terminal__orb--minimize { background: var(--orb-minimize); }
      .terminal__orb--maximize { background: var(--orb-maximize); }

      .terminal__title {
        grid-column: 2;
        justify-self: center;
        min-width: 0;
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-family: var(--font-mono);
        font-size: var(--_text-sm);
        color: var(--text-muted);
      }

      .terminal__body {
        padding: var(--space-md);
        font-family: var(--font-mono);
        font-size: var(--code-size);
        line-height: var(--code-lh);
        color: var(--text-secondary);
        overflow-x: auto;
      }

      .terminal__line--command {
        display: flex;
        gap: var(--space-sm);
        color: var(--text-primary);
      }

      .terminal__line--comment {
        color: var(--text-ghost);
      }

      /* Lines whose turn has not come yet keep their box but not their ink:
         the frame holds its final height from the first frame, so nothing
         below it shifts while the transcript prints. */
      .terminal__line--pending {
        visibility: hidden;
      }

      .terminal__prompt {
        flex-shrink: 0;
        color: var(--accent-primary);
        user-select: none;
      }

      .terminal__text {
        min-width: 0;
        white-space: pre-wrap;
        word-break: break-word;
      }

      .terminal__cursor {
        display: inline-block;
        width: 0.55em;
        height: 1.05em;
        margin-inline-start: 1px;
        vertical-align: text-bottom;
        background: var(--accent-primary);
        box-shadow: 0 0 8px rgba(var(--accent-primary-rgb), 0.55);
        animation: blink 1s step-end infinite;
      }

      @keyframes blink {
        50% { opacity: 0; }
      }

      @media (prefers-reduced-motion: reduce) {
        .terminal__cursor {
          animation: none;
        }
      }
    `,
  ];

  constructor() {
    super();
    this.prompt = '$';
    this.title = '';
    this.speed = 50;
    this._lineIndex = 0;
    this._charIndex = 0;
    this._started = false;
    this._complete = false;
    this._timeoutId = null;
    this._watching = false;
    this._reducedMotion = false;
    // The scroll-into-view watch. A controller rather than a hand-rolled
    // IntersectionObserver: attach/detach are keyed to the host's connection,
    // so a reparented terminal keeps (or regains) its watch without a second
    // teardown path to pair. `_watching` is how the watch is switched off for
    // a *state* (armed becomes playing) rather than a lifecycle: play()
    // clears it, the resolver returns null, the controller releases.
    observeIntersect(
      this,
      () => (this._watching ? this : null),
      (entries) => {
        // play() clears _watching synchronously, so a second entry queued
        // behind the first cannot restart playback from the top.
        if (this._watching && entries.some((entry) => entry.isIntersecting)) this.play();
      },
      { threshold: 0.2 },
    );
  }

  connectedCallback() {
    super.connectedCallback();
    this._mqListener = (e) => {
      this._reducedMotion = e.matches;
      if (this._reducedMotion && this._started && !this._complete) {
        this._clearTimeout();
        this._watching = false;
        this._finish(true);
      }
    };
    this._mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    this._reducedMotion = Boolean(this._mq?.matches);
    this._mq?.addEventListener('change', this._mqListener);

    // Resume mid-playback if disconnected and reconnected before completing.
    if (
      this.hasUpdated &&
      this._started &&
      !this._watching &&
      !this._complete &&
      this._timeoutId === null
    ) {
      if (this._reducedMotion) {
        this._finish(true);
      } else if (this._charIndex > 0) {
        this._typeChar(this._lineIndex, this._charIndex);
      } else {
        this._advance(this._lineIndex);
      }
    }
  }

  firstUpdated() {
    this._armAutoplay();
  }

  /**
   * Blank the transcript and wait for the element to scroll into view.
   *
   * Not called from the first connectedCallback; see the comment
   * there. A blanked transcript is not what the server rendered, so it cannot
   * be the state the client's first render runs against.
   */
  _armAutoplay() {
    if (!this.autoplay || this._complete) return;
    if (typeof IntersectionObserver === 'undefined') {
      this.play();
      return;
    }
    // Blank the transcript before the first client *paint* so a server-rendered
    // full transcript doesn't flash and then wipe. Under reduced motion the
    // transcript must stay visible the whole time, so it is never blanked.
    if (!this._reducedMotion) this._started = true;
    this._watching = true;
    // _watching is not reactive state, so guarantee the update
    // that lets the controller's resolver see it: under reduced motion the
    // blanking above schedules nothing.
    this.requestUpdate();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._clearTimeout();
    if (this._mq) {
      this._mq.removeEventListener('change', this._mqListener);
    }
  }

  updated(changed) {
    // A new transcript restarts a running animation. Before any playback the
    // static full transcript re-renders from the new array.
    //
    // Running, not merely armed: while the watch is still waiting for the
    // element to scroll in, `_started` is true but nothing is playing, and
    // play() here would drop that watch and type an off-screen terminal. The
    // waiting watch picks up the new array by itself. That distinction is
    // also what keeps the firstUpdated handover above from reading as a new
    // transcript.
    if (
      changed.has('lines') &&
      changed.get('lines') !== undefined &&
      this._started &&
      !this._watching
    ) {
      this.play();
    }
  }

  _clearTimeout() {
    if (this._timeoutId != null) {
      clearTimeout(this._timeoutId);
      this._timeoutId = null;
    }
  }

  /** The lines array, defensively normalized so render never throws. */
  _normalizedLines() {
    if (!Array.isArray(this.lines)) return [];
    return this.lines.filter(Boolean).map((line) => ({
      type: line.type === 'command' || line.type === 'comment' ? line.type : 'output',
      text: typeof line.text === 'string' ? line.text : String(line.text ?? ''),
      delay: line.delay,
    }));
  }

  /**
   * Play the sequence from the beginning.
   *
   * @returns {void}
   */
  play() {
    this._clearTimeout();
    // Armed → playing: the resolver sees this and the controller releases the
    // scroll watch on the update this method's state changes schedule.
    this._watching = false;
    this._started = true;
    this._complete = false;
    this._lineIndex = 0;
    this._charIndex = 0;

    if (this._reducedMotion || this._normalizedLines().length === 0) {
      this._finish(true);
      return;
    }
    this._advance(0);
  }

  /**
   * Return to the blank, pre-animation state without starting playback.
   *
   * @returns {void}
   */
  reset() {
    this._clearTimeout();
    this._watching = false;
    this._started = true;
    this._complete = false;
    this._lineIndex = 0;
    this._charIndex = 0;
  }

  _finish(instant) {
    this._lineIndex = this._normalizedLines().length;
    this._charIndex = 0;
    this._complete = true;
    this.dispatchEvent(new CustomEvent('arc-complete', { bubbles: true, composed: true }));
    // The instant path (reduced motion, empty transcript) never loops: a
    // zero-length cycle repeating forever is a busy-loop, and under reduced
    // motion a clearing-and-reappearing transcript is exactly the motion the
    // preference asked not to see.
    if (this.loop && !instant) {
      this._timeoutId = setTimeout(() => this.play(), LOOP_PAUSE);
    }
  }

  _advance(index) {
    const lines = this._normalizedLines();
    if (index >= lines.length) {
      this._finish(false);
      return;
    }
    const line = lines[index];
    this._lineIndex = index;
    this._charIndex = 0;
    const delay = line.delay ?? (line.type === 'command' ? COMMAND_DELAY : OUTPUT_DELAY);
    const chars = [...line.text];
    this._timeoutId = setTimeout(() => {
      this._timeoutId = null;
      if (line.type === 'command' && chars.length > 0) {
        this._typeChar(index, 1);
      } else {
        this._lineIndex = index + 1;
        this._advance(index + 1);
      }
    }, delay);
  }

  _typeChar(index, count) {
    this._timeoutId = null;
    const line = this._normalizedLines()[index];
    if (!line) return;
    const chars = [...line.text];
    this._charIndex = count;
    if (count >= chars.length) {
      this._lineIndex = index + 1;
      this._charIndex = 0;
      this._advance(index + 1);
      return;
    }
    this._timeoutId = setTimeout(() => this._typeChar(index, count + 1), this.speed);
  }

  _renderPrompt() {
    return html`<span class="terminal__prompt" part="prompt">${this.prompt}</span>`;
  }

  _renderCursor() {
    return html`<span class="terminal__cursor" part="cursor"></span>`;
  }

  _renderLine(line, index, done) {
    const revealed = done || index < this._lineIndex;
    const typing = !done && index === this._lineIndex && line.type === 'command';
    const pending = !revealed && !typing;
    const classes = `terminal__line terminal__line--${line.type}${pending ? ' terminal__line--pending' : ''}`;
    const text = typing ? [...line.text].slice(0, this._charIndex).join('') : line.text;

    if (line.type === 'command') {
      return html`<div class=${classes} part="line">${this._renderPrompt()}<span class="terminal__text" part="text">${text}${typing ? this._renderCursor() : ''}</span></div>`;
    }
    return html`<div class=${classes} part="line"><span class="terminal__text" part="text">${text.length > 0 ? text : '\u00A0'}</span></div>`;
  }

  render() {
    const lines = this._normalizedLines();
    // Before playback ever starts (server render, or autoplay off) the full
    // completed transcript shows: the content is never hidden behind an
    // animation that might not run.
    const done = !this._started || this._complete;

    return html`
      <div class="terminal" part="base terminal">
        <div class="terminal__titlebar" part="titlebar">
          <div class="terminal__orbs" part="orbs">
            <span class="terminal__orb terminal__orb--close"></span>
            <span class="terminal__orb terminal__orb--minimize"></span>
            <span class="terminal__orb terminal__orb--maximize"></span>
          </div>
          ${this.title ? html`<span class="terminal__title" part="title">${this.title}</span>` : ''}
        </div>
        <div class="terminal__body" part="body">
          ${lines.map((line, i) => this._renderLine(line, i, done))}
          <div class="terminal__line terminal__line--command${done ? '' : ' terminal__line--pending'}" part="line">${this._renderPrompt()}<span class="terminal__text" part="text">${done ? this._renderCursor() : '\u00A0'}</span></div>
        </div>
      </div>
    `;
  }
}
