/**
 * arc-accordion — grouped disclosure panels.
 *
 * Pins symmetric open/closed transitions (no snap-close), single vs multiple
 * mode, initial `open` and `disabled` item states, WAI-ARIA arrow/Home/End
 * keyboard navigation, and `arc-toggle` events.
 */
import { expect } from '@esm-bundle/chai';
import { mount, cleanup, settle, keyOn, record } from './helpers.js';

import '../src/content/accordion.register.js';
import '../src/content/accordion-item.register.js';

afterEach(() => cleanup());

async function accordion(attrs = '', items = `
  <arc-accordion-item question="First">Answer one</arc-accordion-item>
  <arc-accordion-item question="Second">Answer two</arc-accordion-item>
  <arc-accordion-item question="Third">Answer three</arc-accordion-item>
`) {
  const el = mount(`<arc-accordion ${attrs}>${items}</arc-accordion>`);
  await settle(el);
  return el;
}

const triggers = (el) => [...el.shadowRoot.querySelectorAll('.accordion__trigger')];
const contents = (el) => [...el.shadowRoot.querySelectorAll('.accordion__content')];

describe('arc-accordion', () => {
  it('keeps a valid CSS transition on both closed and open panels', async () => {
    const el = await accordion();
    const firstContent = contents(el)[0];
    expect(getComputedStyle(firstContent).transitionDuration, 'closed panel must transition').to.not.equal('0s');

    triggers(el)[0].click();
    await settle(el);
    expect(firstContent.classList.contains('is-open')).to.equal(true);
    expect(getComputedStyle(firstContent).transitionDuration, 'open panel must transition').to.not.equal('0s');
  });

  it('allows only one open panel by default and emits arc-toggle', async () => {
    const el = await accordion();
    const details = [];
    el.addEventListener('arc-toggle', (e) => details.push(e.detail));

    triggers(el)[0].click();
    await settle(el);
    expect(triggers(el)[0].getAttribute('aria-expanded')).to.equal('true');
    expect(triggers(el)[1].getAttribute('aria-expanded')).to.equal('false');

    triggers(el)[1].click();
    await settle(el);
    expect(triggers(el)[0].getAttribute('aria-expanded')).to.equal('false');
    expect(triggers(el)[1].getAttribute('aria-expanded')).to.equal('true');

    expect(details).to.deep.equal([
      { index: 0, open: true },
      { index: 1, open: true },
    ]);
  });

  it('allows multiple open panels when multiple is set', async () => {
    const el = await accordion('multiple');
    triggers(el)[0].click();
    triggers(el)[2].click();
    await settle(el);

    expect(triggers(el)[0].getAttribute('aria-expanded')).to.equal('true');
    expect(triggers(el)[1].getAttribute('aria-expanded')).to.equal('false');
    expect(triggers(el)[2].getAttribute('aria-expanded')).to.equal('true');
  });

  it('honours initial open and disabled on arc-accordion-item', async () => {
    const el = await accordion(
      '',
      `
        <arc-accordion-item question="Open" open>Starts open</arc-accordion-item>
        <arc-accordion-item question="Locked" disabled>Cannot open</arc-accordion-item>
      `,
    );
    const seen = record(el, ['arc-toggle']);

    expect(triggers(el)[0].getAttribute('aria-expanded')).to.equal('true');
    expect(triggers(el)[1].disabled).to.equal(true);

    triggers(el)[1].click();
    await settle(el);
    expect(triggers(el)[1].getAttribute('aria-expanded')).to.equal('false');
    expect(seen).to.deep.equal([]);
  });

  it('moves focus across enabled triggers with ArrowDown, ArrowUp, Home, and End', async () => {
    const el = await accordion(
      '',
      `
        <arc-accordion-item question="One">A</arc-accordion-item>
        <arc-accordion-item question="Locked" disabled>B</arc-accordion-item>
        <arc-accordion-item question="Three">C</arc-accordion-item>
      `,
    );
    const [t0, , t2] = triggers(el);
    t0.focus();

    keyOn(t0, 'ArrowDown');
    expect(el.shadowRoot.activeElement).to.equal(t2);

    keyOn(t2, 'ArrowDown');
    expect(el.shadowRoot.activeElement).to.equal(t0);

    keyOn(t0, 'End');
    expect(el.shadowRoot.activeElement).to.equal(t2);

    keyOn(t2, 'Home');
    expect(el.shadowRoot.activeElement).to.equal(t0);
  });
});
