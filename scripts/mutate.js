#!/usr/bin/env node
/**
 * A small, committed mutation harness.
 *
 * Why not Stryker: it is not installed, no config was ever committed (see
 * test-audit.md), and it has no runner for @web/test-runner — the previous
 * attempt needed a hand-written bridge to push `globalThis.__stryker__
 * .activeMutant` into the browser page, and without that bridge every mutant
 * reports as survived and the suite looks worthless. That trap is documented
 * and real. For a single module with a fast dedicated suite, mutating the
 * source directly and running the suite is simpler, reproducible, and has no
 * silent failure mode: a mutant that does not change behaviour is visible as a
 * survivor rather than as a broken pipeline.
 *
 * **Scores from this tool are not comparable to Stryker's.** The operator set
 * below is deliberate and small; Stryker's is larger, so its score on the same
 * file would be lower. Compare runs of this tool to each other, not to the
 * 67.52% in test-audit.md.
 *
 * Usage:
 *   node scripts/mutate.js --source packages/web-components/src/shared/props.js \
 *                          --tests packages/web-components/test/props.test.js \
 *                          --gate 90
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { argv, exit } from 'node:process';

function arg(name, fallback = null) {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? fallback : argv[i + 1];
}

const SOURCE = arg('source');
const TESTS = arg('tests');
const GATE = Number(arg('gate', '0'));
if (!SOURCE || !TESTS) {
  console.error('usage: mutate.js --source <file> --tests <file> [--gate N]');
  exit(2);
}

/**
 * Operators. Each is [label, pattern, replacement].
 *
 * Chosen so that every mutant is a *behaviour* change a test could reasonably
 * catch. Deliberately excluded: mutating strings used only in thrown messages
 * (a test asserting exact prose is worse than one that does not), and anything
 * inside a comment, which is stripped before matching.
 */
const OPERATORS = [
  ['equality', /===/g, '!=='],
  ['inequality', /!==/g, '==='],
  ['gte', />=/g, '>'],
  ['lte', /<=/g, '<'],
  ['and-to-or', /&&/g, '||'],
  ['or-to-and', /\|\|/g, '&&'],
  ['true-to-false', /\btrue\b/g, 'false'],
  ['false-to-true', /\bfalse\b/g, 'true'],
  ['max-to-min', /Math\.max/g, 'Math.min'],
  ['min-to-max', /Math\.min/g, 'Math.max'],
  ['trunc-to-round', /Math\.trunc/g, 'Math.round'],
  ['negate-not', /!(\(?[A-Za-z_$][\w$.]*)/g, '$1'],
];

const original = readFileSync(SOURCE, 'utf8');

/**
 * Single-pass JS masker: blanks comments, string literals, regex literals, and
 * template-literal static chunks while preserving `${...}` expressions and all
 * character offsets (and newlines).
 */
function maskable(src) {
  const out = [];
  const templateBraceStack = [];
  let i = 0;
  let lastNonWs = '';

  const blank = (text) => text.replace(/[^\n]/g, ' ');
  const canStartRegex = (ch) =>
    !ch || '([{=,:;!?&|+-*%^~<>'.includes(ch);

  while (i < src.length) {
    const ch = src[i];
    const next = src[i + 1];

    // Block comment
    if (ch === '/' && next === '*') {
      const end = src.indexOf('*/', i + 2);
      const stop = end === -1 ? src.length : end + 2;
      out.push(blank(src.slice(i, stop)));
      i = stop;
      continue;
    }
    // Line comment
    if (ch === '/' && next === '/') {
      const end = src.indexOf('\n', i);
      const stop = end === -1 ? src.length : end;
      out.push(' '.repeat(stop - i));
      i = stop;
      continue;
    }
    // Single or double quoted string
    if (ch === "'" || ch === '"') {
      let j = i + 1;
      while (j < src.length && src[j] !== ch) {
        if (src[j] === '\\') j += 2;
        else j += 1;
      }
      const stop = j < src.length ? j + 1 : src.length;
      out.push(blank(src.slice(i, stop)));
      lastNonWs = ch;
      i = stop;
      continue;
    }
    // Template literal (blank static text, keep `${...}` code live)
    if (ch === '`') {
      out.push(' ');
      i += 1;
      while (i < src.length) {
        if (src[i] === '\\') {
          out.push(blank(src.slice(i, Math.min(i + 2, src.length))));
          i += 2;
        } else if (src[i] === '`') {
          out.push(' ');
          lastNonWs = '`';
          i += 1;
          break;
        } else if (src[i] === '$' && src[i + 1] === '{') {
          out.push('  ');
          templateBraceStack.push(0);
          lastNonWs = '{';
          i += 2;
          break;
        } else {
          out.push(src[i] === '\n' ? '\n' : ' ');
          i += 1;
        }
      }
      continue;
    }
    // Returning from a template `${...}` back into template static text
    if (ch === '}' && templateBraceStack.length > 0 && templateBraceStack[templateBraceStack.length - 1] === 0) {
      templateBraceStack.pop();
      out.push(' ');
      i += 1;
      while (i < src.length) {
        if (src[i] === '\\') {
          out.push(blank(src.slice(i, Math.min(i + 2, src.length))));
          i += 2;
        } else if (src[i] === '`') {
          out.push(' ');
          lastNonWs = '`';
          i += 1;
          break;
        } else if (src[i] === '$' && src[i + 1] === '{') {
          out.push('  ');
          templateBraceStack.push(0);
          lastNonWs = '{';
          i += 2;
          break;
        } else {
          out.push(src[i] === '\n' ? '\n' : ' ');
          i += 1;
        }
      }
      continue;
    }
    // Regex literal
    if (ch === '/' && canStartRegex(lastNonWs)) {
      let j = i + 1;
      let inClass = false;
      let closed = false;
      while (j < src.length && src[j] !== '\n') {
        if (src[j] === '\\') {
          j += 2;
          continue;
        }
        if (src[j] === '[') inClass = true;
        else if (src[j] === ']') inClass = false;
        else if (src[j] === '/' && !inClass) {
          j += 1;
          while (j < src.length && /[a-z]/i.test(src[j])) j += 1;
          closed = true;
          break;
        }
        j += 1;
      }
      if (closed) {
        out.push(blank(src.slice(i, j)));
        lastNonWs = '/';
        i = j;
        continue;
      }
    }

    if (templateBraceStack.length > 0) {
      if (ch === '{') templateBraceStack[templateBraceStack.length - 1] += 1;
      else if (ch === '}') templateBraceStack[templateBraceStack.length - 1] -= 1;
    }
    out.push(ch);
    if (!/\s/.test(ch)) lastNonWs = ch;
    i += 1;
  }
  return out.join('');
}

const masked = maskable(original);
const lineOf = (index) => original.slice(0, index).split('\n').length;

const mutants = [];
for (const [label, pattern, replacement] of OPERATORS) {
  for (const m of masked.matchAll(pattern)) {
    const start = m.index;
    const end = start + m[0].length;
    // Rebuild the replacement against the real source, so $1 captures work.
    const replaced = original.slice(start, end).replace(new RegExp(pattern.source), replacement);
    if (replaced === original.slice(start, end)) continue;
    mutants.push({
      label,
      line: lineOf(start),
      from: original.slice(start, end),
      to: replaced,
      source: original.slice(0, start) + replaced + original.slice(end),
    });
  }
}

console.log(`${mutants.length} mutants in ${SOURCE}\n`);

let killed = 0;
const survivors = [];

const restore = () => writeFileSync(SOURCE, original);
for (const [sig, code] of [
  ['SIGINT', 130],
  ['SIGTERM', 143],
  ['SIGHUP', 129],
]) {
  process.on(sig, () => {
    restore();
    exit(code);
  });
}

const RUNNER_ERROR_RE =
  /browserType\.launch|Executable doesn't exist|Cannot find module|Error while starting|ERR_MODULE_NOT_FOUND|ECONNREFUSED/;

const WTR_BIN = resolve('node_modules/.bin/web-test-runner');

function runSuite() {
  if (existsSync(WTR_BIN)) {
    execFileSync(WTR_BIN, ['--files', TESTS], {
      stdio: 'pipe',
      encoding: 'utf-8',
    });
  } else {
    execFileSync('npx', ['web-test-runner', '--files', TESTS], {
      stdio: 'pipe',
      encoding: 'utf-8',
    });
  }
}

// Baseline check: if the unmutated suite cannot run or already fails, every
// mutant would look "killed" and falsely report 100%.
try {
  runSuite();
} catch (err) {
  const detail = `${err.stdout ?? ''}${err.stderr ?? ''}`.trim() || err.message;
  console.error(`Baseline test run failed before mutation — aborting.\n${detail}`);
  exit(2);
}

try {
  for (const [i, mutant] of mutants.entries()) {
    writeFileSync(SOURCE, mutant.source);
    let died = false;
    try {
      runSuite();
    } catch (err) {
      const out = `${err.stdout ?? ''}${err.stderr ?? ''}`;
      if (err.code === 'ENOENT' || RUNNER_ERROR_RE.test(out)) {
        throw new Error(`Runner error while testing mutant ${i + 1}:\n${out.trim() || err.message}`);
      }
      died = true;
    }
    if (died) killed += 1;
    else survivors.push(mutant);

    const tag = died ? '·' : 'S';
    process.stdout.write(tag);
    if ((i + 1) % 50 === 0) process.stdout.write(` ${i + 1}\n`);
  }
} finally {
  restore();
}

const score = mutants.length ? (killed / mutants.length) * 100 : 0;
console.log(`\n\nkilled ${killed}/${mutants.length} — ${score.toFixed(2)}%\n`);

if (survivors.length) {
  console.log('survivors:');
  for (const s of survivors) {
    console.log(`  ${SOURCE}:${s.line}  ${s.label}: ${s.from.trim()} -> ${s.to.trim()}`);
  }
}

if (GATE && score < GATE) {
  console.error(`\ngate not met: ${score.toFixed(2)}% < ${GATE}%`);
  exit(1);
}
