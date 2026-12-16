import fs from 'node:fs';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import arcDsd from './integrations/arc-dsd.mjs';
import arcLoaders from './integrations/arc-loaders.mjs';
import searchIndex from './integrations/search-index.mjs';

// Tombstone pages stay live for old bookmarks/links, but are marked
// `noindex, follow` and excluded from the sitemap so removed names (Modal,
// Table, Snackbar, …) don't dilute index quality or compete with replacements.
const removedSlugs = new Set(
  [...fs.readFileSync(new URL('./src/data/removed.ts', import.meta.url), 'utf-8').matchAll(/slug:\s*'([^']+)'/g)].map(
    (m) => m[1],
  ),
);

export default defineConfig({
  site: 'https://arcui.dev',
  // Astro 7 defaults compressHTML to "jsx", which deletes newlines and
  // indentation immediately before/after tags (JSX rules) instead of collapsing
  // them to a space (HTML rules), gluing multiline prose directly onto inline
  // <a>, <code>, <strong>, and <em> elements. Use standard HTML compression.
  compressHTML: true,
  markdown: {
    // The releases collection is hand-written prose; keep quotes/apostrophes
    // exactly as typed rather than SmartyPants-curling them.
    smartypants: false,
  },
  integrations: [
    arcDsd(),
    // After arc-dsd, deliberately. The DSD pass rewrites every page, and
    // indexing the pre-rewrite HTML would index markup that is not what ships.
    searchIndex(),
    sitemap({
      // /docs/ is a redirect stub — keep it out of the index. /dev/ is empty
      // right now; the guard stays so the next throwaway eyeballing page is
      // excluded by existing, rather than by someone remembering this.
      filter: (page) => {
        if (
          page === 'https://arcui.dev/docs/' ||
          page.includes('/dev/') ||
          // The synthesizer moved to /synth; this path is a noindex redirect stub
          // kept for old links, and listing it would compete with the real page.
          page.startsWith('https://arcui.dev/docs/theme-synthesizer')
        ) {
          return false;
        }
        const compMatch = page.match(/^https:\/\/arcui\.dev\/docs\/components\/([^/]+)\/?$/);
        if (compMatch && removedSlugs.has(compMatch[1])) return false;
        return true;
      },
      // Emit slash-less URLs to match canonical tags and internal links
      // (the CDN serves both forms; these tags pick the canonical one).
      serialize: (item) =>
        item.url === 'https://arcui.dev/' ? item : { ...item, url: item.url.replace(/\/$/, '') },
    }),
  ],
  vite: {
    plugins: [arcLoaders()],
    build: {
      rollupOptions: {
        output: {
          // Force Lit's hydration support into a chunk of its own.
          //
          // It has to evaluate before any component class is defined, and
          // importing it first does not achieve that on its own: the module is
          // small, so Rollup inlines it into the entry chunk, while the
          // components stay separate chunks — and a chunk's cross-chunk imports
          // are hoisted above its own inlined code. The hook was therefore
          // assigned after all 185 components had already been defined.
          //
          // As its own chunk it becomes a cross-chunk import too, and those keep
          // their source order relative to each other. Splitting it into a
          // second <script> does not work either: Astro does not preserve the
          // order of sibling script blocks.
          manualChunks(id) {
            if (
              id.includes('ssr-client') ||
              id.endsWith('arc-ui/src/hydrate.js') ||
              id.endsWith('web-components/src/hydrate.js')
            ) {
              return 'arc-hydrate';
            }
          },
        },
      },
    },
    ssr: {
      // lit and its packages are deliberately absent. They were here from the
      // first commit with no recorded reason, and bundling them gives Astro's
      // server chunk a second copy of Lit — including a second custom-element
      // registry, which is what made @astrojs/lit unable to find any ARC
      // element. The site builds and audits identically without them.
      noExternal: ['@arclux/arc-ui', '@arclux/brand', 'shiki', '@shikijs/core', '@shikijs/engine-javascript', '@shikijs/engine-oniguruma', '@shikijs/types', '@shikijs/vscode-textmate'],
    },
  },
});
