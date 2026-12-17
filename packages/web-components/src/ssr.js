/**
 * Server-render ARC components into declarative shadow DOM, from HTML.
 *
 *   import { renderDeclarativeShadowDOM } from '@arclux/arc-ui/ssr';
 *
 *   const { html, stylesheets } = await renderDeclarativeShadowDOM(pageHtml);
 *   // write each stylesheet under /_arc, serve `html`
 *
 * **Server-only.** Requires `@lit-labs/ssr`, which is an optional peer: install
 * it alongside if you server-render, and nothing changes for anyone who does
 * not.
 *
 * ## Why this takes HTML rather than components
 *
 * Every framework integration for Lit SSR works from the component graph, which
 * is why only React has one and Vue, Svelte, Solid, Angular and Preact were
 * documented as unsupported. But nothing about the problem needs the graph. A
 * framework's server render produces HTML; every `<arc-*>` in it can be
 * rendered to a declarative shadow root by reading the markup alone.
 *
 * So this is HTML in, HTML out, and it does not care what produced the input:
 * Nuxt, SvelteKit, Angular Universal, Next, Astro, or a string you assembled by
 * hand. It is the same code that server-renders arcui.dev, where it runs over
 * 177 pages and 43,620 shadow roots on every build.
 *
 * ## What it does
 *
 * 1. Defines every component in this process, once.
 * 2. Resolves the icons the markup names: arc-icon can only render a glyph
 *    already in memory, since the icon sets are code-split per glyph.
 * 3. Renders the whole document through `@lit-labs/ssr`, giving each element a
 *    `<template shadowrootmode>` holding its rendered shadow tree.
 * 4. Skips anything inside a closed overlay, which no first paint can reach.
 * 5. Lifts each shadow root's stylesheet into a shared file and links it.
 * 6. Marks the document server-rendered and inlines the icons it used.
 *
 * ## Two things the caller must do
 *
 * Write the returned `stylesheets` to disk (or serve them) under the same
 * `stylesheetPath` they were linked with; the shadow roots reference them by
 * URL. And import `@arclux/arc-ui/hydrate` on the client *before any component
 * is defined*, or Lit renders over this markup instead of adopting it. On a
 * bundler that usually means forcing hydration support into its own chunk;
 * `docs/astro.config.mjs` in this repo shows why an import statement alone is
 * not enough.
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { CLIENT_ONLY } from './ssr-client-only.js';

/**
 * Components closed until something opens them.
 *
 * The OverlayController set: everything rendered into the top layer and invisible
 * until asked for. Nothing inside one can appear in a first paint, so rendering
 * their contents spends bytes on markup no reader and no metric ever sees. On
 * arcui.dev that was 174 of a page's 427 roots (the whole ⌘K palette).
 *
 * arc-lightbox belongs here too. A gallery passed as a property renders empty
 * anyway, but the documented static form is a JSON `images` attribute, which
 * the server can read. Left out of this list (3.0 to 4.2), those pages shipped
 * a full figure, four icon-button roots and an eager fetch of a full-size
 * photograph inside a display:none dialog, on a paint that could never show
 * any of it. display:none does not stop an image from downloading.
 */
export const CLOSED_OVERLAYS = [
  'arc-command-palette',
  'arc-dialog',
  'arc-sheet',
  'arc-drawer',
  'arc-lightbox',
];

/**
 * Long repeated lists, and how many of each to render.
 *
 * A navigation sidebar listing every page is real, visible content (unlike a
 * closed overlay), but only the first screenful of it can be in a first paint,
 * and the rest scrolls inside its own container. On arcui.dev the sidebar is
 * 175 `arc-sidebar-link` roots and 30K of the 99K of shadow markup a component
 * page carries; the twenty-odd that are actually visible carry the paint.
 *
 * The remainder are marked `data-arc-defer`, which keeps the FOUC guard's
 * `opacity: 0`. Layout is held, so nothing shifts when they upgrade; they fade
 * in. That is the opposite treatment from a closed overlay, which must occupy
 * nothing, and getting the two confused is measurable: marking deferred
 * elements `display: none` would collapse a sidebar mid-paint.
 */
export const LIST_BUDGETS = {
  'arc-sidebar-link': 25,
};

/**
 * Components that render the text they are given as light DOM, and the
 * property that carries it.
 *
 * Streaming SSR renders a host's shadow root before its children have been
 * parsed, so `this.textContent` is empty on the server, the one input the
 * client has that the server does not. Left alone, arc-markdown served an
 * empty prose block *and* threw on hydration, because the client's first
 * render parses the real text into a template the server never produced.
 * Hoisting the text into the component's own attribute before rendering gives
 * both sides the same source: the server renders the parsed content, and the
 * element upgrades with the attribute already set, so the client's first
 * render matches it. Same principle as the icon payload below: hydration is
 * only clean when the client's first render needs nothing the server had
 * exclusively.
 *
 * Only plain-text light DOM is hoisted: an attribute cannot carry elements,
 * and the components listed here treat their light DOM as text to parse, not
 * markup to slot.
 */
const TEXT_CONTENT_PROPS = { 'arc-markdown': 'content' };

/** The id of the inline icon payload, read by iconRegistry on first lookup. */
const ICON_PAYLOAD_ID = 'arc-icon-payload';

/** Fast pre-check for any custom element tag (case-insensitive). */
const ANY_CUSTOM_ELEMENT = /<[a-z][a-z0-9]*-[a-z0-9-]*[\s/>]/i;

/** Per-request `<arc-icon-library>` context so concurrent renders stay isolated. */
const iconLibContext = new AsyncLocalStorage();

/** In-flight and completed dynamic imports by tag (null = known non-component tag). */
const pendingImports = new Map();

let lit;
let componentTags;
let readyPromise = null;

/** Build the exact set of valid component subpaths from package.json#exports. */
function loadComponentTagAllowlist() {
  const tags = new Set();
  try {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    for (const [key, entry] of Object.entries(pkg.exports ?? {})) {
      if (!/^\.\/[a-z0-9-]+$/.test(key)) continue;
      const target = typeof entry === 'string' ? entry : entry?.default;
      if (
        typeof target === 'string' &&
        (/^\.\/src\/[^/]+\/[^/]+\.register\.js$/.test(target) || key === './icon-library')
      ) {
        tags.add(`arc-${key.slice(2)}`);
      }
    }
  } catch {
    // Fallback handled by empty set; barrel components are already registered.
  }
  return tags;
}

/** Load @lit-labs/ssr and define every component, once per process. */
async function init() {
  let ssr;
  try {
    ssr = await import('@lit-labs/ssr');
  } catch (cause) {
    throw new Error(
      '@arclux/arc-ui/ssr needs @lit-labs/ssr, which is an optional peer ' +
        'dependency. Install it in the project that server-renders.',
      { cause },
    );
  }
  const { collectResult } = await import('@lit-labs/ssr/lib/render-result.js');
  const { LitElementRenderer } = await import('@lit-labs/ssr/lib/lit-element-renderer.js');
  // parse5 is @lit-labs/ssr's dependency, not ours: resolve it from there.
  const { createRequire } = await import('node:module');
  const fromSsr = createRequire(import.meta.resolve('@lit-labs/ssr'));
  const { parse, parseFragment } = await import(pathToFileURL(fromSsr.resolve('parse5')).href);
  const lightDom = await import('./ssr-light-dom.js');
  const { normalizeServerProps } = await import('./shared/props.js');

  if (!LitElementRenderer.renderOptions.includes(readServerSlots)) {
    LitElementRenderer.renderOptions.push(readServerSlots);
  }

  // The barrel is all-or-nothing, so a client-only component would be defined
  // here and then throw on the first page that contains it, while check-ssr,
  // which honours the same list, reported the build as clean. Failing loudly
  // is the only version of this that cannot drift quietly.
  const names = Object.keys(CLIENT_ONLY);
  if (names.length > 0) {
    throw new Error(
      `@arclux/arc-ui/ssr registers components through the ./register.js ` +
        `barrel, which cannot skip the ${names.length} client-only ` +
        `component(s): ${names.join(', ')}. Give it a registration path that ` +
        `omits them before adding an entry to src/ssr-client-only.js.`,
    );
  }
  // @lit-labs/ssr installs the DOM shim on import, so it has to be loaded
  // before any component class is defined, which the order here guarantees.
  await import('./register.js');
  const { iconRegistry } = await import('./content/icon-registry.js');
  const { rootDefaultsCSS } = await import('./generated/host-tokens.js');
  iconRegistry._setLibraryResolver(() => iconLibContext.getStore());
  componentTags = loadComponentTagAllowlist();

  lit = {
    render: ssr.render,
    html: ssr.html,
    collectResult,
    parse,
    parseFragment,
    lightDom,
    normalizeServerProps,
    rootDefaultsCSS,
  };
  return iconRegistry;
}

function prepare() {
  if (!readyPromise) {
    readyPromise = init().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

/**
 * Render every ARC component in `source` to declarative shadow DOM.
 *
 * @param {string} source Complete HTML document, or a fragment.
 * @param {object} [options]
 * @param {boolean} [options.lift=true] Lift shadow stylesheets into shared
 *   files instead of inlining a copy per component instance. Strongly
 *   recommended: browsers share one constructable stylesheet per component
 *   type, declarative shadow DOM cannot express that, and inlining measured at
 *   89% of all output bytes.
 * @param {string} [options.stylesheetPath='/_arc'] URL prefix the lifted
 *   stylesheets are linked with. The caller serves them from here.
 * @param {string[]} [options.closedOverlays=CLOSED_OVERLAYS] Hosts whose
 *   contents are left for the client. Pass `[]` to render everything.
 * @param {Record<string, number>} [options.listBudgets=LIST_BUDGETS] How many
 *   of each repeated component to render before deferring the rest to the
 *   client. Pass {} to render every one.
 * @param {boolean} [options.inlineIcons=true] Embed the icons the page uses, so
 *   the client's first render matches the server's instead of falling back to
 *   an empty slot while a dynamic import resolves.
 * @param {boolean} [options.rootDefaults=true] Inject the low-priority
 *   `@layer arc-defaults` stylesheet before the first `<link>`/`<style>` in
 *   `<head>` of full HTML documents so standalone SSR pages (without
 *   `base.css`) have full defaults on first paint without outranking
 *   Tailwind v4 or consumer `@layer`s.
 * @param {Map<string, string>} [options.stylesheets] Shared `css -> filename`
 *   map reused across renders to deduplicate lifted stylesheets across pages.
 * @returns {Promise<{html: string, stylesheets: Map<string, string>,
 *   roots: number, deferred: number}>}
 */
export async function renderDeclarativeShadowDOM(source, options = {}) {
  const {
    lift = true,
    stylesheetPath = '/_arc',
    closedOverlays = CLOSED_OVERLAYS,
    listBudgets = LIST_BUDGETS,
    inlineIcons = true,
    rootDefaults = true,
    stylesheets = new Map(),
  } = options;

  // Any custom element, not only ARC's: another Lit library defined in this
  // process (@arclux/brand's logos, a consumer's own) renders the same way,
  // and a page holding only those was passed through untouched. Checked before
  // `prepare()` so plain HTML pays zero startup cost.
  if (!ANY_CUSTOM_ELEMENT.test(source)) {
    return { html: source, stylesheets, roots: 0, deferred: 0 };
  }

  const iconRegistry = await prepare();
  const prefix = String(stylesheetPath).replace(/\/+$/, '');
  const declaredLibrary = detectIconLibrary(source);

  const runPipeline = async () => {
    // Resolves against whatever the rendering process has registered, and since
    // 4.7 that is nobody by default. Core ships no icon packs. A server build
    // that wants glyphs in its HTML imports one first:
    //
    //     import '@arclux/arc-ui-icons/phosphor';
    //
    // Without it every name misses, the registry says so once, and each icon
    // renders its empty-slot fallback. That fallback is the *same* tree the
    // client produces under the same conditions, so the page still hydrates
    // cleanly: it is a page with no icons, not a broken one.
    await iconRegistry.preload(
      collectIconNames(source, { includeTemplates: false, includeIconAttr: true }),
    );
    await defineUsed(source);

    let htmlSource = hoistTextContent(source);
    htmlSource = writeBackLightDom(htmlSource);

    const renderOnce = async () => {
      const token = `${++renderSeq}-${Math.random().toString(36).slice(2, 10)}`;
      const ownIds = [];
      try {
        const marked = snapshotSlots(htmlSource, token, ownIds);
        // Fresh server-only TemplateResult — never memoized in lit/static-html's
        // unbounded Map, so per-request dynamic HTML is immediately collectible.
        const strings = Object.assign([marked], { raw: [marked] });
        const raw = await lit.collectResult(lit.render(lit.html(strings)));
        const strip = new RegExp(` ${SLOT_ATTR}="${token}-\\d+"`, 'g');
        return raw.replace(strip, '');
      } finally {
        for (const id of ownIds) SLOT_SNAPSHOTS.delete(id);
      }
    };

    let out = await renderOnce();

    // Icons a component draws itself (a carousel's chevrons, a player's play
    // glyph) are named in its shadow markup, never in the page, so the preload
    // above can't see them and they rendered as empty placeholders that popped
    // in after load. Their names are in the output: load them and render again,
    // which happens at most once, and only when a page has such an icon.
    const unseen = collectIconNames(out, { includeTemplates: true }).filter(
      (n) => !iconRegistry.getSync(n),
    );
    if (unseen.length) {
      await iconRegistry.preload(unseen);
      if (unseen.some((n) => iconRegistry.getSync(n))) out = await renderOnce();
    }

    const capped = closeOverlays(out, closedOverlays);
    const trimmed = trimLists(capped.html, listBudgets);
    out = trimmed.html;

    const roots = countShadowRoots(out);
    if (lift) {
      const used = new Set();
      out = liftStylesheets(out, stylesheets, used, prefix);
      out = preloadStylesheets(out, used, prefix);
    }
    out = markServerRendered(out);
    if (rootDefaults && roots > 0) out = embedRootDefaults(out, { lift, stylesheets, prefix });
    out = embedDocumentStyles(out);
    if (inlineIcons) out = embedIcons(out, iconRegistry);

    return {
      html: out,
      stylesheets,
      roots,
      deferred: capped.deferred + trimmed.deferred,
    };
  };

  if (declaredLibrary) {
    return iconLibContext.run(declaredLibrary, runPipeline);
  }
  return runPipeline();
}

/* ---- parse5 AST utilities ---- */

function isFullDocument(page) {
  const trimmed = page.replace(/^(?:\uFEFF|\s|<!--[\s\S]*?-->)*/g, '');
  return /^(?:<!doctype\b|<html\b)/i.test(trimmed);
}

function parseHtml(page) {
  return (isFullDocument(page) ? lit.parse : lit.parseFragment)(page, {
    sourceCodeLocationInfo: true,
  });
}

function walkAst(node, visit, { includeTemplates = false } = {}) {
  for (const child of node.childNodes ?? []) {
    const descend = visit(child);
    if (descend === false) continue;
    walkAst(child, visit, { includeTemplates });
    if (includeTemplates && child.content) {
      walkAst(child.content, visit, { includeTemplates });
    }
  }
}

function attrValue(node, name) {
  return node.attrs?.find((a) => a.name === name)?.value;
}

function hasAttr(node, name) {
  return Boolean(node.attrs?.some((a) => a.name === name));
}

function isShadowTemplate(node) {
  return (
    node.tagName === 'template' && (hasAttr(node, 'shadowrootmode') || hasAttr(node, 'shadowroot'))
  );
}

/** Apply non-overlapping `[from, to, replacement]` edits back-to-front. */
function applyEdits(page, edits) {
  if (!edits.length) return page;
  edits.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  let out = page;
  for (const [from, to, text] of edits) {
    out = out.slice(0, from) + text + out.slice(to);
  }
  return out;
}

function escapeAttr(value) {
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

/** Detect the last declarative `<arc-icon-library name="...">` in `page`. */
function detectIconLibrary(page) {
  if (!/<arc-icon-library\b/i.test(page)) return null;
  let chosen = null;
  walkAst(parseHtml(page), (node) => {
    if (node.tagName === 'arc-icon-library') {
      const name = attrValue(node, 'name')?.trim();
      if (name) chosen = name;
    }
  });
  return chosen;
}

/** Collect icon names referenced in HTML via parse5 (never hijacked by data-name or scripts). */
function collectIconNames(page, { includeTemplates = false, includeIconAttr = false } = {}) {
  const names = new Set();
  walkAst(
    parseHtml(page),
    (node) => {
      if (!node.tagName) return;
      if (node.tagName === 'arc-icon' || node.tagName === 'arc-icon-button') {
        const name = attrValue(node, 'name')?.trim();
        if (name) names.add(name);
      }
      if (includeIconAttr && node.tagName.startsWith('arc-')) {
        const icon = attrValue(node, 'icon')?.trim();
        if (icon) names.add(icon);
      }
    },
    { includeTemplates },
  );
  return [...names];
}

function countShadowRoots(page) {
  let count = 0;
  walkAst(
    parseHtml(page),
    (node) => {
      if (isShadowTemplate(node)) count++;
    },
    { includeTemplates: true },
  );
  return count;
}

/* ---- Server slot readers & light-DOM write-back ---- */

/** Snapshot id → the host's children by slot, for renders in progress. */
const SLOT_SNAPSHOTS = new Map();
const SLOT_ATTR = 'data-arc-ssr-slots';
let renderSeq = 0;

/**
 * Give each host that builds its shadow tree from its children those
 * children, as the server can model them (see ssr-light-dom.js).
 *
 * A reader must compute only what the server can compute too: from the
 * children and their attributes, never from layout. On the render that adopts
 * the server's tree, Lit takes what the client computed as already on the
 * page; a class that depends on a measurement never arrives (arc-top-bar's
 * empty actions box, which measures, reads after hydration instead).
 *
 * A component opts in with `static slotReaders`, mapping a slot name (`''`
 * for the default slot) to the method its `@slotchange` calls, or to a
 * function called with the host as `this`. Each render isolates its own
 * snapshot IDs under a unique token and strips any pre-existing spoofed
 * `data-arc-ssr-slots` attributes before stamping its own.
 */
function snapshotSlots(page, token, ownIds) {
  const root = parseHtml(page);
  const registry = globalThis.customElements;
  const edits = [];

  walkAst(root, (child) => {
    const loc = child.sourceCodeLocation;
    if (!child.tagName || !loc?.startTag) return;

    // Strip any attacker-supplied data-arc-ssr-slots attribute so it cannot
    // collide with another concurrent request's snapshot id.
    const existingAttr = loc.startTag.attrs?.[SLOT_ATTR];
    if (existingAttr) {
      const from =
        page[existingAttr.startOffset - 1] === ' '
          ? existingAttr.startOffset - 1
          : existingAttr.startOffset;
      edits.push([from, existingAttr.endOffset, '']);
    }

    const Ctor = child.tagName.includes('-') ? registry.get(child.tagName) : undefined;
    if (!Ctor?.slotReaders) return;

    const innerStart = loc.startTag.endOffset;
    const innerEnd = loc.endTag ? loc.endTag.startOffset : loc.endOffset;
    const id = `${token}-${ownIds.length}`;
    ownIds.push(id);
    SLOT_SNAPSHOTS.set(
      id,
      lit.lightDom.slottedNodes(page.slice(innerStart, innerEnd), lit.parseFragment),
    );
    const at = loc.startTag.endOffset - 1;
    edits.push([at, at, ` ${SLOT_ATTR}="${id}"`]);
  });

  return applyEdits(page, edits);
}

/**
 * What a reader does to the children themselves, written into the page.
 *
 * arc-tabs hides every panel but the selected one, arc-code-group every block
 * but the first, arc-sortable-list moves each item into its row's named slot.
 * On the client those are attribute changes on light DOM, made on upgrade;
 * lit-ssr renders a host's shadow root and has no way to change its children,
 * so the server paint showed every panel at once and the page shrank when
 * the script arrived. So each reader runs here first, against a stand-in of
 * the host built from its attributes, and any start tag of a direct child it
 * changed is rewritten in the source. The render then sees the page as the
 * client will leave it, and so does the reader again at render time.
 */
function writeBackLightDom(page) {
  const edits = [];
  for (const host of readerHosts(page)) {
    const snapshot = lit.lightDom.slottedNodes(
      page.slice(host.innerStart, host.innerEnd),
      lit.parseFragment,
    );
    let element;
    try {
      element = new host.Ctor();
      for (const { name, value } of host.attrs) {
        element.setAttribute(name, value);
        element.attributeChangedCallback?.(name, null, value);
      }
      lit.normalizeServerProps(element);
    } catch {
      continue;
    }
    runReaders(element, snapshot);
    lit.normalizeServerProps(element);
    for (const [from, to, text] of lit.lightDom.lightDomEdits(snapshot)) {
      edits.push([host.innerStart + from, host.innerStart + to, text]);
    }
  }
  return applyEdits(page, edits);
}

/**
 * Every element in the page whose class declares slot readers, located by
 * parsing the page rather than by searching it: an attribute value can hold
 * markup (arc-copy-button's `value` carries HTML snippets, `<arc-button>`
 * and all), and a search found tags inside it. Offsets are into `page`.
 */
function readerHosts(page) {
  const registry = globalThis.customElements;
  const hosts = [];
  walkAst(parseHtml(page), (child) => {
    const Ctor = child.tagName?.includes('-') ? registry.get(child.tagName) : undefined;
    const loc = child.sourceCodeLocation;
    if (Ctor?.slotReaders && loc?.startTag) {
      hosts.push({
        Ctor,
        attrs: child.attrs,
        openEnd: loc.startTag.endOffset - 1,
        innerStart: loc.startTag.endOffset,
        innerEnd: loc.endTag ? loc.endTag.startOffset : loc.endOffset,
      });
    }
  });
  return hosts;
}

const HOST_TREE_KEYS = [
  'childNodes',
  'children',
  'firstElementChild',
  'querySelectorAll',
  'querySelector',
];

/** Call each of a host's slot readers with its children, as slotchange would. */
function runReaders(element, snapshot) {
  const allNodes = snapshot[lit.lightDom.ALL_NODES] ?? [...snapshot.values()].flat();
  // The children belong to this host: a reader that checks
  // `child.parentElement === this` has to see it.
  for (const node of allNodes) {
    node.__arcParent = element;
    node.parentNode = element;
  }
  // Readers commonly find a slot through their own shadow root
  // (`this.shadowRoot.querySelector('slot[name="nav"]')`), or query direct/nested
  // light-DOM children via `this.children` / `this.querySelectorAll(...)`.
  const slots = new Map();
  const slotNamed = (name) => {
    if (!slots.has(name)) slots.set(name, lit.lightDom.serverSlot(name, snapshot.get(name) ?? []));
    return slots.get(name);
  };
  const querySlot = (selector) => {
    const tail = String(selector ?? '')
      .trim()
      .split(/[\s>+~]+/)
      .pop();
    if (/^slot(?::not\(\[name\]\))?$/.test(tail ?? '')) return slotNamed('');
    const named = /^slot\[name=["']?([^"'\]]*)["']?\]$/.exec(tail ?? '');
    return named ? slotNamed(named[1]) : null;
  };

  const saved = new Map();
  const patch = (key, desc) => {
    saved.set(key, Object.getOwnPropertyDescriptor(element, key));
    Object.defineProperty(element, key, { ...desc, configurable: true });
  };

  patch('shadowRoot', {
    value: {
      querySelector: querySlot,
      querySelectorAll: (selector) => [querySlot(selector)].filter(Boolean),
    },
  });
  patch('__arcChildNodes', { value: allNodes });
  const treeDescs = Object.getOwnPropertyDescriptors(lit.lightDom.TREE);
  for (const key of HOST_TREE_KEYS) {
    if (treeDescs[key]) patch(key, treeDescs[key]);
  }

  try {
    for (const [name, reader] of Object.entries(element.constructor.slotReaders)) {
      try {
        const e = { target: slotNamed(name) };
        if (typeof reader === 'function') reader.call(element, e);
        else element[reader](e);
      } catch {
        // A reader that needs more of the DOM than the server models renders
        // as it did before this existed: empty, and filled on the client.
      }
    }
  } finally {
    for (const [key, prev] of saved) {
      if (prev) Object.defineProperty(element, key, prev);
      else delete element[key];
    }
  }
}

/** lit-ssr's per-element hook, run after attributes and before willUpdate. */
function readServerSlots(element) {
  lit.normalizeServerProps(element);
  const id = element.getAttribute?.(SLOT_ATTR);
  const snapshot = id != null && SLOT_SNAPSHOTS.get(id);
  if (snapshot) {
    runReaders(element, snapshot);
    lit.normalizeServerProps(element);
  }
  return undefined;
}

/**
 * Define the components a page uses that the barrel doesn't carry.
 *
 * Only real component subpaths listed in package.json#exports are ever
 * dynamically imported — utility entries like `./hydrate`, `./dev`, `./ssr`,
 * or `./register` are never reachable from markup. Unknown tags are recorded
 * in a negative cache so repeated requests never re-attempt module resolution.
 */
async function defineUsed(source) {
  const registry = globalThis.customElements;
  const waits = [];
  walkAst(parseHtml(source), (node) => {
    const tag = node.tagName;
    if (!tag || !tag.startsWith('arc-')) return;
    if (registry.get(tag)) return;
    if (pendingImports.has(tag)) {
      const inflight = pendingImports.get(tag);
      if (inflight) waits.push(inflight);
      return;
    }
    if (componentTags.size > 0 && !componentTags.has(tag)) {
      pendingImports.set(tag, null);
      return;
    }
    const p = import(/* @vite-ignore */ `@arclux/arc-ui/${tag.slice(4)}`).catch(() => {});
    pendingImports.set(tag, p);
    waits.push(p);
  });
  if (waits.length) await Promise.all(waits);
}

/**
 * Trim long repeated lists to their budget, marking what was dropped.
 *
 * Runs after the overlay pass, so anything already inside a closed overlay is
 * gone and does not spend budget. Uses parse5 offsets rather than a fixed
 * lookback window, so arbitrarily long host attribute lists still match.
 */
function trimLists(page, budgets) {
  const budgetMap = new Map(Object.entries(budgets).map(([k, v]) => [k.toLowerCase(), v]));
  if (budgetMap.size === 0) return { html: page, deferred: 0 };

  const seen = new Map();
  const edits = [];
  let deferred = 0;

  walkAst(parseHtml(page), (node) => {
    if (!node.tagName || !budgetMap.has(node.tagName)) return;
    const tpl = (node.childNodes ?? []).find(isShadowTemplate);
    if (!tpl?.sourceCodeLocation || !node.sourceCodeLocation?.startTag) return;
    const count = (seen.get(node.tagName) ?? 0) + 1;
    seen.set(node.tagName, count);
    if (count > budgetMap.get(node.tagName)) {
      edits.push([tpl.sourceCodeLocation.startOffset, tpl.sourceCodeLocation.endOffset, '']);
      const at = node.sourceCodeLocation.startTag.endOffset - 1;
      edits.push([at, at, ' data-arc-defer']);
      deferred++;
    }
  });

  return { html: applyEdits(page, edits), deferred };
}

/**
 * Hoist plain-text light DOM into the attribute a component reads it from.
 *
 * Uses the parse5 AST so scripts, comments, and attribute values are never
 * modified, and plain text containing `<` (e.g. `<arc-markdown>a < b</arc-markdown>`)
 * is hoisted properly whenever all parse5 children are `#text` nodes.
 */
function hoistTextContent(page) {
  const edits = [];
  walkAst(parseHtml(page), (node) => {
    const attr = node.tagName && TEXT_CONTENT_PROPS[node.tagName];
    if (!attr) return;
    if (hasAttr(node, attr)) return;
    const loc = node.sourceCodeLocation;
    if (!loc?.startTag || !loc?.endTag) return;
    const kids = node.childNodes ?? [];
    if (
      kids.length === 0 ||
      !kids.every((c) => c.nodeName === '#text' || c.nodeName === '#comment')
    ) {
      return;
    }
    const text = kids
      .filter((c) => c.nodeName === '#text')
      .map((c) => c.value)
      .join('');
    if (!text.trim()) return;
    const at = loc.startTag.endOffset - 1;
    edits.push([at, at, ` ${attr}="${escapeAttr(text)}"`]);
  });
  return applyEdits(page, edits);
}

/**
 * Drop the shadow roots inside closed overlays, marking each overlay host.
 *
 * Hosts that explicitly carry the `open` attribute are preserved so server-
 * rendered open modals/drawers stay visible on first paint. Uses the parse5
 * AST so comments, `<script>` text, and tag-prefix siblings (e.g.
 * `<arc-dialog-body>`) never interfere.
 */
function closeOverlays(page, hosts) {
  const hostSet = new Set(hosts.map((t) => t.toLowerCase()));
  if (hostSet.size === 0) return { html: page, deferred: 0 };

  const edits = [];
  let deferred = 0;

  const dropSubtreeTemplates = (node) => {
    let droppedAny = false;
    for (const child of node.childNodes ?? []) {
      if (isShadowTemplate(child)) {
        if (child.sourceCodeLocation) {
          edits.push([
            child.sourceCodeLocation.startOffset,
            child.sourceCodeLocation.endOffset,
            '',
          ]);
          droppedAny = true;
        }
        // Dropping the outer template already removes any nested templates inside it.
        continue;
      }
      if (dropSubtreeTemplates(child)) droppedAny = true;
    }
    return droppedAny;
  };

  walkAst(parseHtml(page), (node) => {
    if (!node.tagName || !hostSet.has(node.tagName)) return;
    // Explicitly open overlays are visible on first paint and must not be stripped.
    if (hasAttr(node, 'open')) return;
    const loc = node.sourceCodeLocation;
    if (!loc?.startTag) return;
    const dropped = dropSubtreeTemplates(node);
    if (dropped && !hasAttr(node, 'data-arc-closed')) {
      const at = loc.startTag.endOffset - 1;
      edits.push([at, at, ' data-arc-closed']);
      deferred++;
    }
    // Subtree templates are already scheduled for removal; do not double-visit nested overlays.
    return false;
  });

  return { html: applyEdits(page, edits), deferred };
}

/**
 * Replace each shadow root's inline `<style>` with a link to a shared file.
 *
 * One file per component type, so N instances cost one fetch and one parse.
 * Per type and not one bundle: `:host` resolves against whichever host the
 * sheet lands in, so arc-button's `:host([disabled])` would start matching
 * arc-card hosts.
 */
function liftStylesheets(page, sheets, used, prefix) {
  const safePrefix = escapeAttr(prefix);
  const edits = [];

  walkAst(
    parseHtml(page),
    (node) => {
      if (!isShadowTemplate(node) || !node.content) return;
      const first = node.content.childNodes?.[0];
      if (!first || first.tagName !== 'style' || !first.sourceCodeLocation) return;
      const css = (first.childNodes ?? []).map((c) => c.value ?? '').join('');
      let name = sheets.get(css);
      if (!name) {
        name = `s-${hash(css)}.css`;
        sheets.set(css, name);
      }
      used.add(name);
      edits.push([
        first.sourceCodeLocation.startOffset,
        first.sourceCodeLocation.endOffset,
        `<link rel="stylesheet" href="${safePrefix}/${name}">`,
      ]);
    },
    { includeTemplates: true },
  );

  return applyEdits(page, edits);
}

/**
 * Preload the lifted stylesheets from the document head.
 *
 * Without this the lift trades one problem for another: the links sit inside
 * `<template>` elements, which the browser's preload scanner does not read, so
 * nothing would start fetching until the parser reached each shadow root.
 * `as="style"` rather than a stylesheet link; these must warm the cache, not
 * apply to the document.
 */
function preloadStylesheets(page, used, prefix) {
  if (used.size === 0) return page;
  let headEnd = -1;
  walkAst(parseHtml(page), (node) => {
    if (node.tagName === 'head' && node.sourceCodeLocation?.endTag) {
      headEnd = node.sourceCodeLocation.endTag.startOffset;
      return false;
    }
  });
  if (headEnd === -1) return page;
  const safePrefix = escapeAttr(prefix);
  const links = [...used]
    .sort()
    .map((name) => `<link rel="preload" as="style" href="${safePrefix}/${name}">`)
    .join('');
  return page.slice(0, headEnd) + links + page.slice(headEnd);
}

/**
 * Flag the document for base.css's FOUC guard.
 *
 * That guard hides ARC elements until they upgrade, which is right for a page
 * whose elements are empty until JS runs and exactly wrong here: a
 * server-rendered element is un-upgraded but *finished*, so the guard would
 * hide the content this exists to produce.
 */
function markServerRendered(page) {
  let htmlNode = null;
  walkAst(parseHtml(page), (node) => {
    if (node.tagName === 'html' && node.sourceCodeLocation?.startTag) {
      htmlNode = node;
      return false;
    }
  });
  if (!htmlNode || hasAttr(htmlNode, 'data-arc-ssr')) return page;
  const openEnd = htmlNode.sourceCodeLocation.startTag.endOffset - 1;
  return `${page.slice(0, openEnd)} data-arc-ssr${page.slice(openEnd)}`;
}

/**
 * Embed the icons this document renders.
 *
 * Without it a server-rendered icon hydrates wrong: the server resolves the
 * glyph and paints it, while the client's first render happens before any
 * dynamic import can finish and returns the empty-slot fallback instead, a
 * different tree from the one hydration is adopting.
 */
function embedIcons(page, iconRegistry) {
  const names = collectIconNames(page, { includeTemplates: true });
  const icons = {};
  for (const name of names) {
    const svg = iconRegistry.getSync(name);
    if (svg) icons[name] = svg;
  }
  if (Object.keys(icons).length === 0) return page;

  // Scope the payload to the active library so client-side library switching
  // (`iconRegistry.use(...)`) is never overridden by stale SSR glyphs.
  const payload = { library: iconRegistry.activeLibraryName(), icons };
  // `<` is escaped so the payload cannot terminate its own script element.
  const json = JSON.stringify(payload).replace(/</g, '\\u003c');
  const tag = `<script type="application/json" id="${ICON_PAYLOAD_ID}">${json}</script>`;

  let bodyEnd = -1;
  walkAst(parseHtml(page), (node) => {
    if (node.tagName === 'body' && node.sourceCodeLocation?.endTag) {
      bodyEnd = node.sourceCodeLocation.endTag.startOffset;
      return false;
    }
  });
  // Slice directly instead of String.prototype.replace so `$&` / `$'` / `$$`
  // inside custom SVG payloads cannot expand or break out of the script tag.
  return bodyEnd !== -1 ? page.slice(0, bodyEnd) + tag + page.slice(bodyEnd) : page + tag;
}

/**
 * Inject the low-priority `@layer arc-defaults` stylesheet before the first
 * `<link rel="stylesheet">` or `<style>` in `<head>` of full HTML documents.
 *
 * Keeping it before every other stylesheet guarantees `@layer arc-defaults` is
 * the earliest cascade layer (below Tailwind v4 / consumer `@layer`s and
 * unlayered `base.css`), while placing it after `<meta charset>` keeps the
 * charset declaration within the HTML5 1024-byte sniff window.
 */
function embedRootDefaults(page, { lift, stylesheets, prefix }) {
  if (!isFullDocument(page) || page.includes('data-arc-defaults')) return page;

  const root = parseHtml(page);
  let headNode = null;
  let headEnd = -1;
  let firstSheetInHead = -1;
  let htmlStart = -1;
  let doctypeEnd = -1;

  walkAst(root, (node) => {
    if (node.nodeName === '#documentType' && node.sourceCodeLocation && doctypeEnd === -1) {
      doctypeEnd = node.sourceCodeLocation.endOffset;
    }
    if (!node.tagName) return;
    if (node.tagName === 'head' && node.sourceCodeLocation?.startTag && !headNode) {
      headNode = node;
      if (node.sourceCodeLocation.endTag) headEnd = node.sourceCodeLocation.endTag.startOffset;
      for (const child of node.childNodes ?? []) {
        if (!child.tagName || !child.sourceCodeLocation?.startTag) continue;
        const isSheetLink =
          child.tagName === 'link' &&
          child.attrs?.some((a) => a.name === 'rel' && /\bstylesheet\b/i.test(a.value));
        if (child.tagName === 'style' || isSheetLink) {
          firstSheetInHead = child.sourceCodeLocation.startTag.startOffset;
          break;
        }
      }
      return false;
    }
    if (node.tagName === 'html' && node.sourceCodeLocation?.startTag && htmlStart === -1) {
      htmlStart = node.sourceCodeLocation.startTag.endOffset;
    }
  });

  let tag;
  if (lift) {
    let name = stylesheets.get(lit.rootDefaultsCSS);
    if (!name) {
      name = `defaults-${hash(lit.rootDefaultsCSS)}.css`;
      stylesheets.set(lit.rootDefaultsCSS, name);
    }
    tag = `<link rel="stylesheet" href="${prefix}/${name}" data-arc-defaults>`;
  } else {
    tag = `<style data-arc-defaults>${lit.rootDefaultsCSS}</style>`;
  }

  if (firstSheetInHead !== -1) {
    return page.slice(0, firstSheetInHead) + tag + page.slice(firstSheetInHead);
  }
  if (headEnd !== -1) return page.slice(0, headEnd) + tag + page.slice(headEnd);
  if (htmlStart !== -1) return page.slice(0, htmlStart) + tag + page.slice(htmlStart);
  if (doctypeEnd !== -1) return page.slice(0, doctypeEnd) + tag + page.slice(doctypeEnd);
  return tag + page;
}

/**
 * The light-DOM styles of the components the page uses (`static
 * documentStyles`, see shared/document-styles.js), into <head>, or at the
 * start of <body> / after <html> / <!doctype> / start of a fragment.
 */
function embedDocumentStyles(page) {
  const registry = globalThis.customElements;
  const root = parseHtml(page);
  const tagSet = new Set();
  let headEnd = -1;
  let bodyStart = -1;
  let htmlStart = -1;
  let doctypeEnd = -1;

  walkAst(
    root,
    (node) => {
      if (node.nodeName === '#documentType' && node.sourceCodeLocation && doctypeEnd === -1) {
        doctypeEnd = node.sourceCodeLocation.endOffset;
      }
      if (!node.tagName) return;
      if (node.tagName.startsWith('arc-')) tagSet.add(node.tagName);
      if (node.tagName === 'head' && node.sourceCodeLocation?.endTag && headEnd === -1) {
        headEnd = node.sourceCodeLocation.endTag.startOffset;
      } else if (node.tagName === 'body' && node.sourceCodeLocation?.startTag && bodyStart === -1) {
        bodyStart = node.sourceCodeLocation.startTag.endOffset;
      } else if (node.tagName === 'html' && node.sourceCodeLocation?.startTag && htmlStart === -1) {
        htmlStart = node.sourceCodeLocation.startTag.endOffset;
      }
    },
    { includeTemplates: true },
  );

  const styles = [...tagSet]
    .sort()
    .map((tag) => [tag, registry.get(tag)?.documentStyles])
    .filter(([, css]) => css)
    .map(([tag, css]) => `<style data-arc-document-styles="${tag}">${css}</style>`)
    .join('');
  if (!styles) return page;

  if (headEnd !== -1) return page.slice(0, headEnd) + styles + page.slice(headEnd);
  if (bodyStart !== -1) return page.slice(0, bodyStart) + styles + page.slice(bodyStart);
  if (htmlStart !== -1) return page.slice(0, htmlStart) + styles + page.slice(htmlStart);
  if (doctypeEnd !== -1) return page.slice(0, doctypeEnd) + styles + page.slice(doctypeEnd);
  return styles + page;
}

/** Stable short name for a stylesheet, without pulling in node:crypto. */
function hash(text) {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ c, 0x85ebca6b);
  }
  return ((h1 >>> 0).toString(36) + (h2 >>> 0).toString(36)).padStart(13, '0');
}
