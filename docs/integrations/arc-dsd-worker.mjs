/**
 * Worker thread for docs/integrations/arc-dsd.mjs.
 *
 * Each worker registers the Lit SSR shim, ARC components, and Phosphor icon
 * resolver once, then renders its assigned slice of built HTML files and
 * returns the content-hashed stylesheets map for the main thread to deduplicate
 * and write to `_arc/`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';
import { renderDeclarativeShadowDOM } from '@arclux/arc-ui/ssr';
import '@arclux/arc-ui-icons/phosphor';

const { files, distDir, lift, sheetDir } = workerData;

const stylesheets = new Map();
const failures = [];
let rendered = 0;
let roots = 0;
let deferred = 0;
let before = 0;
let after = 0;

for (const file of files) {
  const source = fs.readFileSync(file, 'utf-8');
  let result;
  try {
    result = await renderDeclarativeShadowDOM(source, {
      lift,
      stylesheetPath: `/${sheetDir}`,
      stylesheets,
    });
  } catch (error) {
    failures.push({
      file: path.relative(distDir, file),
      message: error?.message ?? String(error),
    });
    continue;
  }

  roots += result.roots;
  deferred += result.deferred;
  before += source.length;
  after += result.html.length;
  rendered++;
  fs.writeFileSync(file, result.html);
}

parentPort.postMessage({
  rendered,
  roots,
  deferred,
  before,
  after,
  stylesheets: [...stylesheets.entries()],
  failures,
});
