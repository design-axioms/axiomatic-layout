# Use native actions in your app

Suppose your page already renders three native actions—for example, an **Open session** link, a **Follow** button, and an **Other runs** link—that should sit in one row when all three fit and move together into one column when they do not. Ordinary row wrapping would leave two actions on the first line and one alone below.

`@design-axioms/layout` arranges the elements your application already owns. It never clones, replaces, or reorders your DOM nodes, so membership, reading order, event listeners, keyboard focus, and control state survive every arrangement change. CSS owns the geometry; a small shared observer handles the Switcher's whole-group fit decision from actual content and available space rather than a list of breakpoints.

> [!NOTE]
> `@design-axioms/layout` is experimental and unpublished—install it from a local archive built from this repository, not from a package registry. The `data-axiomatic` attributes and `registerAuthoredComposition` are current experimental integration names for single-line native links and buttons, not a final universal API.

## Run the standalone example from a local archive

The repository includes a small standalone project in `examples/native-actions/` that uses only the packed `@design-axioms/layout` archive (`0.0.0-local.0`, private) and no guide code.

The library and example are dual-licensed under MIT or Apache-2.0, at your option. Both license texts travel with the package and the copied example, so the terms stay available when you use them in another project.

From a local checkout of [design-axioms/axiomatic-layout](https://github.com/design-axioms/axiomatic-layout) (Node 24 and pnpm 10.26.2), generate a copy in an empty or nonexistent directory **outside** this repository and **outside** any other pnpm workspace:

```sh
pnpm install --frozen-lockfile
pnpm example:kit /tmp/axiomatic-native-actions
```

The destination must sit outside both this repository (where Node would resolve workspace `node_modules`) and any other pnpm workspace (including workspace environment overrides, where pnpm would update that workspace's lockfile instead of writing one for the example). `pnpm example:kit` checks those boundaries before writing anything, copies `examples/native-actions/`, packs `@design-axioms/layout` into `vendor/design-axioms-layout-0.0.0-local.0.tgz`, and writes a `pnpm-lock.yaml` recording the archive's integrity hash and matching every other tool pin against this repository's lockfile.

Install, typecheck, build, and serve the copied project:

```sh
cd /tmp/axiomatic-native-actions
pnpm install --frozen-lockfile
pnpm check
pnpm build
pnpm start
```

`pnpm start` prints a local URL. Keep that terminal open while using the example; press Ctrl+C to stop the server when you are done. Open the URL and try three things:

1. **Resize the slot** by dragging its corner handle or narrowing the browser window. The demo slot's `26rem` width is host space, not a Switcher fit threshold. All three actions stay in one row while they fit and switch together into one column as soon as all three no longer fit—never two on one line and one below.
2. **Keep using the same controls.** Toggle **Follow**, then resize: its selected state and the “Following” readout stay with it. To see focus survive a switch, focus and activate **Follow** with the keyboard, then resize the browser window. This avoids moving focus by clicking the resize handle. **Open session** and **Other runs** lead to the corresponding sections on the page.
3. **Change the content.** Edit a button or link label in `index.html`, reload, and narrow the slot again. Longer text shifts when the group switches without changing any CSS threshold.

## Adapt it to your own app

### Pack the archive for an existing project

To try `@design-axioms/layout` in an existing project instead of copying the example, pack the archive from a local checkout of this repository into a folder inside your app:

```sh
pnpm install --frozen-lockfile
pnpm --filter @design-axioms/layout pack --pack-destination /path/to/your-app/vendor
```

Reference that local archive file in your project's `package.json` instead of a registry version:

```json
{
  "dependencies": {
    "@design-axioms/layout": "file:./vendor/design-axioms-layout-0.0.0-local.0.tgz"
  }
}
```

Run your package manager’s install command in your app to install the archive and update its lockfile. With pnpm:

```sh
pnpm install
```

### Mark three actions and register them

Mark your action group with `data-axiomatic="Switcher"` and each action with `data-axiomatic-atom`:

```html
<div class="slot">
  <nav class="actions" data-axiomatic="Switcher" aria-label="Session">
    <a data-axiomatic-atom href="#session">Open session</a>
    <button data-axiomatic-atom id="follow" type="button" aria-pressed="false">
      Follow
    </button>
    <a data-axiomatic-atom href="#runs">Other runs</a>
  </nav>
</div>
```

Import the package stylesheet and register the outermost group's `HTMLElement`. No import from the guide's editor, inspector, or resizer is needed:

```ts
import "@design-axioms/layout/style.css";
import { registerAuthoredComposition } from "@design-axioms/layout";

const actions = document.querySelector<HTMLElement>(".actions");
if (!actions) throw new Error("Missing .actions element");

const composition = registerAuthoredComposition(actions);
```

Load the stylesheet explicitly in the document. If your bundler emits a separate CSS file from `import "@design-axioms/layout/style.css"`—as `esbuild` emits `dist/main.css` in the standalone example—include `<link rel="stylesheet" href="./dist/main.css" />` in your HTML.

### Choose `Stack`, `Shelf`, or `Switcher`

Every group declares one `data-axiomatic` arrangement:

- **`Stack`** keeps its members in one vertical column.
- **`Shelf`** keeps its members in one horizontal row, scrolling horizontally when the slot is too narrow.
- **`Switcher`** puts all of its members in one row when their intrinsic widths and gaps fit the actual slot, and puts all of them in one column otherwise.

Within this single-line native-action contract, you can nest marked groups inside other groups—as long as every child of a group is another marked group or a `data-axiomatic-atom` element (wrap text inside an atom rather than placing bare text directly inside a group). Keep any group nested inside a `Switcher` undecorated and unbounded: give it no inline padding, border, margin, or width bound of its own. Put decoration and width constraints on an external host wrapper (the outermost `Switcher` may carry its own padding and border). See [the package contract](../../packages/layout/README.md) for the full nesting and sizing boundaries.

To hide a group or an action without removing it from the DOM, set the native `hidden` attribute. A hidden member takes no room and no gap, and the remaining members keep adapting.

### CSS-first fallback and host slot requirements

CSS owns each group's flex direction, gap, overflow, and atom sizing. Load `@design-axioms/layout/style.css` directly in your HTML before enhancement (in the standalone example, `<link rel="stylesheet" href="./dist/main.css" />` loads the stylesheet emitted by `esbuild` before `page.css`). Before registration runs—or if JavaScript never runs—the package stylesheet can already affect marked elements (atom no-wrap/sizing and group direction), with a bounded Switcher starting in a column until its first fit decision.

Direction alone, however, does not establish a flex container or a complete no-JavaScript fallback: the package adds `display: flex` and spacing levels only when registration marks each group. Your application therefore owns its before-registration and no-JavaScript fallback. Wrapping that fallback in zero-specificity `:where(...)` gives a clean column before JavaScript runs while letting `@design-axioms/layout/style.css` take over on registration regardless of stylesheet load order:

```css
:where(.actions) {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
```

In the standalone example, `index.html` also marks **Follow** `disabled` until `src/main.ts` wires its click handler, while **Open session** and **Other runs** already link to `#session` and `#runs`—so before JavaScript runs (or with JavaScript off), the page renders a clean column offering only what works.

Give the outermost group an independent inline slot whose width does not depend on the composition's height. On a scrolling host with classic scrollbars, set `scrollbar-gutter: stable` so a vertical scrollbar appearing when a Switcher stacks does not shrink the slot width out from under it:

```css
.slot {
  box-sizing: border-box;
  inline-size: 26rem;
  max-inline-size: 100%;
  overflow: auto;
  scrollbar-gutter: stable;
}
```

### Registering inside a shadow root

You can register a composition inside a custom element's shadow root with no extra adapter:

1. Load `@design-axioms/layout/style.css` inside that shadow root—for example with a `<link rel="stylesheet">` pointing at the built stylesheet. The packed stylesheet is self-contained (no `@import` rules).
2. Pass the outermost group's `HTMLElement` inside the shadow root to `registerAuthoredComposition(element)`—**not** the `ShadowRoot` itself.
3. Keep each registered composition within one DOM tree; do not split a single composition across a shadow boundary.

```ts
const group = host.shadowRoot?.querySelector<HTMLElement>(
  '[data-axiomatic="Switcher"]',
);
if (group) {
  const composition = registerAuthoredComposition(group);
}
```

## Lifecycle: updates, refresh, and dispose

Once registered, everyday content and environment changes update automatically through CSS and the package's shared per-document `ResizeObserver`:

- Editing an action's label
- Changing fonts or spacing (for example `--axiomatic-space`)
- Toggling `hidden` on a group or atom
- Resizing the host container

Call **`composition.refresh()`** after changing the composition's structure—adding, removing, or moving a member, or changing a group's `data-axiomatic` attribute. Call `refresh()` where your code makes that DOM change (an event handler, task, or animation frame). If the updated structure is invalid (for example, bare text or an unmarked element inside a group), `refresh()` throws without updating the registration: it preserves the existing runtime registration and does not roll back your application's DOM edits, so you can fix the markup and call `refresh()` again.

Call **`composition.dispose()`** when unmounting or stopping management. Disposal removes every attribute and inert measurement box the package added and releases element ownership. To move an element between two registered compositions, call `refresh()` or `dispose()` on the composition it leaves before calling `refresh()` on the one it joins.

Load one copy of `@design-axioms/layout` per page so registrations share one `ResizeObserver` and one ownership record.

## Boundaries and deeper contract

This native-action adapter is intentionally bounded so a Switcher can measure your real controls without cloning them:

- **Supported:** single-line, natural-sized atoms (links, buttons, short labels) that keep the stylesheet's no-wrap, no-shrink, no-stretch, and zero-margin rules, in horizontal writing within one DOM tree, along with nested `Stack`, `Shelf`, and `Switcher` groups and `hidden` members.
- **Outside this contract:** wrapping paragraphs or arbitrary prose, images or late-sizing content, members whose width depends on the group's arrangement, and containers that cannot accept appended inert `div` measurement boxes (such as `<ul>` or `<table>`). The function-like `Stack(…)`, `Shelf(…)`, and `Switcher(…)` notation in [Core concepts](index.md) is teaching notation, and the guide's wrapping-prose examples use a separate teaching model that does not extend this native-action contract.

For the complete attribute table, provisional spacing levels (`--axiomatic-space`), validation rules, and host constraints, read [the `@design-axioms/layout` package contract](../../packages/layout/README.md). To explore how `Stack`, `Shelf`, and `Switcher` preserve hierarchy across widths, start with [Core concepts](index.md).
