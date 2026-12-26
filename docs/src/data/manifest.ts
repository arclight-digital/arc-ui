/**
 * Build-time loader exposing the component API surface (props, events, slots,
 * CSS parts) from packages/web-components/custom-elements.json, the single
 * source of truth generated from component JSDoc by `pnpm generate`.
 *
 * Doc pages and llms endpoints must read API data from here, never from
 * hand-maintained tables, so docs can't drift from the source.
 */
import fs from 'node:fs';
import { REPO } from './repo';

export interface ApiProp {
  name: string;
  type: string;
  default?: string;
  description: string;
}

export interface ApiEvent {
  name: string;
  /** Detail payload type, e.g. `{ value: string }`; absent when untyped or void. */
  detail?: string;
  description: string;
}

/**
 * An imperative method on the element, such as `toaster.show({ … })`.
 *
 * Carried here because until now nothing did: `ComponentApi` had props, events,
 * slots and CSS parts, so a component's whole imperative surface stopped at the
 * JSDoc it was written in. That is 26 methods across 13 components with no
 * documented home (arc-inline-edit's `edit`/`commit`/`cancel`, arc-lightbox's
 * `show`/`close`/`next`/`prev`, arc-toast's progress mode), plus
 * `checkValidity`/`reportValidity` on every form control. Six of those
 * components mentioned no method anywhere in their page prose, and arc-toast's
 * Events table documented `arc-complete` as "fired when a progress toast is
 * completed with complete(id)" on a page that named neither.
 */
export interface ApiMethod {
  /** Name with parameter names, `show(options?)` (one string, never broken). */
  name: string;
  /** `id: number, changes: { … }`; absent when the method takes no arguments. */
  params?: string;
  /** Absent when the method returns nothing. */
  returns?: string;
  description: string;
}

export interface ApiSlot {
  /** Empty string = default slot. */
  name: string;
  description: string;
}

export interface ComponentApi {
  tag: string;
  description: string;
  /**
   * Domain group (V4-SCOPE §1): `null` for the app catalog, which is most of
   * it. A grouped component is published from a subpath instead of the default
   * barrel, so this is what `importPath()` answers from.
   */
  group: string | null;
  /**
   * Maturity, declared on every component with no default (V4-PLAN 4.1). Never
   * absent: `generate/manifest.js` fails rather than emit a manifest without it.
   */
  status: 'stable' | 'beta' | 'experimental' | 'deprecated';
  /** The tag that replaces this one. Present only when `status` is `deprecated`. */
  mergedInto?: string;
  props: ApiProp[];
  methods: ApiMethod[];
  events: ApiEvent[];
  slots: ApiSlot[];
  cssParts: { name: string; description: string }[];
}

const manifest = JSON.parse(
  fs.readFileSync(new URL('packages/web-components/custom-elements.json', REPO), 'utf-8'),
);

function detailOf(typeText?: string): string | undefined {
  const m = typeText?.match(/^CustomEvent<(.+)>$/);
  if (!m || m[1] === 'void') return undefined;
  return m[1];
}

const byTag = new Map<string, ComponentApi>();
for (const mod of manifest.modules) {
  for (const decl of mod.declarations ?? []) {
    if (!decl.customElement || !decl.tagName) continue;
    byTag.set(decl.tagName, {
      tag: decl.tagName,
      description: decl.description ?? '',
      group: decl.group ?? null,
      status: decl.status,
      mergedInto: decl.mergedInto,
      props: (() => {
        const negAttrs = new Map<string, string>();
        for (const a of decl.attributes ?? []) {
          if (a.name?.startsWith('no-') && a.fieldName) {
            negAttrs.set(a.fieldName, a.name);
          }
        }
        return (decl.members ?? [])
          .filter(
            (m: any) =>
              m.kind === 'field' &&
              !m.static &&
              !m.name?.startsWith('#') &&
              m.privacy !== 'private' &&
              m.privacy !== 'protected',
          )
          .map((m: any) => {
            const neg = negAttrs.get(m.name);
            const rawDesc = m.description ?? '';
            const negNote =
              neg && !rawDesc.includes(neg)
                ? `${rawDesc ? `${rawDesc} ` : ''}Set \`${neg}\` in HTML to turn off.`
                : rawDesc;
            return {
              name: m.attribute ?? m.name,
              type: m.type?.text ?? '',
              default: m.default,
              description: negNote,
            };
          });
      })(),
      /**
       * Exclusions:
       *
       * - Most `static` helpers (`ArcAspectRatio.parseRatio`, `ArcUptime.statusOf`,
       *   `createProperty`) are internal/utility helpers rather than element API.
       *   The explicit exception is `ArcConfirm.open()`, which is the primary
       *   programmatic entry point for `arc-confirm` (rendered as `ArcConfirm.open(...)`).
       * - `*Callback` — `formDisabledCallback` and its siblings are invoked by
       *   the browser as part of the custom-element / FACE protocol.
       * - private/protected, as with props.
       *
       * `checkValidity`/`reportValidity` survive on all 27 form controls, which
       * is right — they are the standard constraint-validation API and the
       * reason a control is form-associated at all.
       */
      methods: (decl.members ?? [])
        .filter(
          (m: any) =>
            m.kind === 'method' &&
            m.privacy !== 'private' &&
            m.privacy !== 'protected' &&
            (!m.static || (decl.tagName === 'arc-confirm' && m.name === 'open')) &&
            !/Callback$/.test(m.name ?? ''),
        )
        .map((m: any) => {
          const params = m.parameters ?? [];
          const spell = (p: any) => `${p.name}${p.optional ? '?' : ''}`;
          const prefix = m.static ? `${decl.name}.` : '';
          return {
            name: `${prefix}${m.name}(${params.map(spell).join(', ')})`,
            // All-or-nothing: a partly-typed list reads as if the untyped
            // parameters take anything, when it only means nobody wrote the
            // tag. The signature above still carries their names and arity.
            params: params.every((p: any) => p.type?.text)
              ? params.map((p: any) => `${spell(p)}: ${p.type.text}`).join(', ') || undefined
              : undefined,
            returns:
              m.return?.type?.text && m.return.type.text !== 'void' ? m.return.type.text : undefined,
            description: m.description ?? '',
          };
        }),
      events: (decl.events ?? []).map((e: any) => ({
        name: e.name,
        detail: detailOf(e.type?.text),
        description: e.description ?? '',
      })),
      slots: (decl.slots ?? []).map((s: any) => ({ name: s.name ?? '', description: s.description ?? '' })),
      cssParts: (decl.cssParts ?? []).map((p: any) => ({ name: p.name, description: p.description ?? '' })),
    });
  }
}

/** API surface for a tag. Throws at build time on unknown tags so stale docs fail loudly. */
export function getApi(tag: string): ComponentApi {
  const api = byTag.get(tag);
  if (!api) throw new Error(`manifest.ts: no custom element "${tag}" in custom-elements.json`);
  return api;
}

/**
 * The package specifier a component's barrel import comes from.
 *
 * Derived rather than written on the page, because getting it wrong is not
 * visible in the docs — a copied `import { ArcCarousel } from '@arclux/arc-ui'`
 * looks exactly right and fails only in the reader's build.
 */
export function importPath(tag: string): string {
  if (tag === 'arc-code-block') return '@arclux/arc-ui/code-block';
  const group = getApi(tag).group;
  return group ? `@arclux/arc-ui/${group}` : '@arclux/arc-ui';
}

/**
 * Whether a component is reachable from the default `@arclux/arc-ui` barrel.
 *
 * Mirrors `scripts/lib/barrel-rule.js`: domain groups, experimental components,
 * and `arc-code-block` (optional Shiki dependency) stay out of both the default
 * class barrel and `@arclux/arc-ui/register`.
 */
export function inDefaultBarrel(tag: string): boolean {
  if (tag === 'arc-code-block') return false;
  const api = getApi(tag);
  return !api.group && api.status !== 'experimental';
}

/**
 * Build-time reader for Prism's generated standalone HTML/CSS examples.
 * Returns `{ html, inline }` when `packages/html/css/<slug>.css` exists,
 * or `null` for interactive-only components with no HTML/CSS export.
 */
export function getHtmlExamples(slug: string): { html: string; inline: string } | null {
  const cssPath = new URL(`packages/html/css/${slug}.css`, REPO);
  const htmlPath = new URL(`packages/html/examples/${slug}.html`, REPO);
  const inlinePath = new URL(`packages/html/examples/${slug}.inline.html`, REPO);
  if (!fs.existsSync(cssPath) || !fs.existsSync(htmlPath)) return null;
  return {
    html: fs.readFileSync(htmlPath, 'utf-8').trimEnd(),
    inline: fs.existsSync(inlinePath) ? fs.readFileSync(inlinePath, 'utf-8').trimEnd() : '',
  };
}

/** Group name → the tags in it, for the docs pages that list a whole group. */
export function tagsByGroup(): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const api of byTag.values()) {
    if (!api.group) continue;
    if (!out.has(api.group)) out.set(api.group, []);
    out.get(api.group)!.push(api.tag);
  }
  for (const tags of out.values()) tags.sort();
  return out;
}
