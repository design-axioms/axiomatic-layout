# Use native actions in your app

Suppose your app already renders a small group of native controls—for example, an **Open session** link, a **Follow** button, and an **Other runs** link. You want them to sit in one row when all three fit and move together into one column when they do not. Ordinary row wrapping would leave two actions on the first line and one alone below.

`@design-axioms/layout` arranges the elements your application already owns. It never clones, replaces, or reorders your DOM nodes, so your semantics, reading order, event listeners, keyboard focus, and control state survive every arrangement change.

> [!NOTE]
> **Alpha release:** `@design-axioms/layout` is published on npm as an experimental alpha, under the `alpha` dist-tag. The steps below install it with `@alpha`. To try a checkout that is not yet released, use the [local-archive workflow](#try-an-unreleased-checkout-from-a-local-archive) at the end of this guide.
>
> `data-axm*` attributes, `<axiomatic-layout>`, `registerAuthoredComposition`, `@design-axioms/layout/more` (`installMore`), and `@design-axioms/layout/inline` (`installInline`) are current experimental integration names for single-line native actions, wrappable atoms, isolated container subtrees, enclosed nested groups, `PairList`, `Shell`, overflow rows, and `InlineSwitcher` inline breaking. Prose measure and prose ceilings, general spacing and hierarchy algebra, and final public API names remain open.

## 1. Start from the controls your app already owns

Begin with the native links and buttons your page already renders, with your own behavior and styling. For example, a session action bar where **Open session** and **Other runs** navigate to page sections and **Follow** toggles its `aria-pressed` state and readout:

```html
<div class="slot">
  <nav class="actions" aria-label="Session">
    <a href="#session">Open session</a>
    <button id="follow" type="button" aria-pressed="false" disabled>
      Follow
    </button>
    <a href="#runs">Other runs</a>
  </nav>
</div>
<p><output id="follow-state" for="follow">Not following</output></p>
```

Notice two things your application owns directly:

- **Honest before-JavaScript behavior:** the two links already work without script, while **Follow** starts `disabled` until your click handler attaches and enables it.
- **Visual styling and state:** colors, padding, borders, typography, focus styles, and the **Follow** toggle remain in your own CSS and script.

## 2. Install `@design-axioms/layout`

Install the alpha package in your application:

<div class="package-commands">
<div data-package-manager-variant="pnpm">

```sh
pnpm add @design-axioms/layout@alpha
```

</div>
<div data-package-manager-variant="npm">

```sh
npm install @design-axioms/layout@alpha
```

</div>
</div>

The command follows the package manager selected in the guide's settings. With Yarn, use `yarn add @design-axioms/layout@alpha`. To install from a local archive of an unreleased checkout instead, use the [local-archive workflow](#try-an-unreleased-checkout-from-a-local-archive) below.

`@design-axioms/layout` is dual-licensed under MIT or Apache-2.0 (`MIT OR Apache-2.0`), at your option. Both complete license texts (`LICENSE-MIT` and `LICENSE-APACHE`) travel with the package and the copied example.

## 3. Mark the group, load the stylesheet, and attach after mount

Declare the group's arrangement with `data-axm="Switcher"` and mark each action as a member with `data-axm-atom`:

```html
<div class="slot">
  <nav class="actions" data-axm="Switcher" aria-label="Session">
    <a data-axm-atom href="#session">Open session</a>
    <button
      data-axm-atom
      id="follow"
      type="button"
      aria-pressed="false"
      disabled
    >
      Follow
    </button>
    <a data-axm-atom href="#runs">Other runs</a>
  </nav>
</div>
<p><output id="follow-state" for="follow">Not following</output></p>
```

Import `@design-axioms/layout/style.css` and `registerAuthoredComposition`, wire your own control behavior, and attach to the outermost group's `HTMLElement` after mount:

```ts
import "@design-axioms/layout/style.css";
import { registerAuthoredComposition } from "@design-axioms/layout";

const follow = document.querySelector<HTMLButtonElement>("#follow");
const status = document.querySelector<HTMLOutputElement>("#follow-state");
if (follow && status) {
  follow.addEventListener("click", () => {
    const following = follow.getAttribute("aria-pressed") !== "true";
    follow.setAttribute("aria-pressed", String(following));
    status.value = following ? "Following" : "Not following";
  });
  follow.disabled = false;
}

const actions = document.querySelector<HTMLElement>(".actions");
if (!actions) throw new Error("Missing .actions element");

const composition = registerAuthoredComposition(actions);
```

`@design-axioms/layout/style.css` is self-contained (no `@import` rules) and requires no guide editor, inspector, or resizer code. If your bundler emits a separate CSS file from that import—for example `esbuild` emitting `dist/main.css`—include `<link rel="stylesheet" href="./dist/main.css" />` in your HTML.

## 4. Give the group a bounded host and a pre-JavaScript fallback

A Switcher adapts to the **actual space your host supplies**, not an authored breakpoint and not a fixed magic width. Put `.actions` inside whatever bounded container your layout already provides (a card, sidebar, toolbar slot, or resizable panel) whose inline width does not depend on the composition's height.

On a scrolling host with classic scrollbars, add `scrollbar-gutter: stable` so a vertical scrollbar appearing when the Switcher stacks does not shrink the slot width out from under it. Allowing horizontal overflow (`overflow: auto`) also handles the case where a single long action is wider than a narrow slot:

```css
/* The surrounding layout (a card, sidebar, column, or resizable panel)
   bounds .slot's inline width independently of the group's height. */
.slot {
  box-sizing: border-box;
  max-inline-size: 100%;
  overflow: auto;
  scrollbar-gutter: stable;
}
```

### First-paint and before-JavaScript defaults

Before `registerAuthoredComposition` runs—or if JavaScript never runs—`@design-axioms/layout/style.css` already gives authored `[data-axm="Stack" | "Shelf" | "Switcher" | "PairList" | "Shell"]` groups safe CSS-first defaults (`Stack` as a column, `Shelf` as a scrolling row, `Switcher` as a column, `PairList` as a 1-column stack, and `Shell` as a 1-column `main` grid with `[popover="auto"]` rails), as well as keeping marked atoms unwrapped at their natural width. No `:where(...)` or `:not([data-axm-arrangement])` fallback CSS is required in your stylesheet. Registration adds `data-axm-level` to refine `--axm-gap` across nesting levels, or you can wrap the root group in `<axiomatic-layout>` (with `defineAxiomaticLayout()`) to manage registration and disposal declaratively on connect/disconnect.

Continue styling your links and buttons in your own CSS (padding, border, border-radius, colors, typography). Just avoid overriding the package's action-sizing contract on `[data-axm-atom]`—default atoms must stay single-line (`white-space: nowrap`), non-shrinking, non-stretching, and margin-free so the Switcher's fit check matches what is rendered. Use `data-axm-atom="wrap"` when an atom (such as a breadcrumb or a long link label) should take its natural single-line width when room exists and wrap cleanly within its slot on narrow columns instead of overflowing, or `data-axm-atom="container"` with `--axm-start-measure` on its parent group when an enclosed subtree needs an inline-size containment boundary and a declared starting measure.

## 5. Resize the host and lengthen a real label

Try two checks in your running page:

1. **Resize the host container or browser window.** All three actions share one row while their natural widths and row gaps fit the slot, and switch together into one column the moment all three no longer fit—never two on one line and one below.
2. **Use the controls across a switch, then lengthen a label.** Toggle **Follow** (or focus and activate it with the keyboard, then narrow the browser window so clicking a handle does not steal focus): the same DOM node remains in place, preserving its click listener, keyboard focus, and **Follow** state. Now lengthen a real label—for instance changing **Follow** to **Follow session updates**—and resize again. The switch point shifts automatically with the content, with no CSS breakpoint to update.

### What native CSS and the shared observer each do

- **Native CSS** owns every group's flex direction, gap lengths, overflow, and atom sizing.
- **One shared per-document `ResizeObserver`** watches the real border boxes of your atoms, an inert gap ruler for the group's row spacing, and the Switcher's available slot. When fit changes, it publishes only the Switcher's row-or-column arrangement attribute—no DOM cloning and no per-frame layout solver.

## 6. Updates, arrangements, nesting, and cleanup

### Automatic updates, `refresh()`, and `dispose()`

Once registered, everyday content and environment changes update automatically:

- Editing an action's text or label
- Changing fonts or spacing (for example `--axm-space`)
- Toggling the native `hidden` attribute on a group or atom (a hidden member takes no room and no gap while the remaining members keep adapting)
- Resizing the host container

Call **`composition.refresh()`** after structural changes—adding, removing, or moving a member, or changing a group's `data-axm` kind. Call `refresh()` where your code makes that DOM edit (an event handler, task, or animation frame). If the updated markup is invalid (for example, bare text or an unmarked child inside a group), `refresh()` throws without replacing the existing registration and without rolling back your DOM edits, so you can fix the markup and call `refresh()` again.

Call **`composition.dispose()`** when unmounting or ending management. Disposal removes every attribute and inert measurement box the package added and releases element ownership. To move an element between two registered compositions, call `refresh()` or `dispose()` on the composition it leaves before calling `refresh()` on the one it joins.

Because the package appends inert measurement `div` children inside each registered group, attach it to a DOM subtree whose children your application manages directly rather than a group whose child list is reconciled by a framework.

Load one copy of `@design-axioms/layout` per page so registrations share one `ResizeObserver` and one ownership record.

### Choosing `Stack`, `Shelf`, or `Switcher` and nesting groups

Every marked group declares one `data-axm` arrangement:

- **`Stack`** keeps its members in one vertical column.
- **`Shelf`** keeps its members in one horizontal row, scrolling horizontally when narrower than its members.
- **`Switcher`** puts all of its members in one row when their intrinsic widths and gaps fit the slot, and all of them in one column otherwise.

A `Switcher` can also declare `data-axm-allocation` to control how row space is distributed when it is in row mode:

- **`data-axm-allocation="equal"`** gives all members matching CSS Grid tracks (`n × max(member) + gaps`, `grid-auto-columns: minmax(0, 1fr)`), while direct fixed and `wrap` atoms stay at their natural widths inside their tracks (`justify-self: start`).
- **`data-axm-allocation="grow"`** shares extra row space across nested groups and `data-axm-atom="container"` members from their starting widths (`flex: 1 0 ...`), while direct fixed and `wrap` atoms keep their natural widths.
- When `data-axm-allocation` is omitted, row members keep their starting sizes.

Every direct child of a group must be either another marked group or a `data-axm-atom` element (wrap text inside an atom rather than leaving bare text directly inside a group):

- **`data-axm-atom`** (default): single-line natural-width action or label (`white-space: nowrap`, non-shrinking, non-stretching).
- **`data-axm-atom="wrap"`**: wrappable member (such as a breadcrumb or long link label) that measures at its natural one-line width when room exists and wraps cleanly inside its slot (`max-inline-size: 100%`) when narrower in a column or `Stack` (while scrolling unwrapped inside a `Shelf`).
- **`data-axm-atom="container"`**: isolated subtree (`container-type: inline-size`) that fills its column/`Stack`, clears inherited row/allocation variables for its descendants, and draws its starting row width from `--axm-start-measure` resolved in its enclosing group's typography (call `composition.refresh()` after toggling `hidden`). May host an independent nested composition or a `More` row.

Nested groups may carry length-resolved inline padding and border (their enclosure is measured automatically via an inert `enclosure` probe), while inline margin stays `0`. Inside a `Stack` or `Switcher`, nested groups stay bounded at `max-inline-size: 100%`, and `Switcher` row allocation (`equal` / `grow`) and container starting widths propagate cleanly through nested `Stack`s and CSS-inherited rows.

### Aligned key-value pairs (`PairList`) and unified page shells (`Shell`)

- **`data-axm="PairList"`** aligns `[data-axm-pair-row]` children (`<dt>` / `<dd>`) using CSS Grid `subgrid` (`data-axm-pairs-layout="aligned"`) whenever the widest natural key and `--axm-value-min-measure` (`26ch` default) fit within the slot and the key stays within `--axm-key-ceiling` (`0.4` default). Otherwise it switches atomically to a 1-column stack (`data-axm-pairs-layout="stacked"`), or caps keys at the ceiling when opted into `data-axm-key-wrap="allow"`.
- **`data-axm="Shell"`** coordinates `data-axm-shell-region="primary"`, `"main"`, and `"secondary"` regions so the exact same `<aside popover="auto">` rails dock as sticky grid tracks or disclose as native popovers without cloning DOM nodes, based on `--axm-prose-min` (`24rem`), `--axm-nav-rail` (`14.5rem`), `--axm-outline-rail` (`11.5rem`), and `--axm-shell-gap`. Following **Native HTML First** (preferring native HTML elements, attributes, and platform behaviors over ARIA attributes or custom JS bindings, reaching for ARIA only when HTML lacks a native representation), `Shell` discovers triggers strictly via `command="toggle-popover"` + `commandfor` (`popovertarget` also supported; `aria-controls` is not required and native invoker attributes are never stripped), keeps trigger accessible names stable alongside `aria-expanded`, handles symmetric wide collapse/re-dock via `CommandEvent`, emits non-bubbling `axm-shell-change` (`ShellChangeDetail`) on subsequent layout transitions, preserves focus continuity, and keeps header navigation completely agnostic—compose any top bar separately with `Switcher` (`<axiomatic-layout>`) or `More` (`@design-axioms/layout/more`). A standalone `@design-axioms/layout/shell.css` export is also available when importing `Shell` styles independently.

### Overflow rows with `@design-axioms/layout/more`

For application-owned action rows that move overflowing items behind a popover or chooser trigger, the package provides the `@design-axioms/layout/more` subpath and its standalone stylesheet `@design-axioms/layout/more.css`:

```ts
import "@design-axioms/layout/more.css";
import { installMore } from "@design-axioms/layout/more";

const more = installMore({ row, trigger, members, panel });
```

`installMore(parts, preferred?)` accepts `{ row, trigger, panel, members }` where `panel` is a native `popover` child of `row` (kept `inert` while closed without interfering with native `Escape` focus return, and using `ParentNode.moveBefore()` when supported). `slot` and `gapMeasure` are optional—when omitted, `installMore` appends inert, `aria-hidden="true"` measurement boxes (`<li>` inside `<ul>`/`<ol>`/`<menu>`, `<div>` otherwise) inside `row` and removes them on `dispose()`. The returned `More` controller exposes `mark(preferred)`, `whenDecided(callback, signal?)`, and `dispose()`.

`@design-axioms/layout/more` shares the document's single `ResizeObserver` coordinator, element ownership ledger, and container-depth registry with `@design-axioms/layout`, so a `More` row hosted inside a `data-axm-atom="container"` adapts cleanly inside nested `Switcher` compositions without observer loops or claim conflicts.

### Inline breaking with `@design-axioms/layout/inline`

For breadcrumbs, function signatures, metadata chains, and code lines that switch between a flat single line and indented line breaks without mutating DOM text (`InlineSwitcher`), the package provides `@design-axioms/layout/inline` and its standalone stylesheet `@design-axioms/layout/inline.css`:

```ts
import "@design-axioms/layout/inline.css";
import { installInline } from "@design-axioms/layout/inline";

const inline = installInline(root); // or wrap `[data-axm="InlineSwitcher"]` in `<axiomatic-layout>`
```

Mark breakable groups with `[data-axm-inline="group"]` (optional `data-axm-indent="<delta>"`) and break slots with `[data-axm-inline="break"]` (optional `data-axm-indent="<n>"`, `[data-axm-inline="flat"]` flat-only separator, and `[data-axm-inline="source"]` hidden canonical copy). `"proportional"` mode (default) caches `Range.getBoundingClientRect()` flat widths in one `[data-axm-measuring="flat"]` pass and uses a zero-height indent probe (`var(--axm-inline-indent-step, 1.25em)`); `"monospace"` mode (`mode: "monospace"` or `data-axm-inline-mode="monospace"`) injects a `100ch` mechanical ruler and counts UTF-16 lengths across `root` or independent `[data-axm-inline="line"]` / `options.lines` containers (with optional `availableWidth`, `observeTargets`, and `ignoreElement`). Call `inline.refresh()` after DOM edits and `inline.dispose()` on unmount.

### Registering inside a shadow root

You can register a composition inside a custom element's shadow root with no extra adapter:

1. Load `@design-axioms/layout/style.css` inside that shadow root (for example with a `<link rel="stylesheet">` pointing at the built stylesheet; the packed stylesheet has no `@import` rules).
2. Pass the outermost group's direct `HTMLElement` inside the shadow root to `registerAuthoredComposition(group)`—**not** the `ShadowRoot` itself.
3. Keep each registered composition within one DOM tree; do not split one composition across a shadow boundary.

```ts
const group = host.shadowRoot?.querySelector<HTMLElement>(
  '[data-axm="Switcher"]',
);
if (group) {
  const composition = registerAuthoredComposition(group);
}
```

## Supported boundaries and open questions

This native-action adapter is intentionally bounded so a Switcher can measure your real controls without cloning them:

- **Qualified contract:** single-line natural-width native actions (links, buttons, short labels) plus `data-axm-atom="wrap"` and `data-axm-atom="container"` atoms; nested `Stack`, `Shelf`, and `Switcher` groups (with length-resolved inline padding/border and `data-axm-allocation="equal" | "grow"`); `PairList` (`[data-axm-pair-row]` with `data-axm-key-wrap="allow"`); `Shell` (`primary` / `main` / `secondary` `<aside popover="auto">` regions with `commandfor` primary / `popovertarget` supported and header-agnostic `Switcher`/`More` bars); `More` overflow rows via `@design-axioms/layout/more` and `@design-axioms/layout/more.css`; `InlineSwitcher` Wadler-Lindig inline breaking via `@design-axioms/layout/inline` and `@design-axioms/layout/inline.css` (or `<axiomatic-layout>`); `hidden` members; horizontal writing mode within one DOM tree; length-resolved `column-gap`, nested inline padding/border, and `--axm-start-measure` (not percentages); and an independently sized host slot (with `scrollbar-gutter: stable` on classic-scrollbar scrolling hosts).
- **Measurement `div` children and framework ownership:** the runtime appends inert, zero-footprint `div` measurement boxes inside each registered group (and inside a `More` row when `slot` or `gapMeasure` is omitted, or an inert `span` probe inside `InlineSwitcher`, removed on `dispose()`). Because they are real DOM children, they affect `:empty`, `:last-child`, child selectors, and DOM-reconciling frameworks, and do not fit containers with restricted child models such as `<ul>` or `<table>`. Arbitrary framework integration that reconciles a group's children is not qualified.
- **Outside this alpha & open design work:** prose measure and prose ceilings (wrapping paragraphs and arbitrary prose), images and late-sizing content, members whose width depends on a group's arrangement outside the `wrap` and `container` contracts, general spacing and hierarchy algebra, and final public API names remain open. The `Stack(…)`, `Shelf(…)`, and `Switcher(…)` notation in [Core concepts](index.md) is teaching notation, and the guide's wrapping-prose examples use a separate teaching model that does not extend this native-action contract.

For the full attribute table, provisional spacing levels (`--axm-space`), and validation rules, read [the `@design-axioms/layout` package contract](../../packages/layout/README.md). To explore how `Stack`, `Shelf`, and `Switcher` preserve hierarchy across widths, start with [Core concepts](index.md).

## Try an unreleased checkout from a local archive

Contributors and reviewers can run the package from a local checkout of [design-axioms/axiomatic-layout](https://github.com/design-axioms/axiomatic-layout), for example to try changes that are not yet released. The repository's pinned Node 24 and pnpm 10.26.2 versions apply to building and packing from this repository, not as a runtime requirement for consuming browser apps.

### Option A: Run the copyable standalone example

The repository includes a small standalone project in `examples/native-actions/` that consumes only the packed `@design-axioms/layout` archive and no guide code.

From the repository root, generate an isolated copy in an empty or nonexistent directory **outside** this repository and **outside** any other pnpm workspace (including workspace environment overrides):

```sh
pnpm install --frozen-lockfile
pnpm example:kit /tmp/axiomatic-native-actions
```

`pnpm example:kit` checks those boundaries before writing anything, copies `examples/native-actions/` (including `LICENSE-MIT` and `LICENSE-APACHE`), packs `@design-axioms/layout` into `vendor/`, and writes a `pnpm-lock.yaml` recording the archive's integrity hash and matching every other tool pin against this repository's lockfile.

Install, typecheck, build, and serve the copied example:

```sh
cd /tmp/axiomatic-native-actions
pnpm install --frozen-lockfile
pnpm check
pnpm build
pnpm start
```

`pnpm start` prints a local URL; press Ctrl+C to stop the server when finished. In the running example, the demo slot's `26rem` initial width is simply an example resizable host container—not a Switcher fit threshold. Drag its resize handle or narrow the window, toggle **Follow** (including via keyboard before narrowing the window), and edit a label in `index.html` to watch the switch point follow the content.

### Option B: Pack a local archive into your own project

To test an unreleased checkout's package in an existing app, pack `@design-axioms/layout` from a checkout of this repository into a folder inside your project:

```sh
pnpm install --frozen-lockfile
pnpm --filter @design-axioms/layout pack --pack-destination /path/to/your-app/vendor
```

Reference the packed archive in your project's `package.json`. Its name carries the `version` in `packages/layout/package.json`, such as `design-axioms-layout-0.1.0-alpha.5.tgz`:

```json
{
  "dependencies": {
    "@design-axioms/layout": "file:./vendor/design-axioms-layout-0.1.0-alpha.5.tgz"
  }
}
```

Then run your package manager's install command (for example `pnpm install`) in your app to install the archive and update its lockfile.
