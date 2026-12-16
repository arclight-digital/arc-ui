/**
 * Vite plugin providing `virtual:arc-loaders`: a per-tag lazy loader map for
 * every custom element exported by `@arclux/arc-ui`.
 *
 * Derived directly from `packages/web-components/package.json` `exports` so it
 * can never drift from the published subpaths, and emitted with exact
 * `@arclux/arc-ui/<slug>` specifiers so Rollup shares the same module graph as
 * the synchronous critical-shell imports in BaseLayout.astro.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const VIRTUAL_ID = 'virtual:arc-loaders';
const RESOLVED_ID = '\0' + VIRTUAL_ID;

const PKG_JSON = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../packages/web-components/package.json',
);

export default function arcLoaders() {
  return {
    name: 'arc-loaders',
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
    },
    load(id) {
      if (id !== RESOLVED_ID) return;
      const pkg = JSON.parse(fs.readFileSync(PKG_JSON, 'utf-8'));
      const lines = [];
      for (const [subpath, target] of Object.entries(pkg.exports ?? {})) {
        if (!subpath.startsWith('./') || typeof target !== 'object' || !target) continue;
        if (typeof target.default !== 'string' || !target.default.endsWith('.register.js')) continue;
        const slug = subpath.slice(2);
        lines.push(`  'arc-${slug}': () => import('@arclux/arc-ui/${slug}'),`);
      }
      return `export const ARC_LOADERS = {\n${lines.join('\n')}\n};\n`;
    },
  };
}
