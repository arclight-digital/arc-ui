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
export declare const iconRegistry: {
    /**
     * Register an icon library under a name.
     *
     * @param {string} name - What `use()` and `<arc-icon-library>` will call it.
     * @param {{ icons: Record<string, string | (() => Promise<{ default: string }>)>, aliases?: Record<string, string> }} library
     * @returns {void}
     */
    register(name: string, library: {
        icons: Record<string, string | (() => Promise<{
            default: string;
        }>)>;
        aliases?: Record<string, string>;
    }): void;
    /**
     * Names of every registered library, in registration order.
     * @returns {string[]}
     */
    libraries(): string[];
    /**
     * Active library name, or null when none is selected.
     * @returns {string | null}
     */
    activeLibraryName(): string | null;
    /**
     * @internal Allow SSR to scope `<arc-icon-library>` per request without
     * mutating process-global state across concurrent renders.
     * @param {(() => string | null | undefined) | null} fn
     * @returns {void}
     */
    _setLibraryResolver(fn: (() => string | null | undefined) | null): void;
    /**
     * Whether the active library is registered.
     * @returns {boolean}
     */
    hasLibrary(): boolean;
    /**
     * Select which registered library names resolve against.
     *
     * @param {string} library
     * @returns {void}
     */
    use(library: string): void;
    /**
     * Subscribe to registry changes (`use()`, `register()`, `set()`).
     * Returns an unsubscribe function.
     *
     * @param {() => void} listener
     * @returns {() => void}
     */
    subscribe(listener: () => void): () => void;
    /**
     * Register additional custom icons (merged on top of the active library).
     *
     * @param {Record<string, string>} icons
     * @returns {void}
     */
    set(icons: Record<string, string>): void;
    /**
     * Look up an icon by kebab-case name.
     *
     * @param {string} name
     * @returns {Promise<string | null>}
     */
    get(name: string): Promise<string | null>;
    /**
     * Look up an icon without awaiting: the source string if it is already in
     * memory, otherwise null.
     *
     * @param {string} name
     * @returns {string | null}
     */
    getSync(name: string): string | null;
    /**
     * Resolve icons into the synchronous cache, for rendering that cannot await.
     *
     * @param {Iterable<string>} names
     * @returns {Promise<void>}
     */
    preload(names: Iterable<string>): Promise<void>;
    /**
     * List all icon names in a library (defaults to active).
     *
     * @param {string} [library]
     * @returns {Promise<string[]>}
     */
    list(library?: string): Promise<string[]>;
};
