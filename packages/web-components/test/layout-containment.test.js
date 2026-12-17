/**
 * Layout containment, centering, and overflow regressions across desktop and
 * narrow viewports.
 *
 * Triggered by a real bug report from getpulsar.dev (`arc-top-bar` overlapping
 * `slot="center"` onto `slot="actions"` at 1280px because `flex: 1 1 0` capped
 * the center at 33.3%) and the library-wide CSS layout audit that followed.
 */
import { expect } from '@esm-bundle/chai';
import { mount, cleanup, settle, until } from './helpers.js';

import '../src/navigation/top-bar.register.js';
import '../src/navigation/footer.register.js';
import '../src/navigation/navigation-menu.register.js';
import '../src/navigation/nav-item.register.js';
import '../src/navigation/breadcrumb-menu.register.js';
import '../src/navigation/menubar.register.js';
import '../src/navigation/drawer.register.js';
import '../src/layout/responsive-switcher.register.js';
import '../src/layout/status-bar.register.js';
import '../src/layout/toolbar.register.js';
import '../src/layout/float-bar.register.js';
import '../src/layout/auth-shell.register.js';
import '../src/input/transfer-list.register.js';
import '../src/input/color-picker.register.js';
import '../src/input/button.register.js';
import '../src/typography/keyboard-map.register.js';
import '../src/typography/code-block.register.js';
import '../src/typography/terminal.register.js';
import '../src/feedback/banner.register.js';
import '../src/feedback/sheet.register.js';
import '../src/data/comparison.register.js';
import '../src/data/comparison-column.register.js';
import '../src/data/description-list.register.js';
import '../src/data/description-item.register.js';
import '../src/data/stepper.register.js';
import '../src/data/step.register.js';

const frames = [];
afterEach(() => {
  cleanup();
  while (frames.length) frames.pop().remove();
});

async function inFrame(body, modules, width = 360, height = 640) {
  const frame = document.createElement('iframe');
  frame.style.cssText = `width:${width}px;height:${height}px;border:0`;
  const scripts = modules.map((m) => `<script type="module" src="${m}"></script>`).join('');
  frame.srcdoc = `<!doctype html><html><head><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/shared/base.css"><style>body{margin:0}</style>${scripts}</head><body>${body}</body></html>`;
  frames.push(frame);
  document.body.append(frame);
  await new Promise((r) => frame.addEventListener('load', r, { once: true }));
  return frame.contentWindow;
}

const SRC = '/packages/web-components/src';

describe('layout containment and overflow regressions', () => {
  describe('arc-top-bar centered nav', () => {
    it('lets wide center content exceed 33% without overlapping actions at 1280px', async () => {
      const win = await inFrame(
        `<arc-top-bar contained="xl" mobile-menu="none">
          <span slot="logo" style="display:inline-block;width:140px;height:28px">Logo</span>
          <div slot="center" id="c" style="display:flex;width:650px;flex-shrink:0">Nav links + search</div>
          <div slot="actions" id="a" style="display:flex;width:180px;height:36px">Actions</div>
        </arc-top-bar>`,
        [`${SRC}/navigation/top-bar.register.js`],
        1280,
      );
      const bar = win.document.querySelector('arc-top-bar');
      await until(() => bar.shadowRoot?.querySelector('.topbar__center'));
      await bar.updateComplete;
      const row = bar.shadowRoot.querySelector('.topbar__content').getBoundingClientRect();
      const center = win.document.getElementById('c').getBoundingClientRect();
      const actions = win.document.getElementById('a').getBoundingClientRect();
      expect(center.right, 'center clears actions').to.be.at.most(actions.left);
      expect((center.left + center.right) / 2, 'center stays at bar midpoint').to.be.closeTo(
        (row.left + row.right) / 2,
        1,
      );
    });

    it('keeps arc-navigation-menu above navFit when centered at 1280px', async () => {
      const win = await inFrame(
        `<arc-top-bar contained="xl" mobile-menu="nav">
          <span slot="logo" style="display:inline-block;width:120px;height:28px">Logo</span>
          <arc-navigation-menu slot="center">
            <arc-nav-item href="/a">Docs</arc-nav-item>
            <arc-nav-item href="/b">Components</arc-nav-item>
            <arc-nav-item href="/c">Pricing</arc-nav-item>
          </arc-navigation-menu>
          <div slot="actions" style="width:120px;height:36px">Actions</div>
        </arc-top-bar>`,
        [
          `${SRC}/navigation/top-bar.register.js`,
          `${SRC}/navigation/navigation-menu.register.js`,
          `${SRC}/navigation/nav-item.register.js`,
        ],
        1280,
      );
      const bar = win.document.querySelector('arc-top-bar');
      const nav = win.document.querySelector('arc-navigation-menu');
      await until(
        () =>
          bar.shadowRoot?.querySelector('.topbar__center--nav') &&
          nav.shadowRoot?.querySelector('.nav'),
      );
      await bar.updateComplete;
      await nav.updateComplete;
      const navRect = nav.getBoundingClientRect();
      expect(navRect.width, 'nav claims desktop width above navFit').to.be.greaterThan(480);
      expect(win.getComputedStyle(nav.shadowRoot.querySelector('.nav')).display).to.not.equal(
        'none',
      );
    });
  });

  describe('arc-footer and arc-top-bar contained attribute', () => {
    it('keeps contained="true" (Astro/JSX boolean shorthand) constrained to md width', async () => {
      const win = await inFrame(
        `<arc-top-bar contained="true" mobile-menu="none">
          <span slot="logo">Logo</span>
        </arc-top-bar>
        <arc-footer contained="true">
          <div>Column</div>
        </arc-footer>`,
        [`${SRC}/navigation/top-bar.register.js`, `${SRC}/navigation/footer.register.js`],
        1600,
      );
      const bar = win.document.querySelector('arc-top-bar');
      const footer = win.document.querySelector('arc-footer');
      await until(
        () =>
          bar.shadowRoot?.querySelector('arc-container')?.shadowRoot?.querySelector('.container') &&
          footer.shadowRoot
            ?.querySelector('arc-container')
            ?.shadowRoot?.querySelector('.container'),
      );
      const barBox = bar.shadowRoot
        .querySelector('arc-container')
        .shadowRoot.querySelector('.container')
        .getBoundingClientRect();
      const footerBox = footer.shadowRoot
        .querySelector('arc-container')
        .shadowRoot.querySelector('.container')
        .getBoundingClientRect();
      expect(barBox.width, 'top-bar contained="true" stays at md max-width').to.be.at.most(1122);
      expect(footerBox.width, 'footer contained="true" stays at md max-width').to.be.at.most(1122);
    });

    it('honors custom CSS lengths and ignores invalid strings on contained', async () => {
      const win = await inFrame(
        `<arc-footer id="custom" contained="720px"><div>Custom</div></arc-footer>
        <arc-footer id="bogus" contained="not-a-width"><div>Bogus</div></arc-footer>`,
        [`${SRC}/navigation/footer.register.js`],
        1600,
      );
      const custom = win.document.getElementById('custom');
      const bogus = win.document.getElementById('bogus');
      await until(
        () =>
          custom.shadowRoot
            ?.querySelector('arc-container')
            ?.shadowRoot?.querySelector('.container') &&
          bogus.shadowRoot?.querySelector('arc-container')?.shadowRoot?.querySelector('.container'),
      );
      const customW = custom.shadowRoot
        .querySelector('arc-container')
        .shadowRoot.querySelector('.container')
        .getBoundingClientRect().width;
      const bogusW = bogus.shadowRoot
        .querySelector('arc-container')
        .shadowRoot.querySelector('.container')
        .getBoundingClientRect().width;
      expect(customW, 'custom 720px length applies').to.be.closeTo(720, 2);
      expect(bogusW, 'invalid string falls back to md rather than IACVT none').to.be.at.most(1122);
    });

    it('treats contained="false" as uncontained while preserving inline padding', async () => {
      const win = await inFrame(
        `<arc-top-bar contained="false" mobile-menu="none">
          <span slot="logo">Logo</span>
        </arc-top-bar>
        <arc-footer contained="false">
          <div>Column</div>
        </arc-footer>`,
        [`${SRC}/navigation/top-bar.register.js`, `${SRC}/navigation/footer.register.js`],
        1600,
      );
      const bar = win.document.querySelector('arc-top-bar');
      const footer = win.document.querySelector('arc-footer');
      await until(
        () =>
          bar.shadowRoot?.querySelector('.topbar__content') &&
          footer.shadowRoot?.querySelector('.footer'),
      );
      expect(bar.shadowRoot.querySelector('arc-container')).to.equal(null);
      expect(footer.shadowRoot.querySelector('arc-container')).to.equal(null);
      expect(
        parseFloat(
          win.getComputedStyle(bar.shadowRoot.querySelector('.topbar__content')).paddingLeft,
        ),
        'top-bar keeps inline padding when contained="false"',
      ).to.be.greaterThan(0);
      expect(
        parseFloat(win.getComputedStyle(footer.shadowRoot.querySelector('.footer')).paddingLeft),
        'footer keeps inline padding when contained="false"',
      ).to.be.greaterThan(0);
    });

    it('treats arc-code-block prompt="true" as "$" and prompt="false" as no prompt', async () => {
      const wrap = mount(`
        <div>
          <arc-code-block id="t" prompt="true" code="pnpm test"></arc-code-block>
          <arc-code-block id="f" prompt="false" code="pnpm test"></arc-code-block>
        </div>
      `);
      const t = wrap.querySelector('#t');
      const f = wrap.querySelector('#f');
      await settle(t);
      await settle(f);
      expect(t.shadowRoot.querySelector('[part="prompt"]')?.dataset.prompt).to.equal('$');
      expect(f.shadowRoot.querySelector('[part="prompt"]')).to.equal(null);
    });
  });

  describe('container-query hosts inside flex rows', () => {
    it('does not collapse responsive-switcher, transfer-list, or keyboard-map to 0px', async () => {
      const wrap = mount(`
        <div style="width:720px;display:flex;flex-direction:column;gap:12px">
          <div style="display:flex"><arc-responsive-switcher id="rs"><div>A</div><div>B</div></arc-responsive-switcher></div>
          <div style="display:flex"><arc-transfer-list id="tl" items='[{"value":"1","label":"One"}]'></arc-transfer-list></div>
          <div style="display:flex"><arc-keyboard-map id="km" highlight="Meta+K"></arc-keyboard-map></div>
        </div>
      `);
      for (const id of ['rs', 'tl', 'km']) {
        const el = wrap.querySelector(`#${id}`);
        await settle(el);
        expect(el.getBoundingClientRect().width, id).to.be.greaterThan(600);
      }
    });
  });

  describe('window titlebar truncation', () => {
    it('keeps arc-code-block window filename clear of orbs and copy button at 360px', async () => {
      const wrap = mount(`
        <div style="width:360px">
          <arc-code-block variant="window" filename="packages/web-components/src/navigation/top-bar.js" code="const x = 1;"></arc-code-block>
        </div>
      `);
      const el = wrap.querySelector('arc-code-block');
      await settle(el);
      const orbs = el.shadowRoot.querySelector('.code-block__orbs').getBoundingClientRect();
      const title = el.shadowRoot
        .querySelector('.code-block__titlebar-filename')
        .getBoundingClientRect();
      const copy = el.shadowRoot.querySelector('.code-block__copy').getBoundingClientRect();
      const bar = el.shadowRoot.querySelector('.code-block__titlebar').getBoundingClientRect();
      expect(title.left, 'clear of orbs').to.be.at.least(orbs.right);
      expect(title.right, 'clear of copy').to.be.at.most(copy.left);
      expect(title.height, 'single-line inside titlebar').to.be.at.most(bar.height);
    });

    it('keeps arc-terminal title clear of orbs on a single line at 360px', async () => {
      const wrap = mount(`
        <div style="width:360px">
          <arc-terminal title="proto@pulsar:~/projects/arclight/arc-ui" lines='[{"type":"command","text":"pnpm test"}]'></arc-terminal>
        </div>
      `);
      const el = wrap.querySelector('arc-terminal');
      await settle(el);
      const orbs = el.shadowRoot.querySelector('.terminal__orbs').getBoundingClientRect();
      const title = el.shadowRoot.querySelector('.terminal__title').getBoundingClientRect();
      const bar = el.shadowRoot.querySelector('.terminal__titlebar').getBoundingClientRect();
      expect(title.left, 'clear of orbs').to.be.at.least(orbs.right);
      expect(title.height, 'single-line inside titlebar').to.be.at.most(bar.height);
    });
  });

  describe('bars, dismiss buttons, and overlays at narrow widths', () => {
    it('keeps arc-status-bar and default arc-toolbar suffix inside their host bounds', async () => {
      const wrap = mount(`
        <div style="width:360px">
          <arc-status-bar>
            <span slot="prefix" style="white-space:nowrap">main*</span>
            <span style="white-space:nowrap">packages/web-components/src/navigation/top-bar.js</span>
            <span slot="suffix" id="sb-end" style="white-space:nowrap">UTF-8</span>
          </arc-status-bar>
          <arc-toolbar>
            <span slot="prefix" style="white-space:nowrap">Edit</span>
            <span style="white-space:nowrap">Bold Italic Underline Strike Code Quote Link</span>
            <span slot="suffix" id="tb-end" style="white-space:nowrap">Save</span>
          </arc-toolbar>
        </div>
      `);
      const sb = wrap.querySelector('arc-status-bar');
      const tb = wrap.querySelector('arc-toolbar');
      await settle(sb);
      await settle(tb);
      expect(wrap.querySelector('#sb-end').getBoundingClientRect().right).to.be.at.most(
        sb.getBoundingClientRect().right + 1,
      );
      expect(wrap.querySelector('#tb-end').getBoundingClientRect().right).to.be.at.most(
        tb.getBoundingClientRect().right + 1,
      );
    });

    it('keeps arc-banner dismiss button inside the banner when message has a long unbroken token', async () => {
      const wrap = mount(`
        <div style="width:360px">
          <arc-banner dismissible>Failed at https://deployments.arclight.build/builds/2026-12-16-abcdef1234567890</arc-banner>
        </div>
      `);
      const el = wrap.querySelector('arc-banner');
      await settle(el);
      const banner = el.shadowRoot.querySelector('.banner').getBoundingClientRect();
      const dismiss = el.shadowRoot.querySelector('[part="dismiss"]').getBoundingClientRect();
      expect(dismiss.right).to.be.at.most(banner.right + 1);
    });

    it('keeps arc-sheet close button inside the panel on a long unbroken heading', async () => {
      const win = await inFrame(
        `<arc-sheet open side="right" heading="VeryLongUnbrokenConfigurationHeadingIdentifierName">
          <div style="height:800px">Tall body</div>
        </arc-sheet>`,
        [`${SRC}/feedback/sheet.register.js`],
        360,
        400,
      );
      const sh = win.document.querySelector('arc-sheet');
      await until(() => sh.shadowRoot?.querySelector('.sheet__panel'));
      await sh.updateComplete;
      sh.shadowRoot.getAnimations().forEach((a) => a.finish());
      const panel = sh.shadowRoot.querySelector('.sheet__panel').getBoundingClientRect();
      const close = sh.shadowRoot.querySelector('[part="close"]').getBoundingClientRect();
      expect(close.right).to.be.at.most(panel.right + 1);
    });

    it('keeps arc-float-bar inside a 360px viewport', async () => {
      const win = await inFrame(
        `<arc-float-bar open>
          <span style="white-space:nowrap">3 items selected</span>
          <arc-button size="sm" variant="secondary">Archive</arc-button>
          <arc-button size="sm" variant="secondary">Move</arc-button>
          <arc-button size="sm" variant="primary">Delete</arc-button>
        </arc-float-bar>`,
        [`${SRC}/layout/float-bar.register.js`, `${SRC}/input/button.register.js`],
        360,
      );
      const fb = win.document.querySelector('arc-float-bar');
      await until(() => fb.shadowRoot?.querySelector('.float-bar'));
      await fb.updateComplete;
      const rect = fb.shadowRoot.querySelector('.float-bar').getBoundingClientRect();
      expect(rect.left).to.be.at.least(0);
      expect(rect.right).to.be.at.most(win.innerWidth);
    });
  });

  describe('grids, inputs, and narrow navigation controls', () => {
    it('prevents grid blowout in arc-description-list and arc-auth-shell split', async () => {
      const wrap = mount(`
        <div style="width:500px">
          <arc-description-list columns="2">
            <arc-description-item term="Webhook">https://hooks.arclight.build/v2/ingest/9f8e7d6c5b4a3210fedcba9876543210</arc-description-item>
            <arc-description-item term="Region">us-west-2</arc-description-item>
          </arc-description-list>
        </div>
      `);
      const dl = wrap.querySelector('arc-description-list');
      await settle(dl);
      expect(dl.shadowRoot.querySelector('.list-frame').scrollWidth).to.be.at.most(502);

      const win = await inFrame(
        `<arc-auth-shell variant="split">
          <div>Form</div>
          <div slot="aside">https://sso.enterprise.example.com/oauth2/authorize?client_id=1234567890abcdef1234567890abcdef</div>
        </arc-auth-shell>`,
        [`${SRC}/layout/auth-shell.register.js`],
        900,
      );
      const auth = win.document.querySelector('arc-auth-shell');
      await until(() => auth.shadowRoot?.querySelector('.form-side'));
      const formW = auth.shadowRoot.querySelector('.form-side').getBoundingClientRect().width;
      const asideW = auth.shadowRoot.querySelector('.aside-side').getBoundingClientRect().width;
      expect(formW).to.be.closeTo(asideW, 2);
    });

    it('lets arc-comparison scroll horizontally instead of silently clipping columns', async () => {
      const wrap = mount(`
        <div style="width:360px">
          <arc-comparison features='["SSO"]'>
            <arc-comparison-column heading="Free" values='["false"]'></arc-comparison-column>
            <arc-comparison-column heading="Pro" values='["true"]'></arc-comparison-column>
            <arc-comparison-column heading="Team" values='["true"]'></arc-comparison-column>
            <arc-comparison-column heading="Enterprise" values='["true"]'></arc-comparison-column>
          </arc-comparison>
        </div>
      `);
      const el = wrap.querySelector('arc-comparison');
      await settle(el);
      expect(getComputedStyle(el.shadowRoot.querySelector('.comparison')).overflowX).to.equal(
        'auto',
      );
    });

    it('keeps arc-color-picker hex input inside a 220px container', async () => {
      const wrap = mount(
        `<div style="width:220px"><arc-color-picker value="#4d7ef7"></arc-color-picker></div>`,
      );
      const el = wrap.querySelector('arc-color-picker');
      await settle(el);
      expect(
        el.shadowRoot.querySelector('.picker__hex-input').getBoundingClientRect().right,
      ).to.be.at.most(el.getBoundingClientRect().right + 1);
    });

    it('keeps arc-breadcrumb-menu, arc-menubar, and arc-stepper within narrow viewports', async () => {
      const wrap = mount(`
        <div style="width:320px">
          <arc-breadcrumb-menu items='[{"label":"Org"},{"label":"Prod"},{"label":"Services"},{"label":"Auth Gateway"},{"label":"Settings"}]'></arc-breadcrumb-menu>
          <arc-menubar items='[{"label":"File","items":[]},{"label":"Edit","items":[]},{"label":"View","items":[]},{"label":"Insert","items":[]},{"label":"Format","items":[]},{"label":"Tools","items":[]}]'></arc-menubar>
          <arc-stepper>
            <arc-step label="Configuration"></arc-step>
            <arc-step label="Authentication"></arc-step>
            <arc-step label="Verification"></arc-step>
            <arc-step label="Deployment"></arc-step>
          </arc-stepper>
        </div>
      `);
      const bm = wrap.querySelector('arc-breadcrumb-menu');
      const mb = wrap.querySelector('arc-menubar');
      const st = wrap.querySelector('arc-stepper');
      await settle(bm);
      await settle(mb);
      await settle(st);
      expect(bm.shadowRoot.querySelector('.breadcrumb-menu').scrollWidth).to.be.at.most(322);
      expect(mb.getBoundingClientRect().width).to.be.at.most(322);
      expect(st.shadowRoot.querySelector('.stepper').scrollWidth).to.be.at.most(322);
    });
  });
});
