#!/usr/bin/env node
/**
 * check-dead-props.js
 *
 * Every public prop is read by something.
 *
 * `arc-sidebar.width` was declared, defaulted to '280px' and read by nothing
 * (finding #92). The 280px a consumer saw came from somewhere else, so the prop
 * looked like it worked right up until someone passed a different value. Tests
 * are written from the implementation, so a prop nothing reads gets no test:
 * delete its `@prop` line and nothing fails. test-frame §4.1 ranked this the
 * highest-value guard left unbuilt; this is it.
 *
 * A prop counts as read when any of these holds:
 *
 * - its own component, or a class it extends, reads `this.<name>` anywhere
 *   other than as an assignment target, or destructures it from `this`;
 * - a CSS rule in the component selects on its attribute (`:host([size="sm"])`);
 * - a shared mixin reads it (FormControlMixin reads `name`, `disabled` and more);
 * - any other source file reads `.<name>` on something other than `this`, which
 *   is how a parent reads a data-child's props (arc-dropdown-menu reading
 *   `child.shortcut`).
 *
 * The last test is deliberately loose. It lets a real dead prop through when an
 * unrelated file happens to read a same-named property. That is the right
 * direction for this check to be wrong in: a false finding teaches people to
 * waive, and a waiver list that grows is a check nobody reads.
 *
 * The constructor is excluded from reads, and so is the `static properties`
 * block, because a default and a declaration are not uses.
 *
 * Run via: pnpm check dead-props (and as part of pnpm generate)
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { run, balanced, withoutComments, baseComponentSource } from '../lib/source-walker.js';
import { SRC_DIR } from '../lib/component-tags.js';

/**
 * Props read by a path this check cannot see. Each needs its reason; delete
 * an entry the moment its prop gains a visible read.
 */
const WAIVERS = {
  'arc-popover.trigger':
    'deprecated in 4.6: documented as reserved for future trigger modes and never read. ' +
    'Removing a public prop is a major change, so it has no effect until v5 removes it; ' +
    'the dev module warns when it is set',
};

/** Every source file under src, comment-blanked, keyed by path. */
function allSources() {
  const out = new Map();
  const walk = (dir) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (f.endsWith('.js') && !f.endsWith('.register.js')) {
        const raw = readFileSync(p, 'utf-8');
        out.set(p, { raw, code: withoutComments(raw) });
      }
    }
  };
  walk(SRC_DIR);
  return out;
}
const SOURCES = allSources();

/** Strip `css\`...\`` template bodies so CSS class selectors like `.card.open` do not look like JS property reads. */
function stripCssTemplates(code) {
  let out = '';
  let i = 0;
  const opener = /\bcss`/g;
  let m;
  while ((m = opener.exec(code))) {
    const start = m.index + m[0].length;
    out += code.slice(i, start);
    let j = start;
    while (j < code.length) {
      if (code[j] === '\\') j += 2;
      else if (code[j] === '$' && code[j + 1] === '{') {
        const inner = balanced(code, j + 1, '{', '}');
        j = inner ? inner.end + 1 : code.length;
      } else if (code[j] === '`') {
        break;
      } else {
        j += 1;
      }
    }
    out += ' '.repeat(Math.max(0, j - start));
    i = j;
    opener.lastIndex = j + 1;
  }
  out += code.slice(i);
  return out;
}

/** Mixins every component may pull reads from. */
const MIXIN_CODE = ['shared/form-control-mixin.js']
  .map((f) => SOURCES.get(resolve(SRC_DIR, f))?.code ?? '')
  .join('\n');

/** The code a component's own reads may appear in: minus `static properties`.
 *  `constructor()` is kept intact because `readsThis()` already excludes
 *  `this.<prop> = ...` default assignments while preserving genuine reads inside
 *  controller callbacks (`observeIntersect`, `PositionController`, `listen`). */
function readableCode(code) {
  let out = code;
  const from = out.indexOf('static properties');
  if (from !== -1) {
    const block = balanced(out, from);
    if (block) {
      out =
        out.slice(0, block.start) +
        ' '.repeat(block.end - block.start + 1) +
        out.slice(block.end + 1);
    }
  }
  return out;
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function readsThis(code, name) {
  // `this.name` not followed by an assignment (`=` but not `==`/`===`/`=>`).
  const re = new RegExp(
    `this\\.${escape(name)}\\b(?!\\s*(?:[-+*/%&|^]|\\?\\?|\\|\\||&&)?=(?!=|>))`,
  );
  if (re.test(code)) return true;
  // `const { a, name, b } = this`
  for (const m of code.matchAll(/\{([^{}]*)\}\s*=\s*this\b/g)) {
    if (new RegExp(`(^|[\\s,])${escape(name)}(\\s*[,:}]|\\s*$)`).test(m[1])) return true;
  }
  return false;
}

function attributeOf(prop) {
  const explicit = prop.text.match(/attribute:\s*['"]([\w-]+)['"]/);
  if (explicit) return explicit[1];
  if (/attribute:\s*false/.test(prop.text)) return null;
  return prop.name.toLowerCase();
}

export const rule = {
  name: 'dead-props',
  describe: 'every public prop is read by something',
  hint:
    'Wire it (read it in the template, styles or logic), delete it and its @prop line, or,\n' +
    '    if something reads it in a way this check cannot see, add it to WAIVERS with the reason.',
  component({ tag, meta, file, props, code, source, report }) {
    const own = readableCode(code);
    const base = baseComponentSource(source);
    const baseCode = base ? readableCode(withoutComments(base)) : '';
    const ownPath = resolve(SRC_DIR, '..', '..', '..', file);
    const ownDir = dirname(ownPath);
    const importedStyles = [];
    for (const m of source.matchAll(/from\s+['"](\.[^'"]+-styles\.js)['"]/g)) {
      const styleEntry = SOURCES.get(resolve(ownDir, m[1]));
      if (styleEntry) importedStyles.push(styleEntry.code);
    }
    const styleCode = [own, baseCode, ...importedStyles].join('\n');
    const usesFormControlMixin = /\bFormControlMixin\b/.test(code);
    const tagRe = new RegExp(`(?<![\\w-])${escape(tag)}(?![\\w-])`);
    const clsRe = meta?.className ? new RegExp(`\\b${escape(meta.className)}\\b`) : null;
    const IGNORED_SOURCES = new Set([resolve(SRC_DIR, 'dev.js'), resolve(SRC_DIR, 'ssr.js')]);
    const relatedSources = [];
    for (const [p, entry] of SOURCES) {
      if (p === ownPath || IGNORED_SOURCES.has(p)) continue;
      if (tagRe.test(entry.raw) || (clsRe && clsRe.test(entry.raw))) {
        relatedSources.push(stripCssTemplates(entry.code));
      }
    }
    const isRead = (prop) => {
      if (readsThis(own, prop.name) || (baseCode && readsThis(baseCode, prop.name))) return true;
      const attr = attributeOf(prop);
      if (attr && new RegExp(`\\[${escape(attr)}(?=[\\]=~|^$*])`).test(styleCode)) return true;
      if (
        usesFormControlMixin &&
        (readsThis(MIXIN_CODE, prop.name) ||
          new RegExp(`changed\\.has\\(\\s*['"]${escape(prop.name)}['"]\\s*\\)`).test(MIXIN_CODE))
      ) {
        return true;
      }
      // Only check files that actually reference this component (e.g. a parent
      // reading a data-child's props or attribute), never unrelated files.
      const elsewhere = new RegExp(
        `(?<![\\w$])(?!this\\b)[\\w$\\])]+\\??\\.${escape(prop.name)}\\b`,
      );
      const attrElsewhere = attr
        ? new RegExp(`(?:getAttribute|hasAttribute)\\(\\s*['"]${escape(attr)}['"]\\s*\\)`)
        : null;
      for (const other of relatedSources) {
        if (elsewhere.test(other) || (attrElsewhere && attrElsewhere.test(other))) return true;
        if (prop.name === 'disabled' && /\bisOptionDisabled\s*\(/.test(other)) return true;
      }
      return false;
    };
    for (const prop of props) {
      if (prop.name.startsWith('_') || /state:\s*true/.test(prop.text)) continue;
      const waived = WAIVERS[`${tag}.${prop.name}`];
      const read = isRead(prop);
      if (waived && read) {
        report(prop.line, `\`${prop.name}\` is waived but is now read: delete its WAIVERS entry`);
      } else if (!waived && !read) {
        report(prop.line, `\`${prop.name}\` is declared but nothing reads it`);
      }
    }
    // A waiver naming a prop this component no longer declares is a decision
    // about nothing, which is how a list like this stops being read.
    for (const key of Object.keys(WAIVERS)) {
      const [wTag, wProp] = key.split('.');
      if (wTag === tag && !props.some((p) => p.name === wProp)) {
        report(1, `WAIVERS names \`${key}\`, which is no longer declared: delete the entry`);
      }
    }
  },
};

process.exit(run({ name: 'dead-props', rules: [rule] }));
