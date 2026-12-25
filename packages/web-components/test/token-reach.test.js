import { expect } from '@esm-bundle/chai';
import { LitElement, html } from 'lit';
import { hostTokens } from '../src/generated/host-tokens.js';
import '../src/input/button.register.js';
import '../src/content/card.register.js';
import '../src/content/spinner.register.js';
import { cleanup } from './helpers.js';

/**
 * A :root / theme / density override must reach into Shadow DOM at any depth.
 *
 * Public tokens (`--space-*`, `--radius-*`, `--focus-*`, `--touch-*`,
 * `--interactive*`, `--surface-*`, `--on-accent`, type contexts, etc.) are NOT
 * declared on `:host` — they inherit natively from `:root` (via `base.css` or
 * the low-priority `@layer arc-defaults` sheet adopted by `shared-styles.js`),
 * so overrides pierce arbitrary Shadow DOM nesting (including composite ARC
 * components and consumer custom elements) without any light-DOM `:where()`
 * forwarding workaround.
 */
let sheet;
let cssText;

before(async () => {
  cssText = await (await fetch(new URL('../src/base.css', import.meta.url))).text();
  sheet = new CSSStyleSheet();
  sheet.replaceSync(cssText);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
});

after(() => {
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet);
});

/** The value a component's shadow tree would see for `token`. */
function seen(el, token) {
  return getComputedStyle(el).getPropertyValue(token).trim();
}

async function mountButton() {
  const el = document.createElement('arc-button');
  el.textContent = 'Go';
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

class ShadowHostProbe extends LitElement {
  render() {
    return html`<arc-button>Nested</arc-button>`;
  }
}
if (!customElements.get('shadow-host-probe')) {
  customElements.define('shadow-host-probe', ShadowHostProbe);
}

describe('a :root override reaches components natively (light DOM & nested Shadow DOM)', () => {
  const touched = [
    '--space-md',
    '--radius-md',
    '--z-dropdown',
    '--touch-min',
    '--text-md',
    '--label-size',
    '--font-accent',
    '--accent-primary',
    '--corner-shape',
    '--radius-control',
  ];
  afterEach(() => {
    for (const t of touched) document.documentElement.style.removeProperty(t);
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-density');
    document.documentElement.removeAttribute('data-corners');
    document.documentElement.removeAttribute('data-controls');
    cleanup();
  });

  const cases = [
    ['--space-md', '16px', '31px'],
    ['--radius-md', '10px', '3px'],
    ['--radius-control', '9999px', '6px'],
    ['--corner-shape', 'round', 'squircle'],
    ['--z-dropdown', '1000', '42'],
    ['--touch-min', '24px', '55px'],
  ];

  for (const [token, def, override] of cases) {
    it(`inherits ${token} into light-DOM and nested Shadow-DOM components`, async () => {
      const el = await mountButton();
      const wrapper = document.createElement('shadow-host-probe');
      document.body.appendChild(wrapper);
      await wrapper.updateComplete;
      const nested = wrapper.shadowRoot.querySelector('arc-button');
      await nested.updateComplete;

      expect(seen(el, token), `${token} default`).to.equal(def);
      expect(seen(nested, token), `nested ${token} default`).to.equal(def);

      document.documentElement.style.setProperty(token, override);
      await el.updateComplete;
      expect(seen(el, token), `${token} after :root override`).to.equal(override);
      expect(seen(nested, token), `nested ${token} after :root override`).to.equal(override);
    });
  }

  it('inherits --body-size, --label-size, and --font-accent overrides directly', async () => {
    const el = await mountButton();
    document.documentElement.style.setProperty('--text-md', '23px');
    document.documentElement.style.setProperty('--label-size', '14px');
    document.documentElement.style.setProperty('--font-accent', 'CustomAccent');
    await el.updateComplete;
    expect(seen(el, '--body-size')).to.equal('23px');
    expect(seen(el, '--label-size')).to.equal('14px');
    expect(seen(el, '--font-accent')).to.include('CustomAccent');
  });

  it('carries [data-theme="light"] and [data-density="compact"] across Shadow DOM boundaries', async () => {
    const wrapper = document.createElement('shadow-host-probe');
    document.body.appendChild(wrapper);
    await wrapper.updateComplete;
    const nested = wrapper.shadowRoot.querySelector('arc-button');
    await nested.updateComplete;

    const darkGlow = seen(nested, '--glow-md');
    document.documentElement.setAttribute('data-theme', 'light');
    document.documentElement.setAttribute('data-density', 'compact');
    await nested.updateComplete;

    expect(seen(nested, '--glow-md')).to.not.equal(darkGlow);
    expect(seen(nested, '--glow-md')).to.include('0.36');
    expect(seen(nested, '--on-accent')).to.equal('rgb(255, 255, 255)');
    expect(seen(nested, '--space-md')).to.equal('12px');
    expect(seen(nested, '--nav-row-inset')).to.equal('6px');
  });

  it('toggles [data-corners="squircle"] on containers across Shadow DOM while keeping pills and spinners round', async () => {
    const wrapper = document.createElement('shadow-host-probe');
    document.body.appendChild(wrapper);
    await wrapper.updateComplete;
    const nested = wrapper.shadowRoot.querySelector('arc-button');
    await nested.updateComplete;

    const card = document.createElement('arc-card');
    card.textContent = 'Card';
    document.body.appendChild(card);
    await card.updateComplete;

    const spinner = document.createElement('arc-spinner');
    document.body.appendChild(spinner);
    await spinner.updateComplete;

    expect(seen(nested, '--corner-shape')).to.equal('round');
    expect(seen(nested, '--radius-md')).to.equal('10px');
    expect(seen(nested, '--radius-control')).to.equal('9999px');

    const btn = nested.shadowRoot.querySelector('.btn');
    const cardShell = card.shadowRoot.querySelector('.card');
    const ring = spinner.shadowRoot.querySelector('.spinner');

    // Rounded mode: circular containers + finite-radius circular controls.
    document.documentElement.setAttribute('data-corners', 'rounded');
    await nested.updateComplete;
    expect(seen(nested, '--corner-shape')).to.equal('round');
    expect(seen(nested, '--radius-md')).to.equal('10px');
    expect(seen(nested, '--radius-control')).to.equal('10px');
    expect(getComputedStyle(btn).borderTopLeftRadius).to.equal('10px');
    if (CSS.supports('corner-shape', 'superellipse(1.55)')) {
      expect(getComputedStyle(btn).cornerShape).to.be.oneOf(['round', 'superellipse(1)']);
    }

    // Shared --radius-control override retunes controls in rounded mode.
    document.documentElement.style.setProperty('--radius-control', '6px');
    expect(getComputedStyle(btn).borderTopLeftRadius).to.equal('6px');
    document.documentElement.style.removeProperty('--radius-control');

    // Squircle mode: superellipse(1.55) across containers and controls; spinners stay round.
    document.documentElement.setAttribute('data-corners', 'squircle');
    await nested.updateComplete;

    expect(seen(nested, '--corner-shape')).to.equal('superellipse(1.55)');
    if (CSS.supports('corner-shape', 'superellipse(1.55)')) {
      expect(seen(nested, '--radius-md')).to.equal('12px');
      expect(seen(nested, '--radius-lg')).to.equal('18px');
      expect(seen(nested, '--radius-control')).to.equal('12px');
      expect(getComputedStyle(cardShell).cornerShape).to.equal('superellipse(1.55)');
      expect(getComputedStyle(btn).cornerShape).to.equal('superellipse(1.55)');
      expect(getComputedStyle(btn).borderTopLeftRadius).to.equal('12px');
      expect(getComputedStyle(ring).cornerShape).to.be.oneOf(['round', 'superellipse(1)']);

      // Shared --radius-control override retunes controls in squircle mode too.
      document.documentElement.style.setProperty('--radius-control', '6px');
      expect(getComputedStyle(btn).borderTopLeftRadius).to.equal('6px');
      document.documentElement.style.removeProperty('--radius-control');

      // Opt-in data-controls="round" pairs squircle containers with full-circle pills.
      document.documentElement.setAttribute('data-controls', 'round');
      expect(getComputedStyle(cardShell).cornerShape).to.equal('superellipse(1.55)');
      expect(getComputedStyle(btn).cornerShape).to.be.oneOf(['round', 'superellipse(1)']);
      expect(seen(nested, '--radius-control')).to.equal('9999px');
      document.documentElement.removeAttribute('data-controls');
    } else if (CSS.supports('clip-path', 'shape(from 0 0, close)')) {
      expect(seen(nested, '--radius-md')).to.equal('12px');
      expect(seen(nested, '--radius-control')).to.equal('12px');
    } else {
      expect(seen(nested, '--radius-md')).to.equal('10px');
    }

    // Scoped [data-corners="round"] subtree resets back inside a squircle page.
    const roundRegion = document.createElement('div');
    roundRegion.setAttribute('data-corners', 'round');
    const innerCard = document.createElement('arc-card');
    innerCard.textContent = 'Round';
    roundRegion.appendChild(innerCard);
    document.body.appendChild(roundRegion);
    await innerCard.updateComplete;

    expect(seen(innerCard, '--corner-shape')).to.equal('round');
    expect(seen(innerCard, '--radius-md')).to.equal('10px');
    expect(seen(innerCard, '--radius-control')).to.equal('9999px');
  });

  it('still lets a single instance win over :root', async () => {
    const el = await mountButton();
    document.documentElement.style.setProperty('--space-md', '31px');
    el.style.setProperty('--space-md', '7px');
    await el.updateComplete;
    expect(seen(el, '--space-md')).to.equal('7px');
  });

  it('lets a :root override of a base token re-resolve compounds', async () => {
    const el = await mountButton();
    expect(seen(el, '--interactive')).to.equal('rgb(77, 126, 247)');

    document.documentElement.style.setProperty('--accent-primary', 'rgb(1, 2, 3)');
    await el.updateComplete;
    expect(seen(el, '--interactive')).to.equal('rgb(1, 2, 3)');
  });
});

describe(':host stays free of public token shadowing (no light-DOM :where() workaround)', () => {
  afterEach(cleanup);

  it('declares only shadow-local compositions on :host', () => {
    const declared = [...hostTokens.cssText.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)].map((m) => m[1]);
    const allowed = /^--(_text-|font-(body|label|mono|quote|display)$|lobe-|glow-status$)/;
    const shadowed = declared.filter((n) => !allowed.test(n));
    expect(shadowed, 'public tokens must not be shadowed on :host').to.deep.equal([]);
  });

  it('does not ship a light-DOM :where(arc-*) forwarding block in base.css', () => {
    expect(cssText).to.not.include(':where(\n  arc-');
    expect(cssText).to.include('@layer arc-defaults;');
  });

  it('lets a font slot override reach a component natively', async () => {
    const el = await mountButton();
    const before = seen(el, '--font-body');
    document.documentElement.style.setProperty('--font-body-family', 'Times');
    await el.updateComplete;
    const after = seen(el, '--font-body');

    expect(after, 'composition picked up the slot').to.not.equal(before);
    expect(after).to.include('Times');
    document.documentElement.style.removeProperty('--font-body-family');
  });
});
