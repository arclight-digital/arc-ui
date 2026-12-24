/**
 * Status icons are decorative — the variant is already conveyed by role and
 * message text. Every component rendering getStatusIcon() output must mark the
 * icon (and its wrapper) aria-hidden="true".
 *
 * Regression test for arc-alert, which shipped announcing its glyph while all
 * three siblings guarded theirs.
 */
import { expect } from '@esm-bundle/chai';
import '../src/feedback/alert.register.js';
import '../src/feedback/banner.register.js';
import '../src/feedback/toast.register.js';
import { mount, cleanup } from './helpers.js';

function expectIconsHidden(el, tag) {
  const icons = [...el.shadowRoot.querySelectorAll('.arc-status-icon')];
  expect(icons.length, `${tag} should render a status icon`).to.be.greaterThan(0);
  for (const iconEl of icons) {
    const hidden = iconEl.closest('[aria-hidden="true"]');
    expect(hidden, `${tag} icon <${iconEl.localName}> must be inside aria-hidden="true"`).to.not
      .be.null;
  }
}

describe('status glyphs are aria-hidden', () => {
  afterEach(cleanup);

  for (const tag of ['arc-alert', 'arc-banner']) {
    it(`${tag} hides its glyph from assistive tech`, async () => {
      const el = mount(`<${tag} variant="success">All good</${tag}>`);
      await el.updateComplete;
      expectIconsHidden(el, tag);
    });
  }

  it('arc-toast hides its glyph from assistive tech', async () => {
    const el = mount('<arc-toast></arc-toast>');
    await el.updateComplete;
    el.show({ message: 'All good', variant: 'success', persistent: true });
    await el.updateComplete;
    expectIconsHidden(el, 'arc-toast');
  });
});
