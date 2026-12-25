import { LitElement, html, css, nothing } from 'lit';
import qrcode from 'qrcode-generator';
import { tokenStyles } from '../shared-styles.js';
import { DeclaredPropsMixin, flag, oneOf, int, num } from '../shared/props.js';

/**
 * Client-side QR code renderer that encodes any string into a crisp inline SVG. Themes
 * automatically via currentColor, with an optional contrast card for guaranteed scanability on
 * dark backgrounds.
 *
 * @tag arc-qr-code
 * @status beta
 * @prop {string} value - The content to encode (URL, text, Wi-Fi string, 2FA URI, …). Empty values render nothing. Values exceeding QR capacity for the chosen level also render nothing.
 * @prop {number} size - Rendered width and height of the SVG in pixels. The code is vector-based and stays crisp at any size.
 * @prop {'L' | 'M' | 'Q' | 'H'} level - Error-correction level: L (~7% recovery), M (~15%), Q (~25%), H (~30%). Higher levels tolerate more damage/occlusion but produce denser codes.
 * @prop {string} label - Accessible description announced to screen readers (falls back to "QR code"). Describe the purpose, not the encoded value. The value is never exposed by default since it may be a secret.
 * @prop {number} quietZone - Width of the empty border around the code, measured in modules. Scanners rely on this margin to find the code; keep at least 2 against busy backgrounds.
 * @prop {boolean} contrast - Renders the code on a white rounded card with forced dark modules, guaranteeing dark-on-light scanability in both themes. Overrides --qr-fg/--qr-bg. Recommended for scan-critical codes.
 * @slot none
 * @csspart base - The root element. Which element that is depends on `contrast`:
 *   the card wrapper when it is set, the svg otherwise, which is the case `base`
 *   exists for.
 * @csspart svg
 * @csspart card
 */
export class ArcQrCode extends DeclaredPropsMixin(LitElement) {
  static properties = {
    value: { type: String },
    size: num({ default: 160, min: 1, clamp: 'toRange' }),
    level: oneOf(['L', 'M', 'Q', 'H'], { default: 'M' }),
    label: { type: String },
    quietZone: int({ default: 2, min: 0, clamp: 'toRange', attribute: 'quiet-zone' }),
    contrast: flag(false),
    _path: { state: true },
    _count: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host {
        display: inline-block;
        line-height: 0;
        color: var(--text-primary);
      }

      svg {
        display: block;
      }

      .qr-bg {
        fill: var(--qr-bg, transparent);
      }

      .qr-modules {
        fill: var(--qr-fg, currentColor);
      }

      /* Scanners decode dark-on-light far more reliably than inverted codes.
         Contrast mode forces black modules on a white card so the code stays
         scannable in both themes, regardless of --qr-fg/--qr-bg overrides. */
      .card {
        display: inline-block;
        background: rgb(var(--white-rgb));
        padding: var(--space-sm);
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
      }

      .card .qr-bg {
        fill: rgb(var(--white-rgb));
      }

      .card .qr-modules {
        fill: rgb(var(--black-rgb));
      }
    `,
  ];

  constructor() {
    super();
    this.value = '';
    this.size = 160;
    this.label = '';
    this._path = '';
    this._count = 0;
  }

  willUpdate(changed) {
    if (changed.has('value') || changed.has('level')) this._encode();
  }

  _encode() {
    this._path = '';
    this._count = 0;
    if (!this.value) return;

    const level = ['L', 'M', 'Q', 'H'].includes(this.level) ? this.level : 'M';
    try {
      const qr = qrcode(0, level); // typeNumber 0 = auto-size to content
      // qrcode-generator truncates UTF-16 code units with `& 0xff`; encode
      // non-ASCII strings to UTF-8 bytes explicitly so Unicode/emoji scan cleanly.
      let isAscii = true;
      for (let i = 0; i < this.value.length; i++) {
        if (this.value.charCodeAt(i) > 0x7f) {
          isAscii = false;
          break;
        }
      }
      if (isAscii) {
        qr.addData(this.value);
      } else {
        const bytes = new TextEncoder().encode(this.value);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        qr.addData(binary, 'Byte');
      }
      qr.make();

      const count = qr.getModuleCount();
      // Single path, horizontal run-length encoded, one module = one unit.
      let d = '';
      for (let row = 0; row < count; row++) {
        let col = 0;
        while (col < count) {
          if (qr.isDark(row, col)) {
            let run = 1;
            while (col + run < count && qr.isDark(row, col + run)) run++;
            d += `M${col} ${row}h${run}v1h-${run}z`;
            col += run;
          } else {
            col++;
          }
        }
      }
      this._path = d;
      this._count = count;
    } catch {
      // Value exceeds QR capacity for the chosen level: render nothing.
    }
  }

  render() {
    if (!this._path) return nothing;

    const qz = this.quietZone;
    const total = this._count + qz * 2;

    // aria-label never falls back to `value`, since it may be a secret (2FA URI etc.).
    const code = html`
      <svg
        part=${this.contrast ? 'svg' : 'base svg'}
        role="img"
        aria-label=${this.label || 'QR code'}
        width=${this.size}
        height=${this.size}
        viewBox="${-qz} ${-qz} ${total} ${total}"
        shape-rendering="crispEdges"
      >
        <rect class="qr-bg" x=${-qz} y=${-qz} width=${total} height=${total} />
        <path class="qr-modules" d=${this._path} />
      </svg>
    `;

    return this.contrast ? html`<div class="card" part="base card">${code}</div>` : code;
  }
}
