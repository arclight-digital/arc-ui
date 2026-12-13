import type { APIRoute } from 'astro';
import { components } from '../data/components/index';
import { getApi, type ComponentApi } from '../data/manifest';
import { version, frameworkCount } from '../data/site-stats';
import fs from 'node:fs';
import { tokens } from '../../../shared/tokens.js';
import { REPO } from '../data/repo';

const tokensCss = fs.readFileSync(new URL('shared/base.css', REPO), 'utf-8');

export const prerender = true;

const mdEscape = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');

/** Props/methods/events/slots/parts sections for one element, from the manifest. */
function renderApi(api: ComponentApi, h = '###'): string[] {
  const lines: string[] = [];

  if (api.props.length) {
    lines.push('');
    lines.push(`${h} Props`);
    lines.push('');
    lines.push('| Prop | Type | Default | Description |');
    lines.push('|------|------|---------|-------------|');
    for (const p of api.props) {
      lines.push(`| \`${p.name}\` | \`${mdEscape(p.type)}\` | ${p.default ?? '—'} | ${mdEscape(p.description)} |`);
    }
  }

  if (api.methods.length) {
    lines.push('');
    lines.push(`${h} Methods`);
    lines.push('');
    for (const m of api.methods) {
      lines.push(`- \`${m.name}\`${m.returns ? ` → \`${m.returns}\`` : ''}: ${mdEscape(m.description)}`);
      if (m.params) lines.push(`  - parameters: \`${mdEscape(m.params)}\``);
    }
  }

  if (api.events.length) {
    lines.push('');
    lines.push(`${h} Events`);
    lines.push('');
    for (const e of api.events) {
      const detail = e.detail ? ` (detail: \`${e.detail}\`)` : '';
      lines.push(`- \`${e.name}\`${detail}: ${e.description}`);
    }
  }

  if (api.slots.length) {
    lines.push('');
    lines.push(`${h} Slots`);
    lines.push('');
    for (const s of api.slots) {
      lines.push(`- ${s.name ? `\`${s.name}\`` : '_default_'}${s.description ? `: ${s.description}` : ''}`);
    }
  }

  if (api.cssParts.length) {
    lines.push('');
    lines.push(`${h} CSS parts`);
    lines.push('');
    lines.push(api.cssParts.map((p) => `\`${p.name}\``).join(', '));
  }

  return lines;
}

function renderComponent(c: typeof components[number]): string {
  const lines: string[] = [];
  const api = getApi(c.tag);
  const pascal = c.slug
    .split('-')
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join('');

  lines.push(`## ${c.name}`);
  lines.push('');
  lines.push(`- Tag: \`<${c.tag}>\``);
  lines.push(`- Tier: ${c.tier}`);
  lines.push(`- Interactivity: ${c.interactivity}`);
  lines.push(`- Status: ${api.status}`);
  if (api.group || c.tag === 'arc-code-block') {
    lines.push(
      `- Imports: \`@arclux/arc-ui/${c.slug}\` (register WC)${api.group ? `, \`@arclux/arc-ui/${api.group}\` (class barrel)` : ''}, \`@arclux/arc-ui-<framework>/${pascal}\` (wrappers incl. Angular secondary entry point)`,
    );
  }
  lines.push('');
  lines.push(c.description);

  if (c.overview) {
    lines.push('');
    lines.push('### Overview');
    lines.push('');
    lines.push(c.overview);
  }

  if (c.features?.length) {
    lines.push('');
    lines.push('### Features');
    lines.push('');
    for (const f of c.features) {
      lines.push(`- ${f}`);
    }
  }

  // API surface, sourced from custom-elements.json via data/manifest.ts
  lines.push(...renderApi(api));

  // Sub-components
  if (c.subComponents?.length) {
    for (const sub of c.subComponents) {
      lines.push('');
      lines.push(`### Sub-component: ${sub.name} (\`<${sub.tag}>\`)`);
      lines.push('');
      lines.push(sub.description);
      lines.push(...renderApi(getApi(sub.tag), '####'));
    }
  }

  // Guidelines
  if (c.guidelines) {
    lines.push('');
    lines.push('### Guidelines');
    lines.push('');
    lines.push('**Do:**');
    for (const d of c.guidelines.do) {
      lines.push(`- ${d}`);
    }
    if (c.guidelines.dont?.length) {
      lines.push('');
      lines.push("**Don't:**");
      for (const d of c.guidelines.dont) {
        lines.push(`- ${d}`);
      }
    }
  }

  // Code examples: first WC tab and first React tab
  const wcTab = c.tabs.find((t) => t.label === 'Web Component' || t.label === 'WC');
  const reactTab = c.tabs.find((t) => t.label === 'React');

  if (wcTab) {
    lines.push('');
    lines.push('### Example (Web Component)');
    lines.push('');
    lines.push(`\`\`\`${wcTab.lang}`);
    lines.push(wcTab.code.trim());
    lines.push('```');
  }

  if (reactTab) {
    lines.push('');
    lines.push('### Example (React)');
    lines.push('');
    lines.push(`\`\`\`${reactTab.lang}`);
    lines.push(reactTab.code.trim());
    lines.push('```');
  }

  lines.push('');
  lines.push('---');

  return lines.join('\n');
}

/**
 * One-line descriptions for token groups, keyed by the first name segment.
 * Groups without an entry still render (name and count only), so new
 * prefixes in base.css are never dropped, just undescribed.
 */
const tokenGroupDescriptions: Record<string, string> = {
  accent: 'brand accent colors. `--accent-primary` and `--accent-secondary` (plus their `-rgb` forms) are the base theming tokens; the `-subtle`/`-border`/`-glow`/`-ring` variants derive from them',
  bg: 'page and container background colors',
  surface: 'component surface background colors',
  text: 'this prefix deliberately carries both type-scale sizes (`xs`–`3xl`) and foreground text colors (`primary`/`secondary`/`muted`/`ghost`)',
  color: 'status color palette (success/warning/error/info) with `-rgb` and `-subtle` forms',
  feedback: 'status tint, border, and glow compounds derived from `--color-*`',
  border: 'border colors',
  divider: 'divider treatment',
  glow: 'accent glow effects (compound, derived from accents)',
  gradient: 'gradients (some built from the accents, some fixed, such as `--gradient-sunset`)',
  shadow: 'elevation shadows',
  focus: 'focus ring styles',
  font: 'font role slots (body/label/mono/display/quote): composed `--font-<role>` + `-family`/`-fallback`/`-weight`; `--font-accent` is a back-compat alias of `--font-label`',
  space: 'spacing scale',
  radius: 'border radii',
  breakpoint: 'responsive breakpoints',
  z: 'z-index layers',
  duration: 'motion durations',
  ease: 'easing curves',
  transition: 'composed transitions (duration + easing)',
  chart: 'chart series palette',
  interactive: 'interactive state colors and focus-ring inputs',
  opacity: 'opacity steps',
  touch: 'touch target sizing',
};

export const GET: APIRoute = async () => {
  // Preferred ordering; any tier present in the data but missing here is
  // appended so components can never be silently dropped from the output.
  const tierOrder = ['layout', 'navigation', 'content', 'data', 'typography', 'input', 'feedback'];
  const tiers = [
    ...tierOrder,
    ...Array.from(new Set(components.map((c) => c.tier))).filter((t) => !tierOrder.includes(t)),
  ];

  // Extract all CSS custom properties from base.css.
  // Same pattern as site-stats.ts so the two counts can never diverge.
  const allTokens: string[] = [];
  const varRegex = /--([a-z0-9-]+)\s*(?=:)/g;
  let m;
  while ((m = varRegex.exec(tokensCss)) !== null) {
    if (!allTokens.includes(`--${m[1]}`)) {
      allTokens.push(`--${m[1]}`);
    }
  }

  // Group by first name segment, preserving base.css declaration order.
  const tokenGroups = new Map<string, string[]>();
  for (const t of allTokens) {
    const prefix = t.slice(2).split('-')[0];
    const group = tokenGroups.get(prefix);
    if (group) group.push(t);
    else tokenGroups.set(prefix, [t]);
  }

  const sections: string[] = [];

  // Header
  sections.push(`# ARC UI: full component and token reference`);
  sections.push('');
  sections.push(`> Version ${version} | ${components.length} components | ${frameworkCount} framework targets`);
  sections.push('');
  sections.push('Every component and token, for LLMs. For a short overview, see /llms.txt.');
  sections.push('');
  sections.push('The APIs below are the Web Component surface. Framework wrappers (React, Vue, Svelte, Angular, Solid, Preact) are generated from this source and expose the same props, methods, slots, and CSS parts. Events keep their `arc-*` names and are bound in each framework\'s own style: `onArcInput` in React, Solid and Preact, `@arc-input` in Vue, `onarc-input` in Svelte, `(arc-input)` in Angular. Angular wrappers also have `<property>Change` outputs (`valueChange`, `checkedChange`) for two-way binding.');
  sections.push('');

  // Token reference
  sections.push('# Design tokens');
  sections.push('');
  sections.push(`ARC UI defines ${allTokens.length} CSS custom properties. To theme it, override the two accent colors and their \`-rgb\` channels:`);
  sections.push('');
  sections.push('```css');
  sections.push(':root {');
  sections.push(`  --accent-primary: ${tokens.color.accentPrimary};`);
  sections.push(`  --accent-primary-rgb: ${tokens.rgb.accentPrimary};`);
  sections.push(`  --accent-secondary: ${tokens.color.accentSecondary};`);
  sections.push(`  --accent-secondary-rgb: ${tokens.rgb.accentSecondary};`);
  sections.push('}');
  sections.push('');
  sections.push('/* Scope light-mode accent overrides separately to preserve AA contrast */');
  sections.push(':root[data-theme="light"] {');
  sections.push('  --accent-primary: #2563eb;');
  sections.push('  --accent-primary-rgb: 37, 99, 235;');
  sections.push('}');
  sections.push('```');
  sections.push('');
  sections.push('Glows, focus rings, feedback tints and the accent gradients reference base tokens via `var()`, so overriding a base token changes every value derived from it. The theme is dark by default; set `data-theme="light"` on `<html>` for light mode, or `data-theme="auto"` to follow `prefers-color-scheme`.');
  sections.push('');
  sections.push(`### Token names by group (${allTokens.length} total)`);
  for (const [prefix, names] of tokenGroups) {
    const desc = tokenGroupDescriptions[prefix];
    sections.push('');
    sections.push(`**\`--${prefix}-*\` (${names.length})**${desc ? `: ${desc}` : ''}`);
    sections.push(names.map((t) => `\`${t}\``).join(', '));
  }
  sections.push('');

  // Components by tier
  for (const tier of tiers) {
    const items = components.filter((c) => c.tier === tier);
    if (!items.length) continue;

    sections.push('---');
    sections.push('');
    sections.push(`# ${tier.charAt(0).toUpperCase() + tier.slice(1)} components (${items.length})`);
    sections.push('');

    for (const comp of items) {
      sections.push(renderComponent(comp));
      sections.push('');
    }
  }

  const body = sections.join('\n');

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
