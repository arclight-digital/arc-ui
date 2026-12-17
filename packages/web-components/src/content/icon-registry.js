/**
 * The icon registry: what a name resolves to, and who decides.
 *
 * ── What changed in v4 (V4-PLAN 4.7) ──
 *
 * This module used to reach for `../icons/phosphor/_resolver.js` by relative
 * path, which is the line that kept 3,408 generated icon modules inside the core
 * package. Now libraries register themselves:
 *
 *     import '@arclux/arc-ui-icons/phosphor';
 *
 * and a custom library arrives through the exact same door.
 */

import { builtinIcons } from './icon-builtins.js';

/** Hand-registered custom icons (always highest precedence). */
const _custom = new Map();

/**
 * SSR-inlined icons from `<script type="application/json" id="arc-icon-payload">`.
 * Kept separate from `_custom` so switching libraries via `use()` /
 * `<arc-icon-library>` is not permanently shadowed by the SSR snapshot.
 */
const _inlineIcons = new Map();
let _inlineLibrary = null;

/** Active library name, or null when nothing has been selected yet. */
let _libraryName = null;

/** Registered libraries: name → { icons, aliases }. See `register()`. */
const _libraries = new Map();

/**
 * Icons already resolved through `get()`, keyed by `${library}:${name}` so that
 * switching libraries cannot serve the wrong glyph.
 */
const _resolved = new Map();

/** Mounted `<arc-icon>` subscribers notified when library/custom state changes. */
const _listeners = new Set();

function notifyListeners() {
  for (const listener of _listeners) {
    try {
      listener();
    } catch {
      // One failing listener must not prevent other icons from updating.
    }
  }
}

const ICON_PAYLOAD_ID = 'arc-icon-payload';
let _payloadNode = null;
/** Optional per-request resolver (set by ssr.js via AsyncLocalStorage). */
let _libraryResolver = null;

function currentLibraryName() {
  const scoped = _libraryResolver?.();
  return scoped !== undefined ? scoped : _libraryName;
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function readInlinePayload() {
  if (typeof document === 'undefined') return;
  const el = document.querySelector(`script#${ICON_PAYLOAD_ID}[type="application/json"]`);
  if (!el || el === _payloadNode) return;
  _payloadNode = el;
  _inlineIcons.clear();
  _inlineLibrary = null;
  try {
    const parsed = JSON.parse(el.textContent ?? '');
    if (!isPlainObject(parsed)) return;
    // Support both `{ library, icons }` (scoped) and flat `{ name: svg }` (legacy).
    let entries = parsed;
    if (
      isPlainObject(parsed.icons) &&
      (typeof parsed.library === 'string' || parsed.library === null)
    ) {
      _inlineLibrary = parsed.library;
      entries = parsed.icons;
    }
    for (const [name, svg] of Object.entries(entries)) {
      if (typeof svg === 'string') {
        _inlineIcons.set(name, svg);
        if (_inlineLibrary) {
          const key = `${_inlineLibrary}:${name}`;
          if (!_resolved.has(key)) _resolved.set(key, svg);
        }
      }
    }
  } catch {
    // A malformed payload should cost the icons their fast path, nothing more.
  }
}

function inlineFallbackFor(name) {
  // Use SSR-inlined icons when:
  // - no library has been selected on the client yet (`lib === null`), or
  // - the active library matches the one that produced the payload, or
  // - the page declares `<arc-icon-library name="...">` matching the payload
  //   and that custom element has not upgraded yet (prevents hydration mismatch
  //   when `<arc-icon>` upgrades before `<arc-icon-library>`).
  // Never leak a scoped payload when the consumer explicitly called `use()`
  // for a different (or unregistered) library.
  if (!_inlineIcons.has(name)) return null;
  const lib = currentLibraryName();
  if (lib === null) return _inlineIcons.get(name) ?? null;
  if (_inlineLibrary !== null && lib === _inlineLibrary) {
    return _inlineIcons.get(name) ?? null;
  }
  if (
    _inlineLibrary !== null &&
    typeof document !== 'undefined' &&
    typeof customElements !== 'undefined' &&
    !customElements.get('arc-icon-library')
  ) {
    const declared = document.querySelector('arc-icon-library[name]')?.getAttribute('name')?.trim();
    if (declared && declared === _inlineLibrary) {
      return _inlineIcons.get(name) ?? null;
    }
  }
  return null;
}

const _warnedLibraries = new Set();
function warnNoLibrary(library, icon) {
  const key = library ?? '';
  if (_warnedLibraries.has(key)) return;
  _warnedLibraries.add(key);
  const registered = [..._libraries.keys()];
  const custom = _custom.size;
  const missed = icon ? `"${icon}"` : 'a named icon';

  const problem = library
    ? `[arc-ui] Icon library "${library}" is not registered, so ${missed} renders as an empty slot.`
    : custom
      ? `[arc-ui] ${missed} is not in the custom icon map and no icon library is selected, so it renders as an empty slot.` +
        ` ${custom} icon${custom === 1 ? '' : 's'} registered by hand resolve normally; this is the first name that did not.`
      : `[arc-ui] No icon library is selected, so ${missed} — and every other named icon — renders as an empty slot.` +
        " (ARC's own close, chevron and edit glyphs are built in and still draw.)";

  const fix = registered.length
    ? ` Registered: ${registered.join(', ')}. Select one with iconRegistry.use("${registered[0]}").`
    : custom
      ? ` Register it with iconRegistry.register(), or install a pack:\n` +
        '    npm i @arclux/arc-ui-icons\n' +
        "    import '@arclux/arc-ui-icons/phosphor';"
      : ' Icon packs moved out of @arclux/arc-ui in v4:\n' +
        '    npm i @arclux/arc-ui-icons\n' +
        "    import '@arclux/arc-ui-icons/phosphor';\n" +
        '  See https://github.com/arclight-digital/arc-ui/blob/main/MIGRATION.md' +
        ' — "Icons moved to @arclux/arc-ui-icons".';

  console.warn(problem + fix);
}

function registeredLibrary() {
  const lib = currentLibraryName();
  return lib === null ? null : (_libraries.get(lib) ?? null);
}

function activeLibrary(icon) {
  const entry = registeredLibrary();
  if (!entry) warnNoLibrary(currentLibraryName(), icon);
  return entry;
}

function libraryEntryFor(library, name) {
  if (!library) return undefined;
  const aliased = Object.hasOwn(library.aliases, name) ? library.aliases[name] : name;
  if (Object.hasOwn(library.icons, aliased)) return library.icons[aliased];
  if (aliased !== name && Object.hasOwn(library.icons, name)) return library.icons[name];
  return undefined;
}

function builtinFor(name, library = registeredLibrary()) {
  if (!Object.hasOwn(builtinIcons, name)) return null;
  if (library && libraryEntryFor(library, name)) return null;
  return builtinIcons[name];
}

export const iconRegistry = {
  /**
   * Register an icon library under a name.
   *
   * @param {string} name - What `use()` and `<arc-icon-library>` will call it.
   * @param {{ icons: Record<string, string | (() => Promise<{ default: string }>)>, aliases?: Record<string, string> }} library
   * @returns {void}
   */
  register(name, library) {
    if (typeof name !== 'string' || !name) {
      throw new Error('iconRegistry.register: a library needs a name.');
    }
    if (!library?.icons || typeof library.icons !== 'object') {
      throw new Error(
        `iconRegistry.register("${name}"): expected { icons } mapping icon names to SVG ` +
          'sources or to functions that import them.',
      );
    }
    _libraries.set(name, { icons: library.icons, aliases: library.aliases ?? {} });
    const prefix = `${name}:`;
    for (const key of _resolved.keys()) {
      if (key.startsWith(prefix)) _resolved.delete(key);
    }
    if (_libraryName === null) _libraryName = name;
    notifyListeners();
  },

  /**
   * Names of every registered library, in registration order.
   * @returns {string[]}
   */
  libraries() {
    return [..._libraries.keys()];
  },

  /**
   * Active library name, or null when none is selected.
   * @returns {string | null}
   */
  activeLibraryName() {
    return currentLibraryName();
  },

  /**
   * @internal Allow SSR to scope `<arc-icon-library>` per request without
   * mutating process-global state across concurrent renders.
   * @param {(() => string | null | undefined) | null} fn
   * @returns {void}
   */
  _setLibraryResolver(fn) {
    _libraryResolver = typeof fn === 'function' ? fn : null;
  },

  /**
   * Whether the active library is registered.
   * @returns {boolean}
   */
  hasLibrary() {
    const lib = currentLibraryName();
    return lib !== null && _libraries.has(lib);
  },

  /**
   * Select which registered library names resolve against.
   *
   * @param {string} library
   * @returns {void}
   */
  use(library) {
    if (typeof library !== 'string' || !library) {
      throw new Error('iconRegistry.use: expected a library name.');
    }
    const changed = _libraryName !== library;
    _libraryName = library;
    if (changed) notifyListeners();
  },

  /**
   * Subscribe to registry changes (`use()`, `register()`, `set()`).
   * Returns an unsubscribe function.
   *
   * @param {() => void} listener
   * @returns {() => void}
   */
  subscribe(listener) {
    _listeners.add(listener);
    return () => {
      _listeners.delete(listener);
    };
  },

  /**
   * Register additional custom icons (merged on top of the active library).
   *
   * @param {Record<string, string>} icons
   * @returns {void}
   */
  set(icons) {
    if (!isPlainObject(icons)) return;
    let changed = false;
    for (const [key, val] of Object.entries(icons)) {
      if (typeof val !== 'string') continue;
      const kebab = key
        .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
        .replace(/([a-z])([A-Z])/g, '$1-$2')
        .toLowerCase();
      _custom.set(kebab, val);
      changed = true;
    }
    if (changed) notifyListeners();
  },

  /**
   * Look up an icon by kebab-case name.
   *
   * @param {string} name
   * @returns {Promise<string | null>}
   */
  async get(name) {
    if (!name || typeof name !== 'string') return null;
    readInlinePayload();
    // 1. Custom icons first (registered by hand).
    if (_custom.has(name)) return _custom.get(name) ?? null;
    // 2. Active library (or SSR inline payload when matching / no library).
    const inline = inlineFallbackFor(name);
    if (inline && !registeredLibrary()) return inline;
    // 3. Built-in chrome glyph when no active library overrides it.
    const builtin = builtinFor(name);
    if (builtin) return builtin;
    // 4. Active library entry (capturing targetLib before await to avoid cache poisoning).
    const targetLib = currentLibraryName();
    const library = activeLibrary(name);
    if (!library) return inline;
    const cacheKey = `${targetLib}:${name}`;
    const cached = _resolved.get(cacheKey);
    if (cached !== undefined) return cached;
    try {
      const entry = libraryEntryFor(library, name);
      if (!entry) return inline;
      const svg = typeof entry === 'function' ? (await entry()).default : entry;
      if (typeof svg !== 'string') return null;
      _resolved.set(cacheKey, svg);
      return svg;
    } catch {
      return null;
    }
  },

  /**
   * Look up an icon without awaiting: the source string if it is already in
   * memory, otherwise null.
   *
   * @param {string} name
   * @returns {string | null}
   */
  getSync(name) {
    if (!name || typeof name !== 'string') return null;
    readInlinePayload();
    if (_custom.has(name)) return _custom.get(name) ?? null;
    const libName = currentLibraryName();
    const cacheKey = `${libName}:${name}`;
    const cached = _resolved.get(cacheKey);
    if (cached !== undefined) return cached;
    const lib = registeredLibrary();
    const entry = libraryEntryFor(lib, name);
    if (typeof entry === 'string') {
      _resolved.set(cacheKey, entry);
      return entry;
    }
    const inline = inlineFallbackFor(name);
    if (inline) return inline;
    return builtinFor(name, lib);
  },

  /**
   * Resolve icons into the synchronous cache, for rendering that cannot await.
   *
   * @param {Iterable<string>} names
   * @returns {Promise<void>}
   */
  async preload(names) {
    await Promise.all([...new Set(names)].filter(Boolean).map((name) => this.get(name)));
  },

  /**
   * List all icon names in a library (defaults to active).
   *
   * @param {string} [library]
   * @returns {Promise<string[]>}
   */
  async list(library) {
    const name = library ?? currentLibraryName();
    const entry = name === null ? null : _libraries.get(name);
    if (!entry) {
      warnNoLibrary(name);
      return [..._custom.keys()];
    }
    return [..._custom.keys(), ...Object.keys(entry.icons)];
  },
};
