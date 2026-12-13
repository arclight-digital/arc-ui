#!/usr/bin/env node
/**
 * Generates TypeScript declarations for `@arclux/arc-ui` from custom-elements.json:
 *
 *   - `types/elements.d.ts`          — all element classes + global TagNameMap & EventMap
 *   - `types/index.d.ts`             — root barrel (non-excluded classes + iconRegistry)
 *   - `types/register.d.ts`          — side-effect registration barrel (`export {};`)
 *   - `types/<group>.d.ts`           — domain-group barrels (`marketing`, `media` + time-scale)
 *   - `types/categories/<tier>.d.ts` — per-tier class barrels
 *   - `types/entries/<name>.d.ts`    — per-component subpath declarations
 *
 * (Called automatically by `pnpm generate`, after generate/manifest.js)
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { excludedFrom, findComponents, findGroups, TIERS } from '../lib/component-tags.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const wcDir = resolve(__dirname, '../../packages/web-components');
const typesDir = resolve(wcDir, 'types');
const manifest = JSON.parse(readFileSync(resolve(wcDir, 'custom-elements.json'), 'utf-8'));

/** Well-known getter return types inherited via mixins or carrier helpers. */
const KNOWN_GETTER_TYPES = new Map([
  ['form', 'HTMLFormElement | null'],
  ['validity', 'ValidityState'],
  ['validationMessage', 'string'],
  ['online', 'boolean'],
  ['visibleRange', '{ start: number; end: number }'],
  ['formattedValue', 'string'],
  ['answer', 'string'],
  ['description', 'string'],
  ['label', 'string'],
  ['displayLabel', 'string'],
  ['selectionValue', 'string'],
  ['resolvedHref', 'string'],
  ['hasChildren', 'boolean'],
  ['subItems', 'HTMLElement[]'],
  ['links', 'HTMLElement[]'],
  ['items', 'HTMLElement[]'],
]);

/** Map a CEM type text to a TypeScript type. */
function tsType(member) {
  const text = member.type?.text?.trim();
  switch (text) {
    case 'string':
    case 'boolean':
    case 'number':
      return text;
    case 'array':
    case 'Array':
      return 'unknown[]';
    case 'object':
    case 'Object':
      return 'Record<string, unknown>';
    default:
      if (text && text !== 'unknown') return text;
      if (member.readonly && KNOWN_GETTER_TYPES.has(member.name)) {
        return KNOWN_GETTER_TYPES.get(member.name);
      }
      return text || 'unknown';
  }
}

const elements = manifest.modules
  .flatMap((m) => m.declarations ?? [])
  .filter((d) => d.customElement && d.tagName)
  .sort((a, b) => a.tagName.localeCompare(b.tagName));

/** Every published instance method must declare its return type. */
const undeclared = elements.flatMap((el) =>
  (el.members ?? [])
    .filter(
      (m) =>
        m.kind === 'method' &&
        m.privacy !== 'private' &&
        m.privacy !== 'protected' &&
        !m.static &&
        !/Callback$/.test(m.name ?? '') &&
        !m.return?.type?.text,
    )
    .map((m) => `${el.tagName}.${m.name}()`),
);
if (undeclared.length) {
  console.error(
    `generate-types: ${undeclared.length} method(s) with no @returns — add one ` +
      `(use {void} if it returns nothing):\n  ${undeclared.join('\n  ')}`,
  );
  process.exit(1);
}

const lines = [
  '// Generated from custom-elements.json by scripts/generate/types.js — do not edit',
  "import { LitElement } from 'lit';",
  '',
];

for (const el of elements) {
  // Instance fields only — never leak static metadata (`formAssociated`,
  // `properties`, `autoValidates`, `ROLES`, `REUSED_TAG_PROPS`, etc.) onto
  // element instances or `@lit/react` JSX prop types.
  const fields = (el.members ?? []).filter(
    (m) => m.kind === 'field' && !m.static && m.privacy !== 'private' && m.privacy !== 'protected',
  );
  const events = (el.events ?? []).map((e) => e.name).filter(Boolean);
  /**
   * Instance methods, on the same terms the docs Methods table uses: no
   * statics (emitted separately below), no `*Callback` (the browser calls
   * those, not the consumer).
   */
  const methods = (el.members ?? []).filter(
    (m) =>
      m.kind === 'method' &&
      m.privacy !== 'private' &&
      m.privacy !== 'protected' &&
      !m.static &&
      !/Callback$/.test(m.name ?? ''),
  );
  const staticMethods = (el.members ?? []).filter(
    (m) =>
      m.kind === 'method' &&
      m.privacy !== 'private' &&
      m.privacy !== 'protected' &&
      m.static &&
      m.return?.type?.text,
  );

  lines.push('/**');
  lines.push(` * \`<${el.tagName}>\``);
  if (events.length) lines.push(` * Events: ${events.join(', ')}`);
  lines.push(' */');
  lines.push(`export declare class ${el.name} extends LitElement {`);
  for (const f of fields) {
    const doc = [];
    if (f.description) doc.push(f.description.replace(/\s+/g, ' '));
    if (f.default !== undefined) doc.push(`@default ${f.default}`);
    if (doc.length) lines.push(`  /** ${doc.join(' ')} */`);
    const ro = f.readonly ? 'readonly ' : '';
    lines.push(`  ${ro}${f.name}: ${tsType(f)};`);
  }
  for (const m of staticMethods) {
    if (m.description) lines.push(`  /** ${m.description.replace(/\s+/g, ' ')} */`);
    const params = (m.parameters ?? [])
      .map((p) => `${p.name}${p.optional ? '?' : ''}: ${p.type?.text ?? 'unknown'}`)
      .join(', ');
    lines.push(`  static ${m.name}(${params}): ${m.return.type.text};`);
  }
  for (const m of methods) {
    if (m.description) lines.push(`  /** ${m.description.replace(/\s+/g, ' ')} */`);
    const params = (m.parameters ?? [])
      .map((p) => `${p.name}${p.optional ? '?' : ''}: ${p.type?.text ?? 'unknown'}`)
      .join(', ');
    lines.push(`  ${m.name}(${params}): ${m.return.type.text};`);
  }
  lines.push('}');
  lines.push('');
}

// Custom event map, deduped across components, so addEventListener('arc-…')
// autocompletes with a typed detail. When several components fire the same
// event name, the entry is the union of their detail types; any untyped
// dispatch widens the entry to plain CustomEvent.
const eventTypes = new Map();
for (const el of elements) {
  for (const e of el.events ?? []) {
    if (!e.name?.startsWith('arc-')) continue;
    const t = e.type?.text?.startsWith('CustomEvent<') ? e.type.text : 'CustomEvent';
    if (!eventTypes.has(e.name)) eventTypes.set(e.name, new Set());
    eventTypes.get(e.name).add(t);
  }
}
const eventEntries = [...eventTypes.entries()]
  .map(([name, types]) => [
    name,
    types.has('CustomEvent') ? 'CustomEvent' : [...types].sort().join(' | '),
  ])
  .sort((a, b) => a[0].localeCompare(b[0]));

lines.push('declare global {');
lines.push('  interface HTMLElementTagNameMap {');
for (const el of elements) {
  lines.push(`    '${el.tagName}': ${el.name};`);
}
lines.push('  }');
lines.push('  interface GlobalEventHandlersEventMap {');
for (const [name, type] of eventEntries) {
  lines.push(`    '${name}': ${type};`);
}
lines.push('  }');
lines.push('}');
lines.push('');

mkdirSync(typesDir, { recursive: true });
writeFileSync(resolve(typesDir, 'elements.d.ts'), lines.join('\n'));

// ── Per-entry declarations (root, register, groups, categories, subpaths) ───

const components = findComponents();
const excluded = new Set(excludedFrom(components));
const groups = findGroups();
const knownClasses = new Set(elements.map((e) => e.name));

const HEADER = '// Generated from custom-elements.json by scripts/generate/types.js — do not edit';

// 1. Root barrel (`@arclux/arc-ui`): only non-excluded element classes + iconRegistry.
const rootNames = [...components.values()]
  .filter((c) => !excluded.has(c.tag) && knownClasses.has(c.className))
  .map((c) => c.className)
  .sort();
writeFileSync(
  resolve(typesDir, 'index.d.ts'),
  [
    HEADER,
    "import './elements.js';",
    `export {`,
    ...rootNames.map((n) => `  ${n},`),
    `} from './elements.js';`,
    `export { iconRegistry } from './content/icon-registry.js';`,
    '',
  ].join('\n'),
);

// 2. Register barrel (`@arclux/arc-ui/register`): side-effect only, activates global maps.
writeFileSync(
  resolve(typesDir, 'register.d.ts'),
  [HEADER, "import './elements.js';", 'export {};', ''].join('\n'),
);

// 3. Domain-group barrels (`@arclux/arc-ui/marketing`, `@arclux/arc-ui/media`).
const GROUP_EXTRAS = {
  media: ["export * from './shared/time-scale.js';"],
};
for (const [group, members] of groups) {
  const names = members
    .map((c) => c.className)
    .filter((n) => knownClasses.has(n))
    .sort();
  const groupLines = [
    HEADER,
    "import './elements.js';",
    `export { ${names.join(', ')} } from './elements.js';`,
    ...(GROUP_EXTRAS[group] ?? []),
    '',
  ];
  writeFileSync(resolve(typesDir, `${group}.d.ts`), groupLines.join('\n'));
}

// 4. Category barrels (`@arclux/arc-ui/categories/<tier>`).
const catDir = resolve(typesDir, 'categories');
rmSync(catDir, { recursive: true, force: true });
mkdirSync(catDir, { recursive: true });
for (const tier of TIERS) {
  if (tier === 'shared') continue;
  const names = [...components.values()]
    .filter((c) => c.tier === tier && !excluded.has(c.tag) && knownClasses.has(c.className))
    .map((c) => c.className)
    .sort();
  const catLines = [
    HEADER,
    "import '../elements.js';",
    `export { ${names.join(', ')} } from '../elements.js';`,
  ];
  if (tier === 'content') {
    catLines.push("export { iconRegistry } from '../content/icon-registry.js';");
  }
  catLines.push('');
  writeFileSync(resolve(catDir, `${tier}.d.ts`), catLines.join('\n'));
}

// 5. Per-component subpath entries (`@arclux/arc-ui/<name>`).
const entriesDir = resolve(typesDir, 'entries');
rmSync(entriesDir, { recursive: true, force: true });
mkdirSync(entriesDir, { recursive: true });
let entryCount = 0;
for (const comp of components.values()) {
  if (!knownClasses.has(comp.className)) continue;
  const stem = comp.file.replace(/\.js$/, '');
  writeFileSync(
    resolve(entriesDir, `${stem}.d.ts`),
    [
      HEADER,
      "import '../elements.js';",
      `export { ${comp.className} } from '../elements.js';`,
      '',
    ].join('\n'),
  );
  entryCount += 1;
}

// 6. Widen nullable numeric JSX attributes (`number | null` -> `number | string | null`)
// so HTML-like string attributes (`<arc-gauge low="20" />`) stay valid in JSX alongside
// non-nullable numeric attributes (`number | string`).
for (const jsxFile of ['react-jsx.d.ts', 'preact-jsx.d.ts', 'solid-jsx.d.ts']) {
  const p = resolve(typesDir, jsxFile);
  if (!existsSync(p)) continue;
  const src = readFileSync(p, 'utf-8');
  const next = src.replace(/\?: number \| null;/g, '?: number | string | null;');
  if (next !== src) writeFileSync(p, next);
}

const methodCount = elements
  .flatMap((el) => el.members ?? [])
  .filter(
    (m) =>
      m.kind === 'method' &&
      m.privacy !== 'private' &&
      m.privacy !== 'protected' &&
      !m.static &&
      !/Callback$/.test(m.name ?? ''),
  ).length;
console.log(
  `✓ types/elements.d.ts + ${entryCount} entry .d.ts — ${elements.length} classes, ${methodCount} methods, ${eventEntries.length} typed events`,
);
