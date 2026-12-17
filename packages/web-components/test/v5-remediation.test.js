import { expect } from '@esm-bundle/chai';
import { mount, cleanup, useBaseCss } from './helpers.js';
import { iconRegistry } from '../src/content/icon-registry.js';
import { DismissController } from '../src/shared/dismiss-controller.js';

import '../src/input/button.register.js';
import '../src/input/input.register.js';
import '../src/input/form.register.js';
import '../src/input/fieldset.register.js';
import '../src/input/select.register.js';
import '../src/shared/option.register.js';
import '../src/input/pin-input.register.js';
import '../src/input/segmented-control.register.js';
import '../src/input/file-upload.register.js';
import '../src/input/transfer-list.register.js';
import '../src/input/signature-pad.register.js';
import '../src/input/color-picker.register.js';
import '../src/input/range-slider.register.js';
import '../src/feedback/dialog.register.js';
import '../src/feedback/popover.register.js';
import '../src/feedback/sheet.register.js';
import '../src/feedback/toast.register.js';
import '../src/feedback/confirm.register.js';
import '../src/content/divider.register.js';
import '../src/content/avatar.register.js';
import '../src/content/avatar-group.register.js';
import '../src/data/badge.register.js';
import '../src/data/tag.register.js';
import '../src/data/uptime.register.js';
import '../src/data/json-tree.register.js';
import '../src/data/sparkline.register.js';
import '../src/layout/dashboard-grid.register.js';
import '../src/typography/markdown.register.js';
import '../src/typography/text.register.js';

describe('v5.0.3 audit regressions', () => {
  afterEach(() => {
    document.querySelectorAll('arc-confirm').forEach((el) => el.remove());
    cleanup();
  });

  describe('Wave 1: props, confirm, icon-registry', () => {
    it('strips stale falsey positive flag attributes after attribute mutation', async () => {
      const el = mount('<arc-popover></arc-popover>');
      await el.updateComplete;
      el.setAttribute('open', 'false');
      await el.updateComplete;
      expect(el.open).to.equal(false);
      expect(el.hasAttribute('open')).to.equal(false);
    });

    it('honors falsey values on negative no-* attributes', async () => {
      const el = mount('<arc-dialog no-dismissible="false"></arc-dialog>');
      await el.updateComplete;
      expect(el.dismissible).to.equal(true);
      expect(el.hasAttribute('no-dismissible')).to.equal(false);
    });

    it('iconRegistry.getSync supports string packs and register evicts stale cache', () => {
      const libName = `test-sync-pack-${Math.random().toString(36).slice(2)}`;
      const prev = iconRegistry.activeLibraryName();
      iconRegistry.register(libName, {
        icons: { bolt: '<svg viewBox="0 0 1 1"><path d="M0 0"/></svg>' },
      });
      iconRegistry.use(libName);
      expect(iconRegistry.getSync('bolt')).to.include('<path d="M0 0"/>');

      // Re-registering with updated glyph evicts cached resolution
      iconRegistry.register(libName, {
        icons: { bolt: '<svg viewBox="0 0 1 1"><circle r="1"/></svg>' },
      });
      expect(iconRegistry.getSync('bolt')).to.include('<circle r="1"/>');
      if (prev) iconRegistry.use(prev);
    });
  });

  describe('Wave 2: standalone defaults, token cascade, hidden, double-dimming, status glows', () => {
    it('prepends <style data-arc-defaults> with full dark palette and loses to consumer @layer', async () => {
      const defaultsNode = document.querySelector('style[data-arc-defaults]');
      expect(defaultsNode, 'data-arc-defaults style node exists').to.exist;
      expect(defaultsNode.textContent).to.include('--bg-deep:');
      expect(defaultsNode.textContent).to.include('--shadow-md:');
      expect(defaultsNode.textContent).to.include('--field-weight:');

      const consumer = document.createElement('style');
      consumer.textContent = '@layer consumer-theme { :root { --space-md: 42px; } }';
      document.head.appendChild(consumer);
      try {
        const probe = mount('<arc-button>Ok</arc-button>');
        await probe.updateComplete;
        expect(getComputedStyle(probe).getPropertyValue('--space-md').trim()).to.equal('42px');
      } finally {
        consumer.remove();
      }
    });

    it('re-evaluates container-scoped --font-body-family inside Shadow DOM', async () => {
      const box = mount('<div style="--font-body-family: ScopedTestFont"><arc-text>Hi</arc-text></div>');
      const text = box.querySelector('arc-text');
      await text.updateComplete;
      expect(getComputedStyle(text).getPropertyValue('--font-body')).to.include('ScopedTestFont');
    });

    it('hides arc-divider[orientation="vertical"][hidden] via :host([hidden]) !important', async () => {
      const el = mount('<arc-divider orientation="vertical" hidden></arc-divider>');
      await el.updateComplete;
      expect(getComputedStyle(el).display).to.equal('none');
    });

    it('computes custom color --glow-status on badge and tag, and per-toast lobe on toast', async () => {
      const badge = mount('<arc-badge color="255, 0, 128">Hot</arc-badge>');
      await badge.updateComplete;
      const badgeInner = badge.shadowRoot.querySelector('.badge');
      expect(getComputedStyle(badgeInner).getPropertyValue('--glow-status')).to.include('255, 0, 128');

      const tag = mount('<arc-tag color="10, 200, 30">Live</arc-tag>');
      await tag.updateComplete;
      const tagInner = tag.shadowRoot.querySelector('.tag');
      expect(getComputedStyle(tagInner).getPropertyValue('--glow-status')).to.include('10, 200, 30');

      const uptime = mount('<arc-uptime></arc-uptime>');
      uptime.data = [{ label: '2026-01-01', status: 'down' }];
      await uptime.updateComplete;
      const tick = uptime.shadowRoot.querySelector('.uptime__tick');
      expect(getComputedStyle(tick).getPropertyValue('--glow-status')).to.not.equal('');
    });

    it('handles avatar-group max="" and removeAttribute("max") without hiding all avatars', async () => {
      const el = mount(
        '<arc-avatar-group max="1"><arc-avatar name="A"></arc-avatar><arc-avatar name="B"></arc-avatar></arc-avatar-group>',
      );
      await el.updateComplete;
      const avatars = [...el.querySelectorAll('arc-avatar')];
      expect(avatars[1].style.display).to.equal('none');

      el.setAttribute('max', '');
      await el.updateComplete;
      expect(avatars[0].style.display).to.equal('');
      expect(avatars[1].style.display).to.equal('');

      el.setAttribute('max', '1');
      await el.updateComplete;
      el.removeAttribute('max');
      await el.updateComplete;
      expect(avatars[1].style.display).to.equal('');
    });

    it('does not double-dim disabled pin-input boxes or segmented-control options', async () => {
      const pin = mount('<arc-pin-input disabled></arc-pin-input>');
      await pin.updateComplete;
      const box = pin.shadowRoot.querySelector('.pin__box');
      expect(getComputedStyle(box).opacity).to.equal('1');

      const seg = mount(
        '<arc-segmented-control disabled><arc-option value="a">A</arc-option><arc-option value="b">B</arc-option></arc-segmented-control>',
      );
      await seg.updateComplete;
      await seg.updateComplete;
      const opt = seg.shadowRoot.querySelector('.segmented__option');
      expect(getComputedStyle(opt).opacity).to.equal('1');
    });
  });

  describe('Wave 2 with base.css: nested theme/density resets', () => {
    useBaseCss();

    it('resets [data-theme="dark"] inside [data-theme="light"] and [data-density="default"] inside compact', () => {
      const tree = mount(
        '<div data-theme="light" data-density="compact"><div class="inner" data-theme="dark" data-density="default"></div></div>',
      );
      const inner = tree.querySelector('.inner');
      expect(getComputedStyle(inner).getPropertyValue('--bg-deep').trim()).to.equal(
        getComputedStyle(document.documentElement).getPropertyValue('--bg-deep').trim(),
      );
      expect(getComputedStyle(inner).getPropertyValue('--space-md').trim()).to.equal('16px');
    });
  });

  describe('Wave 3: forms, Escape LIFO stack, modal nesting, trigger ARIA, and edge cases', () => {
    it('coordinates nested <arc-form disabled><arc-fieldset> via shared cascadedDisabled', async () => {
      const form = mount(
        '<arc-form disabled><arc-fieldset><arc-input name="a"></arc-input></arc-fieldset></arc-form>',
      );
      const fs = form.querySelector('arc-fieldset');
      const input = form.querySelector('arc-input');
      await Promise.all([form.updateComplete, fs.updateComplete, input.updateComplete]);
      expect(input.hasAttribute('disabled')).to.equal(true);

      fs.disabled = true;
      await fs.updateComplete;
      form.disabled = false;
      await form.updateComplete;
      // Still inside disabled fieldset
      expect(input.hasAttribute('disabled')).to.equal(true);

      fs.disabled = false;
      await fs.updateComplete;
      // Released once both re-enable
      expect(input.hasAttribute('disabled')).to.equal(false);
    });

    it('reflects el.disabled = true even when set while inside native <fieldset disabled>', async () => {
      const fs = mount('<fieldset disabled><arc-input name="x"></arc-input></fieldset>');
      const input = fs.querySelector('arc-input');
      await input.updateComplete;
      expect(input.disabled).to.equal(true);
      expect(input.hasAttribute('disabled')).to.equal(false);

      input.disabled = true;
      await input.updateComplete;
      expect(input.hasAttribute('disabled')).to.equal(true);

      fs.disabled = false;
      await input.updateComplete;
      expect(input.disabled).to.equal(true);
    });

    it('arc-form blocks unsafe javascript: action URLs from native submission', async () => {
      const form = mount('<arc-form action="javascript:alert(1)"></arc-form>');
      await form.updateComplete;
      let submitted = false;
      form.addEventListener('arc-submit', () => {
        submitted = true;
      });
      const ev = new Event('submit', { cancelable: true });
      form._handleSubmit(ev);
      expect(ev.defaultPrevented).to.equal(true);
      expect(submitted).to.equal(true);
    });

    it('transfer-list and file-upload restore state via formStateRestoreCallback', async () => {
      const tl = mount('<arc-transfer-list name="items"></arc-transfer-list>');
      tl.options = [
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B' },
      ];
      await tl.updateComplete;
      tl.formStateRestoreCallback('a,b');
      await tl.updateComplete;
      expect(tl.value).to.deep.equal(['a', 'b']);

      const fu = mount('<arc-file-upload name="doc" accept="text/plain"></arc-file-upload>');
      await fu.updateComplete;
      const f = new File(['hello'], 'hi.txt', { type: 'text/plain; charset=utf-8' });
      expect(fu._matchesAccept(f)).to.equal(true);
      fu.formStateRestoreCallback(f);
      await fu.updateComplete;
      expect(fu.files).to.have.lengthOf(1);
      expect(fu.files[0].name).to.equal('hi.txt');
    });

    it('signature-pad clear() dispatches arc-change when clearing a non-empty signature', async () => {
      const pad = mount('<arc-signature-pad></arc-signature-pad>');
      await pad.updateComplete;
      pad.value = 'data:image/png;base64,iVBORw0KGgo=';
      await pad.updateComplete;
      const changes = [];
      pad.addEventListener('arc-change', (e) => changes.push(e.detail.value));
      pad.clear();
      expect(changes).to.deep.equal(['']);
    });

    it('DismissController Escape stack dismisses stacked overlays in LIFO order', async () => {
      const order = [];
      const hostA = mount('<div></div>');
      const hostB = mount('<div></div>');
      hostA.addController = () => {};
      hostB.addController = () => {};
      let openA = true;
      let openB = true;
      const a = new DismissController(hostA, {
        pointer: false,
        focus: false,
        escape: true,
        when: () => openA,
        onDismiss: () => {
          openA = false;
          order.push('A');
        },
      });
      const b = new DismissController(hostB, {
        pointer: false,
        focus: false,
        escape: true,
        when: () => openB,
        onDismiss: () => {
          openB = false;
          order.push('B');
        },
      });
      a.activate();
      b.activate();
      try {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        expect(order).to.deep.equal(['B']);
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        expect(order).to.deep.equal(['B', 'A']);
      } finally {
        a.deactivate();
        b.deactivate();
      }
    });

    it('arc-dialog stays open on cancel when a nested arc-select is open', async () => {
      const dialog = mount(
        '<arc-dialog open heading="Test"><arc-select open><arc-option value="1">One</arc-option></arc-select></arc-dialog>',
      );
      const select = dialog.querySelector('arc-select');
      await Promise.all([dialog.updateComplete, select.updateComplete]);
      const nativeDialog = dialog.shadowRoot.querySelector('dialog');
      const cancelEv = new Event('cancel', { cancelable: true });
      nativeDialog.dispatchEvent(cancelEv);
      await dialog.updateComplete;
      expect(cancelEv.defaultPrevented).to.equal(true);
      expect(dialog.open).to.equal(true);
    });

    it('arc-popover forwards ARIA onto slotted <arc-button> inner <button>', async () => {
      const pop = mount('<arc-popover><arc-button slot="trigger">Menu</arc-button>Body</arc-popover>');
      const btn = pop.querySelector('arc-button');
      await Promise.all([pop.updateComplete, btn.updateComplete]);
      await new Promise((r) => setTimeout(r, 0));
      const inner = btn.shadowRoot.querySelector('button');
      expect(btn.hasAttribute('aria-expanded')).to.equal(false);
      expect(inner.getAttribute('aria-expanded')).to.equal('false');
      expect(inner.getAttribute('aria-haspopup')).to.equal('dialog');

      pop.open = true;
      await pop.updateComplete;
      expect(inner.getAttribute('aria-expanded')).to.equal('true');
    });

    it('arc-select preserves closed typeahead activeIndex and clears aria-activedescendant when disabled while open', async () => {
      const sel = mount(
        '<arc-select value="a"><arc-option value="a">Alpha</arc-option><arc-option value="b">Bravo</arc-option><arc-option value="c">Charlie</arc-option></arc-select>',
      );
      await sel.updateComplete;
      const trigger = sel.shadowRoot.querySelector('.select__trigger');
      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', bubbles: true, cancelable: true }));
      await sel.updateComplete;
      expect(sel.open).to.equal(true);
      expect(sel._listbox.activeIndex).to.equal(2);

      sel.disabled = true;
      await sel.updateComplete;
      expect(sel.open).to.equal(false);
      expect(trigger.hasAttribute('aria-activedescendant')).to.equal(false);
    });

    it('handles dashboard-grid 2-value gap, sheet clamp() snap-points, color-picker invalid presets, json-tree case-insensitive expanded, and sparkline non-color guard', async () => {
      const grid = mount('<arc-dashboard-grid columns="3" gap="8px 24px"></arc-dashboard-grid>');
      await grid.updateComplete;
      const gridEl = grid.shadowRoot.querySelector('.dashboard-grid');
      expect(gridEl.style.getPropertyValue('--_gap')).to.equal('8px 24px');
      expect(gridEl.style.getPropertyValue('--_min-col')).to.include('2 * 24px');

      const sheet = mount('<arc-sheet snap-points="30%, clamp(200px, 50vh, 500px), true"></arc-sheet>');
      await sheet.updateComplete;
      expect(sheet._snaps).to.deep.equal(['30%', 'clamp(200px, 50vh, 500px)']);

      const cp = mount('<arc-color-picker></arc-color-picker>');
      cp.presets = ['#12345', '#ff00aa', 42];
      await cp.updateComplete;
      await cp.updateComplete;
      const swatches = cp.shadowRoot.querySelectorAll('.picker__swatch');
      expect(swatches[0].hasAttribute('style')).to.equal(false);
      expect(swatches[1].getAttribute('style')).to.include('#ff00aa');
      expect(() => cp._selectPreset(42)).to.not.throw();

      const jt = mount('<arc-json-tree expanded="FALSE"></arc-json-tree>');
      await jt.updateComplete;
      expect(jt._depth()).to.equal(0);
      jt.expanded = 'TRUE';
      expect(jt._depth()).to.equal(Infinity);

      const sp = mount('<arc-sparkline data="1,2,3" color="true"></arc-sparkline>');
      await sp.updateComplete;
      expect(sp.shadowRoot.querySelector('svg').hasAttribute('style')).to.equal(false);
    });
  });
});
