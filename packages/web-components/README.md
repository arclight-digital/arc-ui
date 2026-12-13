# @arclux/arc-ui

The [ARC UI](https://arcui.dev) Web Components, written in Lit. This package is the canonical source: [Prism](https://www.npmjs.com/package/@arclux/prism) generates every framework wrapper package from it.

## Installation

```bash
npm install @arclux/arc-ui lit
```

## Usage

Register the default application catalog with one import. It excludes `arc-code-block` (optional Shiki highlighter) and the `marketing` and `media` domain groups, which stay opt-in via their own per-component subpaths (`@arclux/arc-ui/code-block`, `@arclux/arc-ui/carousel`, `@arclux/arc-ui/knob`):

```js
import '@arclux/arc-ui/register';
```

Or register only what you use. Each component subpath defines that element and the children it needs:

```js
import '@arclux/arc-ui/button';
import '@arclux/arc-ui/card';
import '@arclux/arc-ui/command-palette'; // also registers arc-command-item / arc-command-group
```

Then use the elements anywhere HTML works:

```html
<arc-button variant="primary">Get Started</arc-button>

<arc-card>
  <h3>Card Title</h3>
  <p>Card content.</p>
</arc-card>

<arc-input label="Email" type="email" placeholder="you@example.com"></arc-input>
```

The bare entry point (`import { ArcButton } from '@arclux/arc-ui'`) exports the component **classes** without registering any custom elements. Use it when you want to control registration yourself (custom tag names, scoped registries).

## Events

Components emit `arc-*` CustomEvents (`arc-input`, `arc-change`, `arc-select`, `arc-close`, …) that bubble and cross shadow boundaries. Payloads are on `event.detail`:

```js
document.querySelector('arc-input').addEventListener('arc-input', (e) => {
  console.log(e.detail.value);
});
```

## Theming

Components read design tokens from CSS custom properties. Gradients, glows and focus rings are built from the two accent colors, so setting those (each with its `-rgb` channel) changes all of them:

```css
:root {
  --accent-primary: rgb(77, 126, 247);
  --accent-primary-rgb: 77, 126, 247;
  --accent-secondary: rgb(34, 211, 238);
  --accent-secondary-rgb: 34, 211, 238;
}
```

Dark is the default theme. Set `data-theme="light"` (or `"auto"`) on the root element to switch. Every component has at least a `base` part for `::part()` selectors.

## Icons

Icons ship separately, in `@arclux/arc-ui-icons`: Phosphor (1,500+) and Lucide (1,900+). Core carries no icon data and selects no library, so register one:

```bash
npm i @arclux/arc-ui-icons
```

```js
import '@arclux/arc-ui-icons/phosphor'; // one line; selects it too

import { iconRegistry } from '@arclux/arc-ui';
iconRegistry.use('lucide');                   // switch, once both are registered
iconRegistry.set({ myLogo: '<svg>…</svg>' }); // or register your own icons
```

`<arc-icon>` then lazy-loads one module per glyph (about 500 bytes for Lucide and 650 for Phosphor, on average), so only the icons a page renders are fetched. For an app that uses a dozen, skip the pack and import them directly (`import check from '@arclux/arc-ui-icons/phosphor/check'`), then hand them to `set()`.

```html
<arc-icon name="magnifying-glass" size="md"></arc-icon>
<arc-icon name="book-open" size="20"></arc-icon> <!-- named sizes or numeric px -->
```

## TypeScript & tooling

The package ships type declarations for every component plus a
[`custom-elements.json`](https://github.com/webcomponents/custom-elements-manifest) manifest, so editors with web-component tooling get tag, attribute, and event completion.

Prop types are unions where the component accepts a fixed set of values
(`variant: 'primary' | 'secondary' | 'ghost'`), and `arc-*` event names are
registered in `GlobalEventHandlersEventMap` with typed `detail` payloads, so
`addEventListener('arc-change', …)` autocompletes and type-checks.

### Editor support

**VS Code**: add the bundled custom data to `.vscode/settings.json` for tag,
attribute, and attribute-value completion (with hover docs) in plain HTML:

```json
{
  "html.customData": ["./node_modules/@arclux/arc-ui/vscode.html-custom-data.json"],
  "css.customData": ["./node_modules/@arclux/arc-ui/vscode.css-custom-data.json"]
}
```

**JetBrains IDEs** (WebStorm, IntelliJ): no setup needed; the bundled
`web-types.json` is picked up automatically.

### React 19 without the wrapper

React 19 renders custom elements natively. If you use the tags directly
instead of [`@arclux/arc-ui-react`](https://www.npmjs.com/package/@arclux/arc-ui-react),
opt into typed JSX for all `arc-*` tags by adding a reference in your project's
`env.d.ts` (or `src/arc-ui.d.ts`):

```ts
/// <reference path="../node_modules/@arclux/arc-ui/types/react-jsx.d.ts" />
```

(Or add `"node_modules/@arclux/arc-ui/types/react-jsx.d.ts"` to `"include"` in
`tsconfig.json` — TypeScript's `compilerOptions.types` does not resolve scoped
subpath exports.)

`<arc-button variant="primry">` then fails to compile with
*Did you mean '"primary"'?*.

### Development warnings

For runtime feedback while building, import the dev module (development
only, since it installs a document-wide observer):

```js
if (import.meta.env.DEV) import('@arclux/arc-ui/dev');
```

It warns in the console, with a link to the right docs page, about invalid
attribute values (`variant="primry"`), camelCase property names used as
attributes (`confirmLabel=` instead of `confirm-label=`), and attribute-name
typos (`vairant`).

## Framework wrappers

If you are using a framework, prefer the dedicated wrapper package:

| Framework | Package |
|-----------|---------|
| React     | [`@arclux/arc-ui-react`](https://www.npmjs.com/package/@arclux/arc-ui-react) |
| Vue 3     | [`@arclux/arc-ui-vue`](https://www.npmjs.com/package/@arclux/arc-ui-vue) |
| Svelte 5  | [`@arclux/arc-ui-svelte`](https://www.npmjs.com/package/@arclux/arc-ui-svelte) |
| Angular   | [`@arclux/arc-ui-angular`](https://www.npmjs.com/package/@arclux/arc-ui-angular) |
| Solid     | [`@arclux/arc-ui-solid`](https://www.npmjs.com/package/@arclux/arc-ui-solid) |
| Preact    | [`@arclux/arc-ui-preact`](https://www.npmjs.com/package/@arclux/arc-ui-preact) |
| Plain HTML/CSS | [`@arclux/arc-ui-html`](https://www.npmjs.com/package/@arclux/arc-ui-html) |

## Links

- [Documentation](https://arcui.dev)
- [Repository](https://github.com/arclight-digital/arc-ui)
- [License (MIT)](https://github.com/arclight-digital/arc-ui/blob/main/LICENSE)
