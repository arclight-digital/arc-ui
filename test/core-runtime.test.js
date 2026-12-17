/**
 * Node-runnable unit tests for core runtime modules & controllers hardened in Wave 2B.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  ARC,
  flag,
  oneOf,
  num,
  int,
  list,
  normalizeValue,
} from '../packages/web-components/src/shared/props.js';
import { isEditingTarget } from '../packages/web-components/src/shared/editing-target.js';
import {
  monthNames,
  weekdayNames,
  firstDayOfWeek,
} from '../packages/web-components/src/shared/date-names.js';
import { gridLines } from '../packages/web-components/src/shared/time-scale.js';
import { matchTerm, matchItem } from '../packages/web-components/src/shared/fuzzy-match.js';
import { VirtualController } from '../packages/web-components/src/shared/virtual-controller.js';
import { ListboxController } from '../packages/web-components/src/shared/listbox-controller.js';
import { setTriggerAria } from '../packages/web-components/src/shared/trigger-aria.js';

const meta = (decl) => decl[ARC];

test('props: num()/int() reject null/undefined/boolean/empty strings back to default', () => {
  const m = meta(num({ default: 100 }));
  assert.equal(normalizeValue({}, m, null), 100);
  assert.equal(normalizeValue({}, m, undefined), 100);
  assert.equal(normalizeValue({}, m, false), 100);
  assert.equal(normalizeValue({}, m, true), 100);
  assert.equal(normalizeValue({}, m, ''), 100);
  assert.equal(normalizeValue({}, m, '   '), 100);
  assert.equal(normalizeValue({}, m, 0), 0);
  assert.equal(normalizeValue({}, m, '0'), 0);

  const nullableM = meta(num({ nullable: true }));
  assert.equal(normalizeValue({}, nullableM, null), null);
  assert.equal(normalizeValue({}, nullableM, ''), null);
  assert.equal(normalizeValue({}, nullableM, 42), 42);

  const intM = meta(int({ default: 5 }));
  assert.equal(normalizeValue({}, intM, null), 5);
  assert.equal(normalizeValue({}, intM, '7.9'), 7);
});

test('props: list({ of: Number }) drops empty/boolean/null entries without phantom zeros', () => {
  const decl = list({ of: Number });
  const from = (v) => decl.converter.fromAttribute(v);
  assert.deepEqual(from(''), []);
  assert.deepEqual(from('   '), []);
  assert.deepEqual(from('0, 50,'), [0, 50]);
  assert.deepEqual(from('[0, null, false, true, "", "25"]'), [0, 25]);
  assert.deepEqual(normalizeValue({}, meta(decl), ['', null, false, true, [], 10, '20']), [10, 20]);
});

test('props: numeric oneOf rejects empty string rather than coercing to 0', () => {
  const m = meta(oneOf([0, 1, 6], { default: 1 }));
  assert.equal(normalizeValue({}, m, ''), 1);
  assert.equal(normalizeValue({}, m, '   '), 1);
  assert.equal(normalizeValue({}, m, '0'), 0);
});

test('props: flag() blockedBy returns default', () => {
  const m = meta(flag(false, { blockedBy: 'disabled' }));
  assert.equal(normalizeValue({ disabled: true }, m, true), false);
  assert.equal(normalizeValue({ disabled: false }, m, true), true);
});

test('editing-target: unwraps nested shadowRoot.activeElement for node inputs', () => {
  const innerInput = { tagName: 'INPUT', type: 'text', isContentEditable: false };
  const innerHost = { tagName: 'ARC-INPUT', shadowRoot: { activeElement: innerInput } };
  const outerHost = { tagName: 'MY-FORM', shadowRoot: { activeElement: innerHost } };
  assert.equal(isEditingTarget(outerHost), true);

  const innerBtn = { tagName: 'BUTTON', isContentEditable: false };
  const btnHost = { tagName: 'ARC-BUTTON', shadowRoot: { activeElement: innerBtn } };
  assert.equal(isEditingTarget(btnHost), false);
});

test('date-names: handles underscore and invalid locales safely and returns fresh arrays', () => {
  const us = monthNames('long', 'en_US');
  assert.equal(us.length, 12);
  assert.equal(us[0], 'January');
  assert.equal(firstDayOfWeek('en_US'), 7);

  // Invalid BCP-47 tag must not throw RangeError
  assert.equal(monthNames('short', 'not_a_real_locale_!!!').length, 12);
  assert.equal(weekdayNames('short', 'not_a_real_locale_!!!').length, 7);

  // Returned arrays must not expose shared cache to mutation
  const a = monthNames('long', 'en-US');
  a[0] = 'MUTATED';
  assert.equal(monthNames('long', 'en-US')[0], 'January');
});

test('time-scale: gridLines rejects non-finite bounds and keeps exact decimal upper edge', () => {
  assert.throws(() => gridLines(Infinity, Infinity, 1), RangeError);
  assert.throws(() => gridLines(-Infinity, -Infinity, 1), RangeError);
  assert.throws(() => gridLines(NaN, 10, 1), RangeError);

  const lines = gridLines(0.3, 0.6, 0.1);
  assert.equal(lines.length, 4);
  assert.equal(lines[0], 0.3);
  assert.equal(lines[lines.length - 1], 0.6);
});

test('fuzzy-match: long-offset substring stays positive and above subsequence', () => {
  const longText = `${'x'.repeat(1200)}palette`;
  const sub = matchTerm('palette', longText);
  assert.ok(sub !== null);
  assert.ok(sub.score > 100, `expected > 100, got ${sub.score}`);

  const multi = matchItem('palette test', {
    label: 'test',
    description: longText,
  });
  assert.ok(multi !== null);
  assert.ok(multi.score > 0);
});

test('virtual-controller: guards NaN/Infinity overscan and schedules on reconnect', () => {
  let scheduled = 0;
  const origRaf = globalThis.requestAnimationFrame;
  const origCaf = globalThis.cancelAnimationFrame;
  globalThis.requestAnimationFrame = () => ++scheduled;
  globalThis.cancelAnimationFrame = () => {};
  try {
    const host = { addController() {}, requestUpdate() {} };
    const viewport = { scrollTop: 0, clientHeight: 100 };
    const vc = new VirtualController(host, {
      getViewport: () => viewport,
      getTotal: () => 50,
      getRowHeight: () => 20,
      getOverscan: () => NaN,
    });
    vc.measure();
    assert.equal(vc.start, 0);
    assert.equal(vc.count, 10);

    vc.hostDisconnected();
    vc.hostConnected();
    assert.equal(scheduled, 1, 'hostConnected schedules a fresh measure');
  } finally {
    globalThis.requestAnimationFrame = origRaf;
    globalThis.cancelAnimationFrame = origCaf;
  }
});

test('listbox-controller: ArrowUp opens on last option, clampToCount skips disabled, case-insensitive repeat', async () => {
  let open = false;
  let items = [];
  const disabled = new Set();
  const host = {
    addController() {},
    requestUpdate() {},
    get updateComplete() {
      return Promise.resolve();
    },
  };
  const lb = new ListboxController(host, {
    getItemCount: () => items.length,
    isOpen: () => open,
    onOpen: () => {
      open = true;
      items = ['Alpha', 'Apricot', 'Beta'];
    },
    onClose: () => {
      open = false;
    },
    getItemLabel: (i) => items[i],
    isItemDisabled: (i) => disabled.has(i),
    typeahead: true,
  });

  // Lazy options: ArrowUp opens and lands on last option (index 2)
  lb.handleKeydown({ key: 'ArrowUp', preventDefault() {} });
  await Promise.resolve();
  assert.equal(lb.activeIndex, 2);

  // clampToCount skips disabled new tail
  disabled.add(1);
  items = ['Alpha', 'Apricot'];
  lb.clampToCount();
  assert.equal(lb.activeIndex, 0);

  // Case-insensitive typeahead repeat ('a' then 'A') cycles instead of searching 'aA'
  disabled.clear();
  items = ['Alpha', 'Apricot', 'Avocado'];
  lb.setActive(0);
  lb.handleKeydown({ key: 'a', preventDefault() {} });
  assert.equal(lb.activeIndex, 1);
  lb.handleKeydown({ key: 'A', preventDefault() {} });
  assert.equal(lb.activeIndex, 2);
  lb.reset();
});

test('trigger-aria: strips stale ARIA attributes from previously slotted trigger', () => {
  const makeEl = () => {
    const attrs = new Map();
    return {
      attrs,
      setAttribute(k, v) {
        attrs.set(k, v);
      },
      removeAttribute(k) {
        attrs.delete(k);
      },
    };
  };
  const el1 = makeEl();
  const el2 = makeEl();
  let assigned = [el1];
  const slot = { assignedElements: () => assigned };

  setTriggerAria(slot, { 'aria-expanded': 'true', 'aria-haspopup': 'menu' });
  assert.equal(el1.attrs.get('aria-expanded'), 'true');
  assert.equal(el1.attrs.get('aria-haspopup'), 'menu');

  assigned = [el2];
  setTriggerAria(slot, { 'aria-expanded': 'false', 'aria-haspopup': 'menu' });
  assert.equal(el1.attrs.has('aria-expanded'), false, 'old trigger cleaned up');
  assert.equal(el1.attrs.has('aria-haspopup'), false, 'old trigger cleaned up');
  assert.equal(el2.attrs.get('aria-expanded'), 'false');

  // Generic div wrapper descends to inner interactive trigger so aria-expanded
  // never lands on a generic container
  const innerBtn = makeEl();
  const wrapper = {
    ...makeEl(),
    localName: 'div',
    hasAttribute: () => false,
    querySelector: () => innerBtn,
  };
  assigned = [wrapper];
  setTriggerAria(slot, { 'aria-expanded': 'false', 'aria-haspopup': 'dialog' });
  assert.equal(wrapper.attrs.has('aria-expanded'), false, 'generic div does not receive aria-expanded');
  assert.equal(innerBtn.attrs.get('aria-expanded'), 'false');
  assert.equal(innerBtn.attrs.get('aria-haspopup'), 'dialog');

  // Slotted <arc-button> forwards ARIA onto its inner shadow <button> rather than role-less host
  const shadowBtn = makeEl();
  const arcBtn = {
    ...makeEl(),
    localName: 'arc-button',
    querySelector: () => null,
    shadowRoot: { querySelector: () => shadowBtn },
  };
  assigned = [arcBtn];
  setTriggerAria(slot, { 'aria-expanded': 'true', 'aria-haspopup': 'menu' });
  assert.equal(arcBtn.attrs.has('aria-expanded'), false, 'arc-button host stays clean');
  assert.equal(shadowBtn.attrs.get('aria-expanded'), 'true');
  assert.equal(shadowBtn.attrs.get('aria-haspopup'), 'menu');
});

test('props: num()/int() fromAttribute avoids blank-to-0 and bound() ignores non-finite bounds', () => {
  const nullableNum = num({ nullable: true });
  assert.equal(nullableNum.converter.fromAttribute(''), null);
  assert.equal(nullableNum.converter.fromAttribute('   '), null);
  assert.equal(nullableNum.converter.fromAttribute(null), null);
  assert.equal(nullableNum.converter.fromAttribute('42'), 42);

  const clampedInt = int({ default: 5, min: 'minVal', max: 'maxVal', clamp: 'toRange' });
  const fakeEl = { minVal: NaN, maxVal: Infinity };
  assert.equal(normalizeValue(fakeEl, clampedInt.arc, 12), 12);
});

test('MenuKeyboardController: _isAncestorOfHost walks assignedSlot into enclosing modal dialog', async () => {
  const { MenuKeyboardController } = await import(
    '../packages/web-components/src/shared/menu-keyboard.js'
  );
  const dialog = { localName: 'dialog', open: true, parentNode: null };
  const slot = { parentNode: dialog };
  const host = {
    assignedSlot: slot,
    parentNode: { localName: 'arc-dialog' },
    addController() {},
    requestUpdate() {},
  };
  let closed = false;
  const ctrl = new MenuKeyboardController(host, {
    getItemCount: () => 2,
    onSelect() {},
    onClose() {
      closed = true;
    },
  });
  assert.equal(ctrl._isAncestorOfHost(dialog), true);
  // Key event bubbling through enclosing dialog must still close the inner menu
  ctrl._onKeyDown({
    key: 'Escape',
    defaultPrevented: false,
    isComposing: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    composedPath: () => [dialog],
    preventDefault() {},
  });
  assert.equal(closed, true);
});
