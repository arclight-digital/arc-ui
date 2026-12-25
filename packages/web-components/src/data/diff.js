import { LitElement, html, css } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, oneOf } from '../shared/props.js';

/**
 * Line-based text diff viewer with inline and side-by-side display modes.
 *
 * @tag arc-diff
 * @status stable
 * @prop {string} original - The original text to compare (split by newlines).
 * @prop {string} revised - The modified text to compare (split by newlines).
 * @prop {'inline' | 'side-by-side'} mode - Display mode: 'inline' renders changes in a single column, 'side-by-side' renders two panes in a grid.
 * @slot none
 * @csspart base - The root element.
 * @csspart line
 * @csspart line-number
 * @csspart prefix
 * @csspart container
 */
export class ArcDiff extends DeclaredPropsMixin(LitElement) {
  static properties = {
    original: { type: String },
    revised: { type: String },
    mode: oneOf(['inline', 'side-by-side']),
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; }

      .diff {
        position: relative;
        font-family: var(--font-mono);
        font-size: var(--code-size);
        line-height: var(--code-lh);
        background: var(--surface-primary);
        border: 1px solid color-mix(in srgb, var(--border-subtle) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
        overflow: var(--_sq-overflow, hidden);
      }

      .diff::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--border-subtle);
        clip-path: var(--_sq-ring-md, none);
      }

      .diff__body {
        overflow-x: auto;
        scrollbar-width: thin;
        scrollbar-color: var(--border-default) transparent;
      }

      .diff__line {
        display: flex;
        padding: 1px var(--space-md);
      }

      .diff__line--added {
        background: rgba(var(--color-success-rgb), 0.08);
        color: color-mix(in srgb, var(--color-success), var(--text-primary) 50%);
      }

      .diff__line--removed {
        background: rgba(var(--color-error-rgb), 0.08);
        color: color-mix(in srgb, var(--color-error), var(--text-primary) 50%);
        text-decoration: line-through;
      }

      .diff__line--unchanged {
        color: var(--text-secondary);
      }

      .diff__line--empty {
        min-height: 1lh;
        background: var(--surface-raised);
        opacity: 0.4;
        user-select: none;
      }

      .diff__line-number {
        color: var(--text-ghost);
        user-select: none;
        padding-inline-end: var(--space-sm);
        text-align: end;
        min-width: 3ch;
        flex-shrink: 0;
      }

      .diff__prefix {
        color: var(--text-ghost);
        width: 2ch;
        flex-shrink: 0;
        user-select: none;
      }

      .diff__content {
        white-space: pre;
        flex: 1;
        min-width: 0;
      }

      /* Side-by-side mode */
      :host([mode="side-by-side"]) .diff__body {
        display: grid;
        grid-template-columns: 1fr 1fr;
      }

      :host([mode="side-by-side"]) .diff__pane {
        min-width: 0;
        overflow-x: auto;
      }

      :host([mode="side-by-side"]) .diff__pane + .diff__pane {
        border-inline-start: 1px solid var(--divider);
      }

      @media (prefers-reduced-motion: reduce) {
        :host {
          transition: none;
        }
      }
    `,
  ];

  constructor() {
    super();
    this.original = '';
    this.revised = '';
    /** `{ original, revised, ops }` for the last pair diffed; see `_diffOps`. */
    this._diffMemo = null;
  }

  /**
   * The diff for the current `original`/`revised` pair, computed once per pair.
   *
   * `_computeDiff` is O(m × n) in time *and* memory; it allocates the whole
   * LCS table, and `render()` used to call it directly, so every re-render
   * paid for it again. A `mode` flip, a parent update, anything at all that
   * reached `requestUpdate` rebuilt a table for text that had not moved.
   *
   * Keyed on the two strings rather than on a dirty flag, so the memo is
   * correct whatever drives the update: reverting `revised` to a value it held
   * two renders ago is a cache miss, which is the only reading that cannot go
   * stale. This is invisible to callers by construction, same inputs, same
   * ops, and the ops array is never handed out or mutated.
   *
   * Not memoised across instances: the key would have to be the pair of full
   * texts, and holding those in a module-level cache keeps every document a
   * page has ever diffed alive for the lifetime of the tab.
   */
  _diffOps() {
    const original = this.original || '';
    const revised = this.revised || '';
    const memo = this._diffMemo;
    if (memo && memo.original === original && memo.revised === revised) return memo.ops;

    const ops = this._computeDiff(original.split(/\r?\n/), revised.split(/\r?\n/));
    this._diffMemo = { original, revised, ops };
    return ops;
  }

  /** Compute LCS-based diff of two line arrays with prefix/suffix trimming and bounded memory. */
  _computeDiff(beforeLines, afterLines) {
    const mTotal = beforeLines.length;
    const nTotal = afterLines.length;

    // Trim matching prefix and suffix in O(min(m, n)) to shrink the LCS core.
    let prefix = 0;
    const minLen = Math.min(mTotal, nTotal);
    while (prefix < minLen && beforeLines[prefix] === afterLines[prefix]) prefix++;

    let suffix = 0;
    while (
      suffix < minLen - prefix &&
      beforeLines[mTotal - 1 - suffix] === afterLines[nTotal - 1 - suffix]
    ) {
      suffix++;
    }

    const ops = [];
    for (let k = 0; k < prefix; k++) {
      ops.push({ type: 'unchanged', text: beforeLines[k], oldNum: k + 1, newNum: k + 1 });
    }

    const m = mTotal - prefix - suffix;
    const n = nTotal - prefix - suffix;

    if (m === 0) {
      for (let j = 0; j < n; j++) {
        ops.push({ type: 'added', text: afterLines[prefix + j], newNum: prefix + j + 1 });
      }
    } else if (n === 0) {
      for (let i = 0; i < m; i++) {
        ops.push({ type: 'removed', text: beforeLines[prefix + i], oldNum: prefix + i + 1 });
      }
    } else if ((m + 1) * (n + 1) > 2_000_000) {
      // Cap table allocation (~8MB) on very large dissimilar inputs to prevent OOM/hangs.
      for (let i = 0; i < m; i++) {
        ops.push({ type: 'removed', text: beforeLines[prefix + i], oldNum: prefix + i + 1 });
      }
      for (let j = 0; j < n; j++) {
        ops.push({ type: 'added', text: afterLines[prefix + j], newNum: prefix + j + 1 });
      }
    } else {
      const stride = n + 1;
      const dp = new Uint32Array((m + 1) * stride);
      for (let i = 1; i <= m; i++) {
        const bLine = beforeLines[prefix + i - 1];
        const row = i * stride;
        const prevRow = (i - 1) * stride;
        for (let j = 1; j <= n; j++) {
          if (bLine === afterLines[prefix + j - 1]) {
            dp[row + j] = dp[prevRow + j - 1] + 1;
          } else {
            const up = dp[prevRow + j];
            const left = dp[row + j - 1];
            dp[row + j] = up >= left ? up : left;
          }
        }
      }

      const midOps = [];
      let i = m;
      let j = n;
      while (i > 0 || j > 0) {
        if (i > 0 && j > 0 && beforeLines[prefix + i - 1] === afterLines[prefix + j - 1]) {
          midOps.push({
            type: 'unchanged',
            text: beforeLines[prefix + i - 1],
            oldNum: prefix + i,
            newNum: prefix + j,
          });
          i--;
          j--;
        } else if (j > 0 && (i === 0 || dp[i * stride + (j - 1)] >= dp[(i - 1) * stride + j])) {
          midOps.push({ type: 'added', text: afterLines[prefix + j - 1], newNum: prefix + j });
          j--;
        } else {
          midOps.push({ type: 'removed', text: beforeLines[prefix + i - 1], oldNum: prefix + i });
          i--;
        }
      }
      for (let k = midOps.length - 1; k >= 0; k--) ops.push(midOps[k]);
    }

    for (let k = 0; k < suffix; k++) {
      const oi = mTotal - suffix + k;
      const ni = nTotal - suffix + k;
      ops.push({ type: 'unchanged', text: beforeLines[oi], oldNum: oi + 1, newNum: ni + 1 });
    }

    return ops;
  }

  _renderLine(op, side = 'inline') {
    if (!op) {
      return html`<div class="diff__line diff__line--empty" aria-hidden="true">&nbsp;</div>`;
    }
    const prefix = op.type === 'added' ? '+' : op.type === 'removed' ? '-' : ' ';
    const lineNum =
      side === 'left'
        ? op.oldNum
        : side === 'right'
          ? op.newNum
          : op.type === 'removed'
            ? op.oldNum
            : op.newNum;
    const cls = `diff__line diff__line--${op.type}`;

    return html`
      <div class="${cls}" part="line">
        <span class="diff__line-number" part="line-number">${lineNum}</span>
        <span class="diff__prefix" part="prefix">${prefix}</span>
        <span class="diff__content">${op.text}</span>
      </div>
    `;
  }

  _alignSideBySide(ops) {
    const left = [];
    const right = [];
    let i = 0;
    while (i < ops.length) {
      if (ops[i].type === 'unchanged') {
        left.push(ops[i]);
        right.push(ops[i]);
        i++;
      } else {
        const removed = [];
        const added = [];
        while (i < ops.length && ops[i].type !== 'unchanged') {
          if (ops[i].type === 'removed') removed.push(ops[i]);
          else added.push(ops[i]);
          i++;
        }
        const rows = Math.max(removed.length, added.length);
        for (let r = 0; r < rows; r++) {
          left.push(removed[r] ?? null);
          right.push(added[r] ?? null);
        }
      }
    }
    return { left, right };
  }

  render() {
    const ops = this._diffOps();

    if (this.mode === 'side-by-side') {
      const { left, right } = this._alignSideBySide(ops);

      return html`
        <div class="diff" part="base container">
          <div class="diff__body">
            <div class="diff__pane">
              ${left.map((op) => this._renderLine(op, 'left'))}
            </div>
            <div class="diff__pane">
              ${right.map((op) => this._renderLine(op, 'right'))}
            </div>
          </div>
        </div>
      `;
    }

    return html`
      <div class="diff" part="base container">
        <div class="diff__body">
          ${ops.map((op) => this._renderLine(op, 'inline'))}
        </div>
      </div>
    `;
  }
}
