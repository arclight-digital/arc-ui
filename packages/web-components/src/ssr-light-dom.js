/**
 * A component's light DOM, as the server can offer it.
 *
 * Server-only; imported by ssr.js after @lit-labs/ssr has installed its DOM
 * shim. lit-ssr renders a host from its attributes and nothing else: the
 * children in the page are markup it writes out after the host's shadow root,
 * never objects the host can read. A component that builds its shadow tree
 * from its children (arc-breadcrumb from its items, arc-navigation-menu from
 * its nav items, arc-tabs from its tabs) therefore rendered an empty frame on
 * the server and filled it in on the client, which is a layout shift on every
 * page and, for navigation, no navigation at all without JavaScript.
 *
 * So ssr.js parses each such host's children out of the page and builds
 * these nodes from them. A child that is a defined custom element is a real
 * instance of its class, with its attributes applied the way lit-ssr applies
 * a host's, so a getter like arc-breadcrumb-item's `label` runs its own code.
 * What the shim lacks (childNodes, textContent, a small querySelectorAll) is
 * added here, and only as much of it as a component reading its children
 * needs: tag, class and attribute selectors, descendant and `:scope >`
 * combinators.
 */
// parse5 comes in with @lit-labs/ssr, not with this package, so ssr.js
// resolves it from there and passes its parseFragment in.

import { sanitizeCssValue } from './shared/sanitize-markup.js';
import { normalizeServerProps } from './shared/props.js';

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const SAFE_STYLE_PROP = /^(?:--[a-zA-Z0-9_-]+|[a-z][a-z0-9-]*)$/;

/** Symbol attaching all direct child nodes in document order to a slot map. */
export const ALL_NODES = Symbol('arc-all-nodes');

class ServerText {
  constructor(value, parent) {
    this.nodeType = TEXT_NODE;
    this.textContent = value;
    this.nodeValue = value;
    this.parentNode = parent;
  }
}

/** The DOM surface a reader walks, on any server node. */
export const TREE = {
  get childNodes() {
    return this.__arcChildNodes;
  },
  get children() {
    return this.__arcChildNodes.filter((n) => n.nodeType === ELEMENT_NODE);
  },
  get firstElementChild() {
    return this.children[0] ?? null;
  },
  get textContent() {
    return this.__arcChildNodes.map((n) => n.textContent).join('');
  },
  get parentElement() {
    return this.__arcParent ?? null;
  },
  querySelectorAll(selector) {
    return queryAll(this, selector);
  },
  querySelector(selector) {
    return queryAll(this, selector)[0] ?? null;
  },
  matches(selector) {
    return selector.split(',').some((s) => matchesCompound(this, s.trim()));
  },
  closest(selector) {
    for (let n = this; n; n = n.__arcParent) if (n.matches?.(selector)) return n;
    return null;
  },
  // The two properties a reader sets on its children: arc-tabs hides the
  // panels it isn't showing, arc-sortable-list moves each item into a row's
  // named slot. Backed by the attribute, so the change can be written back
  // into the page (see lightDomEdits).
  get hidden() {
    return this.hasAttribute('hidden');
  },
  set hidden(value) {
    if (value) this.setAttribute('hidden', '');
    else this.removeAttribute('hidden');
  },
  get slot() {
    return this.getAttribute('slot') ?? '';
  },
  set slot(value) {
    this.setAttribute('slot', value);
  },
  get id() {
    return this.getAttribute?.('id') ?? '';
  },
  get className() {
    return this.getAttribute?.('class') ?? '';
  },
  // arc-description-list draws its dividers as inline borders on its items.
  get style() {
    return (this.__arcStyle ??= inlineStyle(this));
  },
};

/**
 * Split an inline `style` string into `[property, value]` entries without
 * breaking on semicolons inside quotes (`url('data:image/png;base64,...')`) or
 * parentheses.
 */
function parseStyleDecls(raw) {
  const entries = new Map();
  if (!raw) return entries;
  let start = 0;
  let quote = null;
  let parenDepth = 0;
  const pushDecl = (segment) => {
    const colon = segment.indexOf(':');
    if (colon === -1) return;
    const k = segment.slice(0, colon).trim();
    const v = segment.slice(colon + 1).trim();
    if (k && v) entries.set(k, v);
  };
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '(') {
      parenDepth++;
    } else if (ch === ')' && parenDepth > 0) {
      parenDepth--;
    } else if (ch === ';' && parenDepth === 0) {
      pushDecl(raw.slice(start, i));
      start = i + 1;
    }
  }
  pushDecl(raw.slice(start));
  return entries;
}

/**
 * Enough of CSSStyleDeclaration for a reader that sets properties on a
 * child: camelCase or dashed names, '' to remove, setProperty and
 * getPropertyValue. It writes through to the `style` attribute.
 */
function inlineStyle(el) {
  const read = () => parseStyleDecls(el.getAttribute('style') ?? '');
  const write = (map) => {
    const text = [...map].map(([k, v]) => `${k}: ${v}`).join('; ');
    if (text) el.setAttribute('style', text);
    else el.removeAttribute('style');
  };
  const dashed = (name) =>
    name.startsWith('--') ? name : name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  const set = (name, value) => {
    const prop = dashed(String(name));
    if (!SAFE_STYLE_PROP.test(prop)) return;
    const map = read();
    if (value === '' || value == null) {
      map.delete(prop);
    } else {
      const safe = sanitizeCssValue(value);
      if (!safe) return;
      map.set(prop, safe);
    }
    write(map);
  };
  const api = {
    setProperty: set,
    removeProperty: (name) => set(name, ''),
    getPropertyValue: (name) => read().get(dashed(name)) ?? '',
  };
  return new Proxy(api, {
    get: (target, key) =>
      key in target
        ? target[key]
        : typeof key === 'string'
          ? (read().get(dashed(key)) ?? '')
          : undefined,
    set: (target, key, value) => {
      set(key, value);
      return true;
    },
  });
}

/** Plain elements (an `<a>`, a `<span>`) that no component class owns. */
class ServerElement {
  constructor(localName) {
    this.nodeType = ELEMENT_NODE;
    this.localName = localName;
    this.tagName = localName.toUpperCase();
    this.__arcAttrs = new Map();
  }
  getAttribute(name) {
    const key = String(name).toLowerCase();
    return this.__arcAttrs.has(key) ? this.__arcAttrs.get(key) : null;
  }
  hasAttribute(name) {
    return this.__arcAttrs.has(String(name).toLowerCase());
  }
  setAttribute(name, value) {
    this.__arcAttrs.set(String(name).toLowerCase(), String(value));
  }
  removeAttribute(name) {
    this.__arcAttrs.delete(String(name).toLowerCase());
  }
  toggleAttribute(name, force) {
    const key = String(name).toLowerCase();
    const present = this.__arcAttrs.has(key);
    const next = force === undefined ? !present : Boolean(force);
    if (next) {
      if (!present) this.__arcAttrs.set(key, '');
    } else {
      this.__arcAttrs.delete(key);
    }
    return next;
  }
  get attributes() {
    return [...this.__arcAttrs].map(([name, value]) => ({ name, value }));
  }
}
Object.defineProperties(ServerElement.prototype, Object.getOwnPropertyDescriptors(TREE));

/**
 * Build one node from a parse5 node. Custom elements get their own class,
 * constructed as lit-ssr constructs a host, and the tree surface on top.
 */
function build(p5, parent, innerHtml) {
  if (p5.nodeName === '#text') return new ServerText(p5.value, parent);
  if (p5.tagName) p5.attrs = p5.attrs ?? [];
  if (!p5.tagName) return null;
  const name = p5.tagName;
  const Ctor = name.includes('-') ? globalThis.customElements?.get(name) : undefined;
  let el;
  if (Ctor) {
    el = new Ctor();
    el.nodeType = ELEMENT_NODE;
    for (const { name: attr, value } of p5.attrs) {
      el.setAttribute(attr, value);
      el.attributeChangedCallback?.(attr, null, value);
    }
    normalizeServerProps(el);
    for (const [key, desc] of Object.entries(Object.getOwnPropertyDescriptors(TREE))) {
      Object.defineProperty(el, key, { ...desc, configurable: true });
    }
  } else {
    el = new ServerElement(name);
    for (const { name: attr, value } of p5.attrs) el.setAttribute(attr, value);
  }
  el.__arcParent = parent?.nodeType === ELEMENT_NODE ? parent : null;
  el.__arcSource = p5.sourceCodeLocation?.startTag;
  const isForeign = Boolean(p5.namespaceURI && p5.namespaceURI !== 'http://www.w3.org/1999/xhtml');
  el.__arcSelfClosing =
    isForeign &&
    Boolean(
      el.__arcSource &&
      innerHtml.slice(el.__arcSource.startOffset, el.__arcSource.endOffset).endsWith('/>'),
    );
  el.__arcAttrsBefore = attrList(el);
  // A <template>'s children live in its content fragment, which no reader
  // walks; leave it empty rather than half-modelled.
  const kids = p5.nodeName === 'template' ? [] : (p5.childNodes ?? []);
  el.__arcChildNodes = kids.map((k) => build(k, el, innerHtml)).filter(Boolean);
  return el;
}

/**
 * The host's children, grouped by the slot each is assigned to: `''` for the
 * default slot, otherwise the `slot` attribute's value. Only direct children
 * are assigned, as in the browser; whitespace-only text is kept, as
 * assignedNodes keeps it.
 *
 * @param {string} innerHtml The host's inner HTML, as it appears in the page.
 * @param {(html: string) => object} parseFragment parse5's.
 * @returns {Map<string, object[]>}
 */
export function slottedNodes(innerHtml, parseFragment) {
  const fragment = parseFragment(innerHtml, { sourceCodeLocationInfo: true });
  const bySlot = new Map();
  const all = [];
  for (const p5 of fragment.childNodes) {
    const node = build(p5, null, innerHtml);
    if (!node) continue;
    all.push(node);
    const slot = node.nodeType === ELEMENT_NODE ? (node.getAttribute('slot') ?? '') : '';
    if (!bySlot.has(slot)) bySlot.set(slot, []);
    bySlot.get(slot).push(node);
  }
  bySlot[ALL_NODES] = all;
  return bySlot;
}

/**
 * Start tags to rewrite, for the children whose attributes a reader changed:
 * `[start, end, tag]`, offsets into the inner HTML the nodes were built from.
 */
export function lightDomEdits(bySlot) {
  const edits = [];
  for (const nodes of bySlot.values()) {
    for (const node of nodes) {
      if (node.nodeType !== ELEMENT_NODE || !node.__arcSource) continue;
      // Only what readers set on children. A component instance also sets
      // attributes of its own while it's constructed (a reflected default),
      // which the page never had and the client wouldn't write either.
      const before = new Map(node.__arcAttrsBefore);
      const after = new Map(before);
      let changed = false;
      const names = new Set([
        ...WRITTEN,
        ...[...before.keys(), ...attrList(node).map(([k]) => k)].filter(isData),
      ]);
      for (const name of names) {
        const was = before.get(name);
        const now = node.getAttribute(name) ?? undefined;
        if (was === now) continue;
        changed = true;
        if (now === undefined) after.delete(name);
        else after.set(name, now);
      }
      if (!changed) continue;
      const attrs = [...after]
        .map(([k, v]) => (v === '' ? ` ${k}` : ` ${k}="${escapeAttr(v)}"`))
        .join('');
      edits.push([
        node.__arcSource.startOffset,
        node.__arcSource.endOffset,
        `<${node.localName}${attrs}${node.__arcSelfClosing ? ' />' : '>'}`,
      ]);
    }
  }
  return edits;
}

/**
 * The attributes a reader may change on a child, and so the server writes:
 * these layout/state attrs and any `data-*` (arc-code-group marks its blocks
 * `data-grouped`). `before` is snapshotted after construction and
 * `normalizeServerProps`, so a component's own reflected defaults never show
 * up as changes.
 */
const WRITTEN = ['hidden', 'slot', 'style', 'disabled', 'size', 'variant', 'fixed'];
const isData = (name) => name.startsWith('data-');

function attrList(el) {
  return (el.attributes ?? []).map(({ name, value }) => [name, value]);
}

function escapeAttr(value) {
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

/**
 * A stand-in for an HTMLSlotElement, enough for a slotchange handler:
 * `assignedElements`, `assignedNodes`, `name`.
 */
export function serverSlot(name, nodes) {
  return {
    name,
    localName: 'slot',
    assignedNodes: () => nodes.slice(),
    assignedElements: () => nodes.filter((n) => n.nodeType === ELEMENT_NODE),
  };
}

/* ---- the selector subset ---- */

/** Split a selector list on top-level commas, respecting `[...]` and quotes. */
function splitSelectorList(selector) {
  const parts = [];
  let start = 0;
  let bracket = 0;
  let quote = null;
  for (let i = 0; i < selector.length; i++) {
    const ch = selector[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '[') {
      bracket++;
    } else if (ch === ']' && bracket > 0) {
      bracket--;
    } else if (ch === ',' && bracket === 0) {
      const part = selector.slice(start, i).trim();
      if (part) parts.push(part);
      start = i + 1;
    }
  }
  const tail = selector.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

/**
 * Tokenize a complex selector (`a > b[title="x > y"] c`) into compounds and
 * `>` combinators without splitting inside `[...]` or quoted attribute values.
 */
function tokenizeChain(selector) {
  const tokens = [];
  let current = '';
  let bracket = 0;
  let quote = null;
  const flush = () => {
    if (current) {
      tokens.push(current);
      current = '';
    }
  };
  for (let i = 0; i < selector.length; i++) {
    const ch = selector[i];
    if (quote) {
      current += ch;
      if (ch === '\\' && i + 1 < selector.length) current += selector[++i];
      else if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
    } else if (ch === '[') {
      bracket++;
      current += ch;
    } else if (ch === ']' && bracket > 0) {
      bracket--;
      current += ch;
    } else if (bracket === 0 && ch === '>') {
      flush();
      tokens.push('>');
    } else if (bracket === 0 && /\s/.test(ch)) {
      flush();
    } else {
      current += ch;
    }
  }
  flush();
  return tokens;
}

function queryAll(root, selector) {
  const out = [];
  for (const part of splitSelectorList(selector)) {
    let tokens = tokenizeChain(part);
    if (!tokens.length) continue;
    let directFromScope = false;
    if (tokens[0] === ':scope') {
      tokens = tokens.slice(1);
      if (tokens[0] === '>') {
        directFromScope = true;
        tokens = tokens.slice(1);
      }
    }
    if (!tokens.length) continue;
    walk(root, (el) => {
      if (matchesChain(el, tokens, root, directFromScope) && !out.includes(el)) out.push(el);
    });
  }
  return out;
}

function walk(root, visit, depth = 0) {
  for (const child of root.childNodes ?? []) {
    if (child.nodeType !== ELEMENT_NODE) continue;
    visit(child, depth + 1);
    walk(child, visit, depth + 1);
  }
}

/** `a b > c`, right to left, against the element and its ancestors. */
function matchesChain(el, chain, scopeRoot, directFromScope) {
  let i = chain.length - 1;
  if (!matchesCompound(el, chain[i])) return false;
  let node = el;
  i--;
  while (i >= 0) {
    const child = chain[i] === '>';
    if (child) i--;
    const want = chain[i];
    if (child) {
      node = node.__arcParent;
      if (!node || node === scopeRoot || !matchesCompound(node, want)) return false;
    } else {
      node = node.__arcParent;
      while (node && node !== scopeRoot && !matchesCompound(node, want)) node = node.__arcParent;
      if (!node || node === scopeRoot) return false;
    }
    i--;
  }
  if (directFromScope && node.__arcParent !== scopeRoot) return false;
  return true;
}

function parseCompound(compound) {
  let i = 0;
  let tag = '';
  if (compound[0] === '*') {
    tag = '*';
    i = 1;
  } else {
    const tm = /^[a-z][a-z0-9-]*/i.exec(compound);
    if (tm) {
      tag = tm[0];
      i = tag.length;
    }
  }
  const pieces = [];
  while (i < compound.length) {
    const ch = compound[i];
    if (ch === '.' || ch === '#') {
      const m = /^[\w-]+/.exec(compound.slice(i + 1));
      if (!m) return null;
      pieces.push({ kind: ch, name: m[0] });
      i += 1 + m[0].length;
    } else if (ch === '[') {
      let j = i + 1;
      let quote = null;
      while (j < compound.length) {
        const c = compound[j];
        if (quote) {
          if (c === '\\') j++;
          else if (c === quote) quote = null;
        } else if (c === '"' || c === "'") {
          quote = c;
        } else if (c === ']') {
          break;
        }
        j++;
      }
      if (j >= compound.length || compound[j] !== ']') return null;
      const inner = compound.slice(i + 1, j).trim();
      const am =
        /^([\w-]+)(?:\s*=\s*(?:"((?:\\.|[^"])*)"|'((?:\\.|[^'])*)'|([^\s"'=<>`]+)))?$/.exec(inner);
      if (!am) return null;
      const rawVal = am[2] ?? am[3] ?? am[4];
      const value = rawVal !== undefined ? rawVal.replace(/\\(.)/g, '$1') : undefined;
      pieces.push({ kind: 'attr', name: am[1], value });
      i = j + 1;
    } else {
      return null;
    }
  }
  if (!tag && !pieces.length) return null;
  return { tag, pieces };
}

function matchesCompound(el, compound) {
  const parsed = parseCompound(compound);
  if (!parsed) return false;
  if (parsed.tag && parsed.tag !== '*' && el.localName !== parsed.tag.toLowerCase()) return false;
  for (const piece of parsed.pieces) {
    if (piece.kind === '.') {
      if (!(el.getAttribute('class') ?? '').split(/\s+/).includes(piece.name)) return false;
    } else if (piece.kind === '#') {
      if (el.getAttribute('id') !== piece.name) return false;
    } else {
      if (!el.hasAttribute(piece.name)) return false;
      if (piece.value !== undefined && el.getAttribute(piece.name) !== piece.value) return false;
    }
  }
  return true;
}
