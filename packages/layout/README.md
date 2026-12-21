# Axiomatic Layout

`@design-axioms/layout` arranges application-owned groups of native actions—such as links and buttons—along with wrappable labels, isolated container subtrees, greedy inline clusters (`Cluster`), balanced orphan-free grids (`Grid`), aligned key-value pair lists (`PairList`), adaptive 1/2/3-region page shells (`Shell`), overflow rows (`More`), and Wadler-Lindig inline switchers (`InlineSwitcher`) without cloning, replacing, or reordering your DOM nodes. Your application keeps the same elements, event listeners, keyboard focus, and control state as each group changes arrangement. CSS owns the geometry; a shared per-document `ResizeObserver` handles fit decisions across `Switcher`, `Grid`, `PairList`, `Shell`, `More`, and `InlineSwitcher`. The package adds layout attributes and a few inert measurement boxes, and removes them on disposal.

> [!NOTE]
> `@design-axioms/layout` is an experimental alpha release, published under the npm `alpha` tag. `data-axm*` attributes, `--axm-*` custom properties, `<axiomatic-layout>` (`AxiomaticLayout`, `defineAxiomaticLayout`), `registerAuthoredComposition`, `@design-axioms/layout/more` (`installMore`), and `@design-axioms/layout/inline` (`installInline`) are current experimental integration names, and the spacing policy is provisional. Final public API names remain open. The optional `More` overflow behavior and `InlineSwitcher` inline breaking are exposed via the `@design-axioms/layout/more` and `@design-axioms/layout/inline` subpaths and are not part of the main entry's exports.

Dual-licensed under [MIT](https://opensource.org/license/mit) or [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0), at your option (`MIT OR Apache-2.0`). Both complete license texts are included in the package as `LICENSE-MIT` and `LICENSE-APACHE`.

In the Axiomatic repository, [Use native actions in your app](../../documentation/onboarding/native-actions.md) walks through integrating existing controls step by step.

## Install

```sh
pnpm add @design-axioms/layout@alpha
```

Use the `@alpha` tag (`npm install @design-axioms/layout@alpha` or `yarn add @design-axioms/layout@alpha` with npm or Yarn).

Wrap an existing action group in `<axiomatic-layout>` (or attach `registerAuthoredComposition` directly) inside a bounded host container:

```html
<div class="slot">
  <axiomatic-layout>
    <nav id="actions" data-axm="Switcher" aria-label="Session">
      <a data-axm-atom href="#session">Open session</a>
      <button data-axm-atom id="follow" type="button" aria-pressed="false">
        Follow
      </button>
      <a data-axm-atom href="#runs">Other runs</a>
    </nav>
  </axiomatic-layout>
</div>
```

```ts
import "@design-axioms/layout/style.css";
import { defineAxiomaticLayout } from "@design-axioms/layout";

defineAxiomaticLayout();
```

Or register a group imperatively without the wrapper element:

```ts
import "@design-axioms/layout/style.css";
import { registerAuthoredComposition } from "@design-axioms/layout";

const actions = registerAuthoredComposition(
  document.querySelector<HTMLElement>("#actions")!,
);
```

Your host container supplies the actual available inline space—no authored collision breakpoint or fixed width constant is required. Your application keeps ownership of element semantics, listeners, state, and visual styling.

## Attributes the application writes

| Attribute | On | Meaning |
| --- | --- | --- |
| `data-axm="Stack"` | a group | Its members stay in a column. |
| `data-axm="Shelf"` | a group | Its members stay in a row, which scrolls when it is too narrow. |
| `data-axm="Cluster"` | a group | Pure-CSS greedy inline wrapping (`flex-wrap: wrap`) for tags, pills, metadata chips, and action clusters. Must be isolated in `data-axm-atom="container"` if placed inside a `Switcher` or `Grid`. |
| `data-axm="Switcher"` | a group | Its members share one row when they all fit, and otherwise one column. |
| `data-axm="Grid"` | a group | Adaptive balanced, orphan-free 2D equal-track grid (`data-axm-columns="1".."12"`) capped by optional `data-axm-max-columns`, stepping down without single-item orphan rows. |
| `data-axm="PairList"` | a group | Content-driven CSS Grid `subgrid` key-value pairs (`aligned`) that switch atomically to a 1-column stack (`stacked`) when keys or `--axm-value-min-measure` no longer fit. |
| `data-axm-pair-row` | direct row inside `PairList` | A row container holding a key (`dt` or first child) and optional value (`dd` or second child). |
| `data-axm-key-wrap="allow"` | a `PairList` | Opts into wrapping keys capped at `--axm-key-ceiling` (default `0.4`) instead of triggering the default all-or-nothing atomic stack when a key exceeds the ceiling. |
| `data-axm="Shell"` | a group | Unified 1/2/3-region page shell that transitions the exact same `<aside popover="auto">` rails between sticky docked grid tracks and top-layer popovers based on `--axm-prose-min`, `--axm-nav-rail`, `--axm-outline-rail`, and `--axm-shell-gap`. |
| `data-axm-shell-region="primary" \| "main" \| "secondary"` | direct region inside `Shell` | Marks the primary navigation rail (`<aside popover="auto">`), main content region (`main`, required), and optional secondary outline rail (`<aside popover="auto">`). |
| `data-axm-shell-collapsed` | a `Shell` | Collapses a docked `primary` rail to disclosed mode (`2-outline` or `1`) without popping it into the top layer; also toggled symmetrically on wide viewports when invoking its native trigger (`commandfor` / `popovertarget`). |
| `data-axm="InlineSwitcher"` | an inline-breaking root | Wadler-Lindig inline switcher root (`installInline` via `@design-axioms/layout/inline`, or inside `<axiomatic-layout>`); optional `data-axm-inline-mode="proportional" \| "monospace"`. |
| `data-axm-inline="group" \| "break" \| "flat" \| "source" \| "line"` | inline switcher nodes | `group` is a breakable inline group (`data-axm-indent` delta), `break` is a conditional break slot (`data-axm-indent` explicit column/step or inherited group indent), `flat` is a flat-only separator hidden when its owning break activates, `source` stays `display: none` for canonical copy, and `line` marks independent monospace lines. |
| `data-axm-indent="<n>"` | inline `group` or `break` | Incremental indent delta on `[data-axm-inline="group"]` or explicit indent on `[data-axm-inline="break"]`, resolved into `--axm-inline-indent` as `<n>ch` (`monospace`) or `calc(<n> * var(--axm-inline-indent-step, 1.25em))` (`proportional`). |
| `data-axm-allocation="equal" \| "grow"` | a `Switcher` | `equal` gives all members matching Grid tracks (`n × max(member) + gaps`); `grow` shares extra row space across nested groups and `container` atoms from their starts while direct fixed/wrap atoms stay at their natural widths. When omitted, row members keep their starting sizes. |
| `data-axm-attachment="none" \| "fused" \| "tight" \| "related" \| "distinct" \| "section"` | a group | Semantic spacing override (`0 / 0.25× / 0.5× / 1× / 2× / 4×` of `--axm-space * --axm-density`; `fused` inline `0.375em` or `0.25×` when framed, `related` inline `max(1em, 1×)`, `distinct` inline `max(1.5em, 2×)`), overriding zero-specificity `data-axm-level` immediately without JS. |
| `data-axm-divider="row-only"` | a `Switcher` | Sets an arrangement-invariant row gap (`max(2.25em, 3 × --axm-space)`) and draws a centered `1px` `::before` hairline between authored members in row mode using `--axm-divider-color` / `--axm-border-decorative`. |
| `data-axm-enclosure="card"` | a group or surface | Coordinated card padding (`--axm-enclosure-pad-block`, `--axm-enclosure-pad-inline`), border (`--axm-enclosure-border` / `--axm-border-decorative`), and radius (`--axm-enclosure-radius`). |
| `data-axm-atom` | every other member | An action or label on one line at its natural width, such as a link or a button. |
| `data-axm-atom="wrap"` | wrappable member | A label, link, or breadcrumb that measures at its natural one-line width when space allows and wraps inside its slot when narrower in a column or Stack (scrolling unwrapped inside a Shelf). |
| `data-axm-atom="container"` | isolated subtree | Applies `container-type: inline-size`, fills its parent's slot, and draws its starting requirement from `--axm-start-measure` on its enclosing group (call `refresh()` after toggling `hidden`). May host an independent nested composition or `More` row. |
| `data-axm-readable-box` | inner text/content block | Bounds reading width to `--axm-readable-measure` (`65ch` default) independently of `--axm-start-measure` and outer equal-track allocation. |
| `hidden` | a group or an atom | The member takes no room and no gap. The others keep adapting. |

Every direct child of a `Stack`, `Shelf`, `Cluster`, `Switcher`, or `Grid` is another marked group or an atom (wrap text inside an atom rather than placing bare text directly inside a group). A `PairList` accepts `[data-axm-pair-row]` children, and a `Shell` accepts `[data-axm-shell-region]` children. Groups nest. An empty group and a group with one member are still groups.

Every other attribute beginning `data-axm-` (such as `data-axm-level`, `data-axm-arrangement`, `data-axm-pairs-layout`, `data-axm-shell-regions`, `data-axm-shell-state`, `data-axm-shell-close`, `data-axm-inline-state`, `data-axm-inline-active`, `data-axm-measuring`, `data-axm-mechanical`, `data-axm-ruler`) belongs to the package.

## `PairList` and `Shell`

### `PairList` (`data-axm="PairList"`)

`PairList` aligns multi-row key-value lists (such as API indexes or metadata tables) using CSS Grid `subgrid` without fixed `@container (min-width: 46rem)` breakpoints:

- **CSS-first SSR defaults:** Renders safely as a 1-column stack before JavaScript runs. When registered, the coordinator observes each live key element's border box directly through the shared `ResizeObserver` (zero DOM cloning, zero synchronous `getBoundingClientRect()` forced reflows, and zero inline-style mutation on live keys) and publishes `data-axm-pairs-layout="aligned" | "stacked"` and `--axm-pair-key-track`. Under `data-axm-key-wrap="allow"`, CSS Grid `fit-content(var(--axm-pair-key-track))` caps long keys at `--axm-key-ceiling` while letting keys unwrap smoothly as space grows.
- **D4 Long-Key Policy:** Switches atomically to `stacked` whenever `maxKeyNatural > keyCeiling * slotWidth` or `maxKeyNatural + gap + valueMin > slotWidth` (`--axm-value-min-measure` defaults to `26ch`; `--axm-key-ceiling` defaults to `0.4`). Add `data-axm-key-wrap="allow"` to cap `--axm-pair-key-track` at `keyCeiling * slotWidth` and allow wrapped keys.
- **Spacing:** Uses `--axm-gap-inline` and `--axm-gap-block`, integrating with `data-axm-attachment` and `--axm-space`.

### `Shell` (`data-axm="Shell"`)

`Shell` coordinates 1-, 2-, and 3-region documentation/app shells without cloning or reparenting DOM nodes:

- **Unified rail regions:** Mark `<aside id="..." popover="auto" data-axm-shell-region="primary">` and `data-axm-shell-region="secondary"` around `<main data-axm-shell-region="main">`. CSS custom properties `--axm-prose-min` (`24rem`), `--axm-prose-max` (`48rem`), `--axm-nav-rail` (`14.5rem`), `--axm-outline-rail` (`11.5rem`), `--axm-shell-gap` (`calc(3 * var(--axm-space, 8px))`), and `--axm-shell-sticky-top` (`1rem`) configure track sizing and docking thresholds.
- **Native HTML First (`commandfor` primary / `popovertarget` supported):** Prefer native HTML elements, attributes, and platform behaviors (`command="toggle-popover"` + `commandfor`, `popover="auto"`, `popovertarget`) over ARIA attributes (`aria-controls`) or custom JS bindings; reach for ARIA only when HTML has no native representation (`aria-expanded` on rail toggles, keeping accessible names stable across transitions). `Shell` discovers triggers solely from native `commandfor` / `popovertarget` attributes and never strips them from your buttons. Close buttons inside a rail (`command="hide-popover" commandfor="..."` or `popovertargetaction="hide"`) receive `data-axm-shell-close` and hide automatically when docked.
- **Symmetric wide collapse/re-dock (`CommandEvent`) & `axm-shell-change`:** When the viewport can dock `primary`, `Shell` intercepts native `CommandEvent` (`"command"` on `primary`) or legacy `popovertarget`-only clicks to toggle `data-axm-shell-collapsed` symmetrically (updating `aria-expanded` to `"false"` / `"true"` and restoring focus to the invoking trigger or `main` on collapse without popping into the top layer). At narrow `1`-region widths, native `popover="auto"` handles opening and `Escape` dismissal directly. Subsequent committed layout changes dispatch a non-bubbling `CustomEvent<ShellChangeDetail>("axm-shell-change")` on `[data-axm="Shell"]` (`{ regions, collapsed, primaryState, secondaryState, source }`), never spoofing native `ToggleEvent` on `<aside>`.
- **Standalone stylesheet (`@design-axioms/layout/shell.css`):** For hosts that only adopt `Shell` (alongside `@design-axioms/layout/style.css` or standalone), `@design-axioms/layout/shell.css` bundles the shared `[data-axm-mechanical]` primitives with `Shell` grid/popover rules.
- **Header agnosticism:** `Shell` manages only the `primary` / `main` / `secondary` content layout and rail triggers; top-bar navigation stays independent and can compose with a real `Switcher` (`<axiomatic-layout>`) or `More` (`@design-axioms/layout/more`).

## The stylesheet, first-paint defaults, and spacing

`@design-axioms/layout/style.css` is one self-contained stylesheet (no `@import` rules) wrapped in `@layer axm.layout` (with global `@property` registrations at top level) so it integrates into an application's cascade order while remaining usable standalone on a bare page. Load it in the document or shadow root that holds the composition. If your bundler emits a separate CSS file from the import, include it with `<link rel="stylesheet">`. It owns each group's flow, gap, overflow, and arrangement, and it keeps each atom on one line at its natural width.

Authored `[data-axm]` groups carry CSS-first geometry immediately: before registration—or without JavaScript—a `Stack` renders as a column, a `Shelf` renders as a scrolling row, a `Cluster` renders as a wrapping inline cluster, a `Switcher` renders safely as a column, a `Grid` renders safely as a 1-column grid, a `PairList` renders as a 1-column stack, and a `Shell` renders as a 1-column `main` grid with `[popover="auto"]` rails in the top layer without any application `:not([data-axm-arrangement])` or `:where(...)` fallback CSS. Your application only needs to keep JavaScript-only controls `disabled` until wired. Registration adds zero-specificity `data-axm-level` to refine `--axm-gap` across nesting levels, while explicit `data-axm-attachment` tiers override it cleanly in CSS.

Spacing follows nesting provisionally by default: a group's gap is one step larger than the largest gap inside it, in three steps of `8px`, `16px`, and `32px`. Set `--axm-space` to change the `8px` unit. Members of a row are at least `1em` apart unless an explicit attachment tier (such as `tight`) overrides `--axm-gap-inline`.

## Lifecycle (`<axiomatic-layout>` and `registerAuthoredComposition`)

### Declarative boundary (`<axiomatic-layout>`)

`<axiomatic-layout>` (`AxiomaticLayout`, registered via `defineAxiomaticLayout()` and on module load when `HTMLElement`/`customElements` exist; safe to import in Node/SSR) acts as an explicit inline-size container ownership boundary (`display: block; container-type: inline-size; min-inline-size: 0`), resetting inherited spacing and row-context variables on its interior children (`:where(axiomatic-layout, [data-axm-atom="container"]) > *`) without clobbering parent-resolved `--axm-start-measure-resolved` when acting as a `container` atom itself. It automatically calls `registerAuthoredComposition` on its root composition in `connectedCallback` (retrying once on `DOMContentLoaded` if defined while `readyState === "loading"` before streamed children parse), watches authored structural mutations (child additions/removals, authored `data-axm*` attributes, and `[hidden]` toggles while ignoring `[data-axm-mechanical]` probes and nested `<axiomatic-layout>` subtrees) via a microtask-coalesced `MutationObserver` so reactive framework updates (`{#each}`, React list updates) refresh automatically, and disposes everything in `disconnectedCallback`.

Direct-child contract for `<axiomatic-layout>`:

- **One root group (or empty):** accepts either zero element children (idle until populated) or a single root group (`data-axm="Stack" | "Shelf" | "Cluster" | "Switcher" | "Grid" | "PairList" | "Shell" | "InlineSwitcher"`).
- **Strict validation:** multiple element children, non-whitespace bare text, a non-group single child, or `data-axm` placed on `<axiomatic-layout>` itself throw before mutating the DOM. Wrap sibling groups in an outer `data-axm="Stack"` or separate `<axiomatic-layout>` boundaries.
- **Updates:** structural changes inside a connected `<axiomatic-layout>` trigger an automatic microtask-coalesced refresh; call `layout.refresh()` directly when you need immediate synchronous synchronization.

### Imperative registration (`registerAuthoredComposition`)

Register the outermost group once after mount, passing that group's `HTMLElement`. Inside a shadow root, load `@design-axioms/layout/style.css` inside that shadow root, pass the outermost group `HTMLElement` within the shadow root—not the `ShadowRoot` itself—and keep each registered composition within one DOM tree. Registration throws before changing anything if that element is not a group, if a group has a child that is neither a group nor an atom (including bare text), or if any of the elements already belongs to another registration.

Changes to labels, fonts, spacing (`--axm-space`), `hidden` visibility, and available host width update automatically.

Call `refresh()` after adding, moving, or removing a member, or after changing a group's `data-axm` kind. Call it where the application makes that DOM change: an event handler, a task, or an animation frame. It throws on the same conditions as registration and leaves the existing registration intact without rolling back the application's DOM edits.

Call `dispose()` when unmounting or stopping management. It removes every attribute and inert measurement box the package added and releases element ownership. To move an element between two registered compositions, call `refresh()` or `dispose()` on the composition it leaves before calling `refresh()` on the one it joins.

Load one copy of the package in a page. Registrations made through that copy share one `ResizeObserver` and one record of which registration owns each element.

## Keyboard access to scrollports

A plain `Stack` needs zero size observations. A registered `Shelf` uses the shared observer for keyboard accessibility only. Neither needs a sizing solver. For other scrolling content, use `<axiomatic-scroll>` or register the existing scrollport directly:

```ts
import "@design-axioms/layout/scroll.css";
import { registerScrollable } from "@design-axioms/layout/scroll";

const code = registerScrollable(document.querySelector("pre")!);
// Call code.refresh() after an external stylesheet change that resizes no watched box.
// Call code.dispose() on unmount.
```

```html
<axiomatic-scroll axis="inline">
  <table><!-- application-owned rows --></table>
</axiomatic-scroll>
```

The main entry and `style.css` already include this behavior and CSS. Both JS entries export `AxiomaticScroll`, `defineAxiomaticScroll`, `registerScrollable`, `ScrollableRegistration` and `ScrollAxis`. Importing either defines the element when custom elements are available and is safe during SSR. The element registers on connection and releases on disconnection. Its default `inline` axis scrolls horizontally; `block` and `both` reserve a stable scrollbar gutter. Supply a block-size limit for vertical scrolling. There is no implicit containment: use `data-axm-atom="container"` when the scrollport is a Switcher container member. Imperative registration leaves all overflow styling to you—always register the element that actually scrolls, not an outer wrapper whose child owns `overflow`.

This is a **Baseline-holdout bridge**: Chromium (`KeyboardFocusableScrollers`) and Firefox already place bare overflowing scrollports in the sequential Tab order, while WebKit still tracks the gap in Bugzilla `#190870` and `#277290`. Once WebKit ships native keyboard-focusable scrollers and `@design-axioms/interaction`'s behavioral Tab probe passes without the bridge, the JS focus-stop manager will be removed: `<axiomatic-scroll>` and `scroll.css` remain for CSS scrollport styling, and `registerScrollable(el)` becomes a no-op.

The bridge checks **computed** `auto`/`scroll` overflow and more than 2 CSS pixels of excess on that same axis. It adds `tabindex="0"` only when the region needs it and no rendered descendant already provides keyboard access (using `checkVisibility({ visibilityProperty: true })` so descendants hidden via `content-visibility: hidden` or inside a closed `<details>` do not suppress the stop). Note that macOS WebKit's plain `Tab` skips links and buttons unless Full Keyboard Access or `Option+Tab` is used; a scrollport containing rendered links already has an eligible descendant under the shared contract and does not receive a port stop. Nested ports are checked inside out. If the stop becomes unnecessary while focused, `tabindex="-1"` preserves focus until blur or renewed overflow. Authored `tabindex` (including `-1`), role and accessible name remain yours. A write to an owned `tabindex` takes it over, even if the value is unchanged. The bridge never moves focus or handles keys.

Size, subtree, font, resource-load and disclosure changes schedule a frame-batched check. Call `refresh()` on the element or registration for outside changes the port cannot observe, such as an inherited gap change at fixed dimensions. Registrations on one element share a writer; release each handle with `dispose()`. Load the stylesheet in the same document or shadow root as the port. In a clipping frame you can override the focus ring's `outline-offset` (for example, `-2px`).

## What keeps the arrangement right

A Switcher is decided from the natural widths of the atoms below it and the gaps between them. That holds within these boundaries. A composition outside them is unsupported, and the package reports nothing about it.

- **Independently sized host:** the host gives the outermost group an inline size that does not depend on the composition's height. A scrolling host with classic scrollbars needs `scrollbar-gutter: stable` so a scrollbar appearing when a Switcher stacks does not shrink the slot out from under it.
- **Natural, wrapped, or isolated container atoms:** visual styling (colors, padding, borders, typography) remains app-owned with zero margin (or coordinated via `data-axm-enclosure="card"`). Default `data-axm-atom` does not wrap, shrink, stretch, and has at least one nonzero rendered dimension (`0×0` means hidden). `data-axm-atom="wrap"` keeps natural single-line width whenever its slot fits and wraps cleanly inside its slot (`max-inline-size: 100%`) when narrower in a column or Stack (or scrolls unwrapped in a Shelf). `data-axm-atom="container"` isolates arbitrary content with `container-type: inline-size` and draws its starting width from `--axm-start-measure` resolved in its enclosing group's typography (call `refresh()` after toggling `hidden`). Use `data-axm-readable-box` with `--axm-readable-measure` (`65ch` default) when inner prose/title width should be bounded independently of `--axm-start-measure`.
- **Enclosed nested groups:** a nested group may carry length-resolved inline padding and border (for example via `data-axm-enclosure="card"`, measured automatically via an inert `enclosure` probe) with zero inline margin. Inside a `Stack` or `Switcher`, nested groups stay bounded by `max-inline-size: 100%`. Row allocation (`equal` / `grow`) and container starting widths propagate cleanly through nested `Stack`s and CSS-inherited rows.
- **Length gaps and measures:** a group's `column-gap`, nested inline padding/border, and `--axm-start-measure` resolve to lengths (percentage values are outside this contract).
- **Inert measurement `div` children:** a group accepts appended `div` children. They are inert and take no room, and they count for `:empty`, `:last-child`, child selectors, and DOM-reconciling frameworks. Containers with restricted children such as `<ul>` or `<table>` need a different integration; arbitrary framework reconciliation is not qualified.
- **One DOM tree, horizontal writing:** the composition is in horizontal writing mode and within one DOM tree.

Wrapping paragraphs or arbitrary prose (including prose ceilings), images or late-sizing content, and members whose width depends on a group's arrangement outside the `wrap` and `container` contracts are outside the core layout contract.

## `More` overflow row (`@design-axioms/layout/more`)

For application-owned action rows that move overflowing items behind a popover or chooser trigger, the package exposes:

- `@design-axioms/layout/more` (`installMore`, `partAttribute`, `disclosingAttribute`, `RowParts`, `More`)
- `@design-axioms/layout/more.css` (a standalone stylesheet; import it explicitly whenever using `More`, as it is not included in `@design-axioms/layout/style.css`)

`installMore(parts, preferred?)` accepts `{ row, trigger, panel, members }` where `panel` is a native `popover` child of `row` (kept `inert` while closed without interfering with native `Escape` focus return, and using `ParentNode.moveBefore()` when supported). `slot` and `gapMeasure` are optional—when omitted, `installMore` appends inert, `aria-hidden="true"` measurement boxes (`<li>` inside `<ul>`/`<ol>`/`<menu>`, `<div>` otherwise) and removes them cleanly on `dispose()` (app-supplied boxes remain untouched). The returned `More` controller exposes `mark(preferred)`, `whenDecided(callback, signal?)`, and `dispose()`.

`@design-axioms/layout/more` shares the document's single `ResizeObserver` coordinator, element ownership ledger (`claims.ts`), and cross-container observer depth registry with `@design-axioms/layout`, so a `More` row hosted inside a `data-axm-atom="container"` adapts safely inside nested `Switcher` compositions without `ResizeObserver` loops or claim conflicts.

## `InlineSwitcher` (`@design-axioms/layout/inline`)

For Wadler-Lindig `suffixBeforeBreak` inline group breaking in proportional or monospace contexts (such as breadcrumbs, signatures, metadata chains, or syntax-highlighted code lines), the package exposes:

- `@design-axioms/layout/inline` (`installInline`, plus `InlineMode`, `InlineOptions`, `InlineRegistration`, `InlineGroupReport`, `InlineReport`)
- `@design-axioms/layout/inline.css` (a standalone stylesheet bundling `[data-axm-mechanical]` primitives with `[data-axm="InlineSwitcher"]` and `[data-axm-inline]` rules; import it explicitly whenever using `InlineSwitcher`, as it is not included in `@design-axioms/layout/style.css`)

```ts
import "@design-axioms/layout/inline.css";
import { installInline } from "@design-axioms/layout/inline";

const inline = installInline(root, {
  mode: "proportional", // or "monospace" (default: data-axm-inline-mode === "monospace" ? "monospace" : "proportional")
});
```

- **Declarative grammar & zero DOM text mutation:** `[data-axm-inline="group"]` toggles `data-axm-inline-state="flat" | "break"`, `[data-axm-inline="break"]` receives `data-axm-inline-active` (even when nested inside syntax-highlighting `<span>`s) and `--axm-inline-indent`, `[data-axm-inline="flat"]` hides when its break activates, and `[data-axm-inline="source"]` stays `display: none` so canonical `textContent` copy remains invariant. `[data-axm="InlineSwitcher"]` works bare via `installInline(root, options?)` or inside `<axiomatic-layout>`.
- **Proportional vs. monospace modes:** `"proportional"` caches `Range.getBoundingClientRect()` flat widths in one `[data-axm-measuring="flat"]` pass (invalidated on `refresh()`, `document.fonts.ready`/`loadingdone`, or indent probe resize) and measures indent steps via a zero-height `inline-indent` probe (`var(--axm-inline-indent-step, 1.25em)`). `"monospace"` injects a mechanical `100ch` `inline-ruler` (`aria-hidden="true"`, `data-uncopied=""`) and counts UTF-16 lengths (ignoring `[data-axm-inline="source"]`, `[data-uncopied]`, and `options.ignoreElement`) across `root` or independent line containers (`options.lines` or `[data-axm-inline="line"]`), supporting `options.availableWidth` and `options.observeTargets`.
- **Shared observer & clean disposal:** uses a shared per-document `ResizeObserver` coordinator filtered by `inlineSize` delta `>= 0.25px` (rAF-coalesced). `dispose()` removes all owned attributes (`data-axm-inline-state`, `data-axm-inline-active`, `--axm-inline-indent`, `data-axm-measuring`), removes injected probes, unregisters observers, and aborts font listeners.

## Building a local archive from source

To build and pack a local archive from a checkout of the Axiomatic repository (using the repository's pinned Node 24 and pnpm 10.26.2 development toolchain):

```sh
pnpm install --frozen-lockfile
pnpm --filter @design-axioms/layout pack --pack-destination /tmp
```

This writes `design-axioms-layout-<version>.tgz`, named for the `version` in `packages/layout/package.json`. The archive holds this README, `LICENSE-MIT`, `LICENSE-APACHE`, the built ES modules (including shared chunks and the `More` and `Inline` subpaths) with their TypeScript declarations, and the built stylesheets (`dist/style.css`, `dist/shell.css`, `dist/more.css`, `dist/inline.css`) with a declaration that lets TypeScript check their imports. All implementation sources live inside this package: `index.ts`, `more.ts`, `inline.ts`, `style.css`, `shell.css`, `more.css`, `inline.css`, and `internal/`.
