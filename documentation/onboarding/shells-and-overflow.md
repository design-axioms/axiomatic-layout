# Shells, overflow, and inline breaking

Beyond action bars and grids, `@design-axioms/layout` ships three composable mechanisms for full page structure, overflowing action strips, and inline code or breadcrumb wrapping—all sharing the same per-document `ResizeObserver` and zero-cloning DOM model.

## 1. Unified 1/2/3-region page shells (`Shell`)

`data-axm="Shell"` coordinates a required `main` region alongside optional `primary` (navigation) and `secondary` (outline) rails. The exact same `<aside popover="auto">` DOM nodes dock as sticky CSS Grid tracks when space allows and disclose as native top-layer popovers when narrower—preserving focus and never cloning navigation trees.

Wire rail triggers with standard HTML Invoker Commands (`command="toggle-popover"` + `commandfor`, with `popovertarget` also supported):

```html
<header class="topbar">
  <button
    type="button"
    command="toggle-popover"
    commandfor="site-nav"
    popovertarget="site-nav"
  >
    Navigation
  </button>
  <button
    type="button"
    command="toggle-popover"
    commandfor="page-outline"
    popovertarget="page-outline"
  >
    On this page
  </button>
</header>

<axiomatic-layout>
  <div
    data-axm="Shell"
    style="--axm-prose-min: 24rem; --axm-nav-rail: 14.5rem; --axm-outline-rail: 11.5rem;"
  >
    <aside id="site-nav" popover="auto" data-axm-shell-region="primary">
      <nav aria-label="Documentation">
        <a href="#overview" aria-current="page">Overview</a>
        <a href="#api">API reference</a>
      </nav>
    </aside>

    <main data-axm-shell-region="main">
      <h1>Page title</h1>
      <p>Main document prose…</p>
    </main>

    <aside id="page-outline" popover="auto" data-axm-shell-region="secondary">
      <nav aria-label="On this page">
        <a href="#overview">Overview</a>
        <a href="#api">API reference</a>
      </nav>
    </aside>
  </div>
</axiomatic-layout>
```

- **Zero breakpoints:** Track docking derives directly from `--axm-prose-min`, `--axm-nav-rail`, `--axm-outline-rail`, and `--axm-shell-gap`.
- **Wide collapse and events:** Triggering a docked `primary` rail toggles `data-axm-shell-collapsed` cleanly via native `CommandEvent` without opening a popover; subsequent layout transitions dispatch a non-bubbling `axm-shell-change` event (`ShellChangeDetail`).
- **Header agnostic:** `Shell` owns only the `primary` / `main` / `secondary` regions. Compose your top bar independently with a `Switcher` or `More` row. If you only need `Shell` styles, import `@design-axioms/layout/shell.css` standalone.

Explore docked, disclosed, collapsed, and focus-continuity transitions in [Unified 1/2/3-Region Page Shell](/studies/showcase/#specimen-4).

## 2. Overflow rows with `@design-axioms/layout/more`

When a horizontal tab strip or toolbar must stay one line and park overflowing items behind a **More** popover (while keeping the active or preferred item inline), import the `@design-axioms/layout/more` subpath and its standalone stylesheet `@design-axioms/layout/more.css`:

```html
<nav id="file-tabs" aria-label="Source files">
  <a class="tab" href="#index" aria-current="page">index.ts</a>
  <a class="tab" href="#more">more.ts</a>
  <a class="tab" href="#inline">inline.ts</a>
  <a class="tab" href="#pkg">package.json</a>
  <button
    type="button"
    id="tabs-trigger"
    popovertarget="tabs-panel"
    aria-label="More files"
  >
    More ▾
  </button>
  <div id="tabs-panel" popover="auto"></div>
</nav>
```

```ts
import "@design-axioms/layout/more.css";
import { installMore } from "@design-axioms/layout/more";

const row = document.querySelector<HTMLElement>("#file-tabs")!;
const trigger = document.querySelector<HTMLButtonElement>("#tabs-trigger")!;
const panel = document.querySelector<HTMLElement>("#tabs-panel")!;
const members = Array.from(row.querySelectorAll<HTMLElement>(".tab"));

const more = installMore(
  { row, trigger, panel, members },
  members.map((_, index) => index === 0),
);

// Update preferred items (for example when selection changes):
// more.mark(nextPreferred);
// more.whenDecided(() => { ... });
// more.dispose();
```

`installMore` keeps `panel` `inert` while closed, uses `ParentNode.moveBefore()` when available to preserve focus and selection, and shares the document's single `ResizeObserver` coordinator and ownership ledger with `@design-axioms/layout`—so a `More` row works cleanly inside a `data-axm-atom="container"` atom.

Explore this live in [Overflow Tab Bar (More)](/studies/showcase/#specimen-3).

## 3. Adaptive inline breaking with `@design-axioms/layout/inline`

For breadcrumbs, TypeScript signatures, and metadata chains that should stay flat on one line when they fit and break into indented lines when they do not—without mutating DOM text nodes—import `@design-axioms/layout/inline` and `@design-axioms/layout/inline.css`:

```html
<div id="signature" data-axm="InlineSwitcher">
  <span data-axm-inline="group" data-axm-indent="1"
    ><span>registerAuthoredComposition(</span><span data-axm-inline="break"></span
    ><span>root: HTMLElement</span><span data-axm-inline="break"><span data-axm-inline="flat"> </span></span
    ><span>)</span></span
  >
</div>
```

```ts
import "@design-axioms/layout/inline.css";
import { installInline } from "@design-axioms/layout/inline";

const root = document.querySelector<HTMLElement>("#signature")!;
const inline = installInline(root); // default mode: "proportional" (or { mode: "monospace" })

// Call inline.refresh() after DOM edits, and inline.dispose() on unmount.
```

- **`data-axm-inline="group"`** marks a breakable group (optional `data-axm-indent="<n>"` increment).
- **`data-axm-inline="break"`** marks a conditional line break; optional **`data-axm-inline="flat"`** holds a separator shown only while flat (such as a space).
- **`data-axm-inline="source"`** stays hidden (`display: none`) when you want canonical copy text separate from display punctuation.
- **Two modes:** `"proportional"` (default) measures flat ranges once per typography change, while `"monospace"` (`mode: "monospace"` or `data-axm-inline-mode="monospace"`) measures columns against a `100ch` ruler for code blocks.

Explore proportional breadcrumbs, signatures, and metadata chains in [Proportional InlineSwitcher](/studies/showcase/#specimen-6).

## Supported boundaries and further reference

- **DOM ownership & measurement boxes:** Registered groups append inert, `aria-hidden="true"` measurement children (removed on `dispose()`). Attach to subtrees whose child lists your app manages directly rather than containers with restricted child models (`<ul>`, `<table>`) or framework-reconciled child lists.
- **Outside this alpha:** Arbitrary wrapping prose ceilings, late-sizing images, percentage-based gaps/`--axm-start-measure`, and vertical writing modes remain open design work.
- **Full reference:** Browse the compiler-backed API pages for [`@design-axioms/layout`](/modules/index.html), [`@design-axioms/layout/more`](/modules/more.html), and [`@design-axioms/layout/inline`](/modules/inline.html), or read the complete attribute contract in [the package README](../../packages/layout/README.md).
