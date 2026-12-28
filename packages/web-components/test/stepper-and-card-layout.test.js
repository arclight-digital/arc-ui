/**
 * Regression suite for v5.2.1 layout and squircle fixes:
 *   1. arc-card padding="lg" scales down on narrow viewports (<= 768px) while
 *      padding="none" and padding="sm" stay intact.
 *   2. Circular indicators (arc-stepper, arc-stepper-nav, arc-knob,
 *      arc-timeline, arc-skeleton[variant="circle"], circular arc-avatar) keep
 *      corner-shape: round under data-corners="squircle".
 *   3. arc-stepper connector halves meet edge-to-edge with no --space-xs
 *      overlap.
 *   4. arc-stepper labels use overflow-wrap: break-word rather than anywhere.
 */
import { expect } from '@esm-bundle/chai';
import { mount, cleanup, settle } from './helpers.js';
import { ArcCard } from '../src/content/card.js';
import '../src/content/card.register.js';
import '../src/data/stepper.register.js';
import '../src/data/step.register.js';
import '../src/navigation/stepper-nav.register.js';
import '../src/input/knob.register.js';
import '../src/data/timeline.register.js';
import '../src/data/timeline-item.register.js';
import '../src/content/skeleton.register.js';
import '../src/content/avatar.register.js';

afterEach(cleanup);

describe('arc-card: responsive padding specificity', () => {
  it('scales padding="lg" down under 768px while preserving none and sm', async () => {
    const iframe = mount('<iframe style="width: 390px; height: 240px; border: 0;"></iframe>');
    const doc = iframe.contentDocument;
    const win = iframe.contentWindow;
    doc.documentElement.style.setProperty('--space-xl', '40px');
    doc.documentElement.style.setProperty('--space-lg', '24px');
    doc.documentElement.style.setProperty('--space-md', '16px');
    doc.documentElement.style.setProperty('--space-sm', '8px');

    const sheets = ArcCard.styles.map((s) => {
      const sheet = new win.CSSStyleSheet();
      sheet.replaceSync(s.cssText);
      return sheet;
    });

    const probe = (padding) => {
      const host = doc.createElement('div');
      if (padding !== undefined) host.setAttribute('padding', padding);
      const sr = host.attachShadow({ mode: 'open' });
      sr.adoptedStyleSheets = sheets;
      const inner = doc.createElement('div');
      inner.className = 'card__inner';
      sr.appendChild(inner);
      doc.body.appendChild(host);
      return win.getComputedStyle(inner);
    };

    const lg = probe('lg');
    expect(lg.paddingTop).to.equal('24px');
    expect(lg.paddingLeft).to.equal('16px');

    const md = probe('md');
    expect(md.paddingTop).to.equal('24px');
    expect(md.paddingLeft).to.equal('16px');

    const sm = probe('sm');
    expect(sm.paddingTop).to.equal('8px');
    expect(sm.paddingLeft).to.equal('8px');

    const none = probe('none');
    expect(none.paddingTop).to.equal('0px');
    expect(none.paddingLeft).to.equal('0px');
  });
});

describe('arc-stepper: connector geometry, label wrapping, and circular steps', () => {
  it('meets adjacent connector halves edge-to-edge without overlapping by --space-xs', async () => {
    const wrap = mount(`
      <div style="width: 600px; --space-xs: 8px; --space-sm: 12px;">
        <arc-stepper active="1">
          <arc-step label="Preflight"></arc-step>
          <arc-step label="Creating"></arc-step>
          <arc-step label="Ready"></arc-step>
        </arc-stepper>
      </div>
    `);
    const el = wrap.querySelector('arc-stepper');
    await settle(el);

    const steps = [...el.shadowRoot.querySelectorAll('.step')];
    const firstRight = steps[0].querySelector('.step__line--right').getBoundingClientRect();
    const secondLeft = steps[1].querySelector('.step__line--left').getBoundingClientRect();

    expect(firstRight.right, 'connector halves must not overlap').to.be.at.most(secondLeft.left + 0.5);
    expect(Math.abs(secondLeft.left - firstRight.right), 'connector halves must meet cleanly').to.be.at.most(1);
  });

  it('uses overflow-wrap: break-word on step labels', async () => {
    const el = mount(`
      <arc-stepper active="0">
        <arc-step label="Preflight"></arc-step>
        <arc-step label="Creating"></arc-step>
      </arc-stepper>
    `);
    await settle(el);

    const label = el.shadowRoot.querySelector('.step__label');
    expect(getComputedStyle(label).overflowWrap).to.equal('break-word');
  });

  it('keeps circular indicators round under data-corners="squircle"', async () => {
    const wrap = mount(`
      <div data-corners="squircle" style="--corner-shape: superellipse(1.55);">
        <arc-stepper active="1">
          <arc-step label="One"></arc-step>
          <arc-step label="Two"></arc-step>
        </arc-stepper>
        <arc-stepper-nav active="0"></arc-stepper-nav>
        <arc-knob value="50"></arc-knob>
        <arc-timeline>
          <arc-timeline-item heading="Deployed"></arc-timeline-item>
        </arc-timeline>
        <arc-skeleton variant="circle" width="32px" height="32px"></arc-skeleton>
        <arc-avatar name="Ada Lovelace" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="></arc-avatar>
      </div>
    `);

    const stepperNav = wrap.querySelector('arc-stepper-nav');
    stepperNav.steps = ['One', 'Two'];

    const els = [
      wrap.querySelector('arc-stepper'),
      stepperNav,
      wrap.querySelector('arc-knob'),
      wrap.querySelector('arc-timeline'),
      wrap.querySelector('arc-skeleton'),
      wrap.querySelector('arc-avatar'),
    ];
    await Promise.all(els.map((el) => settle(el)));

    const targets = [
      ['arc-stepper .step__circle', els[0].shadowRoot.querySelector('.step__circle')],
      ['arc-stepper-nav .stepper-nav__indicator', els[1].shadowRoot.querySelector('.stepper-nav__indicator')],
      ['arc-knob .knob__dial', els[2].shadowRoot.querySelector('.knob__dial')],
      ['arc-timeline .timeline__dot', els[3].shadowRoot.querySelector('.timeline__dot')],
      ['arc-skeleton[variant="circle"] .skeleton', els[4].shadowRoot.querySelector('.skeleton')],
      ['arc-avatar .avatar__img', els[5].shadowRoot.querySelector('.avatar__img')],
    ];

    const supportsCornerShape = CSS.supports('corner-shape', 'superellipse(1.55)');
    for (const [name, node] of targets) {
      expect(node, `${name} should exist`).to.exist;
      if (supportsCornerShape) {
        const shape = getComputedStyle(node).getPropertyValue('corner-shape').trim();
        expect(['round', 'superellipse(1)'], `${name} got "${shape}"`).to.include(shape);
      }
    }
  });
});
