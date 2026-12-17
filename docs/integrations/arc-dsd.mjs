/**
 * Astro integration around `@arclux/arc-ui/ssr`.
 *
 * All the work lives in the library — this walks the built HTML files, hands
 * each one to `renderDeclarativeShadowDOM` across a pool of Node worker
 * threads, and writes back the result plus the deduplicated stylesheets.
 *
 * ## Why a build pass and not @astrojs/lit
 *
 * Astro only routes *imported components* through a renderer. Raw `<arc-button>`
 * in a template is passed through as unknown HTML, and this site emits the large
 * majority of its component markup as HTML strings from `src/data/**` — which no
 * Astro renderer can ever see.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';

/** Where the shared stylesheets are written, relative to the site root. */
const SHEET_DIR = '_arc';
const WORKER_URL = new URL('./arc-dsd-worker.mjs', import.meta.url);

/**
 * `ARC_DSD=0 pnpm build` skips the pass; `ARC_DSD_LIFT=0` keeps the shadow
 * stylesheets inline; `ARC_DSD_WORKERS=N` overrides the worker pool size.
 */
export default function arcDsd({
  enabled = process.env.ARC_DSD !== '0',
  lift = process.env.ARC_DSD_LIFT !== '0',
} = {}) {
  return {
    name: 'arc-dsd',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        if (!enabled) return logger.info('skipped (disabled)');

        const t0 = performance.now();
        const distDir = fileURLToPath(dir);
        const candidates = htmlFiles(distDir).filter((file) =>
          fs.readFileSync(file, 'utf-8').includes('<arc-'),
        );

        const envWorkers = Number(process.env.ARC_DSD_WORKERS);
        const maxWorkers =
          Number.isFinite(envWorkers) && envWorkers >= 1
            ? Math.floor(envWorkers)
            : Math.min(os.availableParallelism(), 8);
        const workerCount = Math.max(1, Math.min(maxWorkers, Math.ceil(candidates.length / 8)));

        const stylesheets = new Map();
        const failures = [];
        let rendered = 0;
        let roots = 0;
        let deferred = 0;
        let before = 0;
        let after = 0;

        if (workerCount === 1) {
          const { renderDeclarativeShadowDOM } = await import('@arclux/arc-ui/ssr');
          await import('@arclux/arc-ui-icons/phosphor');
          for (const file of candidates) {
            const source = fs.readFileSync(file, 'utf-8');
            let result;
            try {
              result = await renderDeclarativeShadowDOM(source, {
                lift,
                stylesheetPath: `/${SHEET_DIR}`,
                stylesheets,
              });
            } catch (error) {
              failures.push({ file: path.relative(distDir, file), message: error?.message ?? String(error) });
              continue;
            }
            roots += result.roots;
            deferred += result.deferred;
            before += source.length;
            after += result.html.length;
            rendered++;
            fs.writeFileSync(file, result.html);
          }
        } else {
          // Round-robin distribution spreads heavy pages evenly across workers.
          const buckets = Array.from({ length: workerCount }, () => []);
          candidates.forEach((file, i) => buckets[i % workerCount].push(file));

          const results = await Promise.all(
            buckets
              .filter((b) => b.length > 0)
              .map(
                (files) =>
                  new Promise((resolve, reject) => {
                    const worker = new Worker(WORKER_URL, {
                      workerData: { files, distDir, lift, sheetDir: SHEET_DIR },
                    });
                    let settled = false;
                    worker.once('message', (msg) => {
                      settled = true;
                      resolve(msg);
                    });
                    worker.once('error', (err) => {
                      settled = true;
                      reject(err);
                    });
                    worker.once('exit', (code) => {
                      if (!settled && code !== 0) {
                        reject(new Error(`arc-dsd worker exited with code ${code}`));
                      }
                    });
                  }),
              ),
          );

          for (const r of results) {
            rendered += r.rendered;
            roots += r.roots;
            deferred += r.deferred;
            before += r.before;
            after += r.after;
            for (const [css, name] of r.stylesheets) stylesheets.set(css, name);
            failures.push(...r.failures);
          }
        }

        const sheetDir = path.join(distDir, SHEET_DIR);
        fs.mkdirSync(sheetDir, { recursive: true });
        let sheetBytes = 0;
        for (const [css, name] of stylesheets) {
          fs.writeFileSync(path.join(sheetDir, name), css);
          sheetBytes += css.length;
        }

        const kb = (n) => `${(n / 1024).toFixed(0)}K`;
        const sec = ((performance.now() - t0) / 1000).toFixed(1);
        logger.info(
          `${rendered} pages, ${roots} shadow roots; ${deferred} closed overlays deferred (${workerCount} workers, ${sec}s)`,
        );
        logger.info(
          `html ${kb(before)} -> ${kb(after)}; ` +
            `${stylesheets.size} shared stylesheets, ${kb(sheetBytes)} total`,
        );

        if (failures.length > 0) {
          for (const { file, message } of failures) {
            logger.error(`${file}: ${message}`);
          }
          throw new Error(
            `arc-dsd: ${failures.length} page(s) failed to server-render. ` +
              'A component that throws here would have shipped as an empty tag.',
          );
        }
      },
    },
  };
}

function htmlFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...htmlFiles(full));
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}
