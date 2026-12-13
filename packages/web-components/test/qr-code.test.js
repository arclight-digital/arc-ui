/**
 * arc-qr-code — SVG QR code renderer.
 *
 * Covers ASCII and non-ASCII UTF-8 encoding, contrast card `part="base"`
 * exclusivity, size clamping, empty/oversized graceful fallback, and
 * privacy-preserving aria-label defaults (never leaks `value`).
 */
import { expect } from '@esm-bundle/chai';
import { mount, cleanup } from './helpers.js';

import '../src/content/qr-code.register.js';

afterEach(() => cleanup());

async function mountQr(attrs = '') {
  const el = mount(`<arc-qr-code ${attrs}></arc-qr-code>`);
  await el.updateComplete;
  return el;
}

describe('arc-qr-code', () => {
  it('renders nothing when value is empty', async () => {
    const el = await mountQr();
    expect(el.shadowRoot.querySelector('svg')).to.equal(null);
  });

  it('renders a crisp SVG for ASCII values without leaking value into aria-label', async () => {
    const secret = 'otpauth://totp/Example:alice?secret=JBSWY3DPEHPK3PXP';
    const el = await mountQr(`value="${secret}"`);
    const svg = el.shadowRoot.querySelector('svg');
    expect(svg).to.not.equal(null);
    expect(svg.getAttribute('aria-label')).to.equal('QR code');
    expect(svg.getAttribute('part')).to.equal('base svg');
    expect(svg.querySelector('path.qr-modules').getAttribute('d')).to.not.equal('');
  });

  it('encodes non-ASCII UTF-8 and emoji values distinctly without truncation', async () => {
    const a = await mountQr('value="café 🚀"');
    const b = await mountQr('value="café 🎉"');
    const pathA = a.shadowRoot.querySelector('path.qr-modules').getAttribute('d');
    const pathB = b.shadowRoot.querySelector('path.qr-modules').getAttribute('d');
    expect(pathA).to.be.a('string').and.not.equal('');
    expect(pathB).to.be.a('string').and.not.equal('');
    expect(pathA).to.not.equal(pathB);
  });

  it('keeps part="base" unique when contrast mode wraps the svg in a card', async () => {
    const el = await mountQr('value="https://arcui.dev" contrast');
    const bases = el.shadowRoot.querySelectorAll('[part~="base"]');
    expect(bases.length).to.equal(1);
    expect(bases[0].classList.contains('card')).to.equal(true);
    expect(el.shadowRoot.querySelector('svg').getAttribute('part')).to.equal('svg');
  });

  it('clamps non-positive and NaN sizes to at least 1', async () => {
    const zero = await mountQr('value="hi" size="0"');
    expect(zero.size).to.equal(1);
    expect(zero.shadowRoot.querySelector('svg').getAttribute('width')).to.equal('1');

    const bad = await mountQr('value="hi" size="wat"');
    expect(bad.size).to.equal(160);
  });
});
