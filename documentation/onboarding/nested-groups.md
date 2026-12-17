# Nested groups, allocation, and PairList

Once a single Switcher works in your app, you can compose multi-level hierarchies, choose how rows share spare space, isolate complex subtrees, and align key-value lists using the same `@design-axioms/layout` stylesheet and shared observer.

## 1. The six core primitives (`Stack`, `Shelf`, `Cluster`, `Switcher`, `Grid`, `PairList`)

Every group declares one `data-axm` arrangement:

- **`Stack`** (pure CSS) keeps its members in one vertical column.
- **`Shelf`** (pure CSS) keeps its members in one horizontal row, scrolling horizontally when narrower than its members.
- **`Cluster`** (pure CSS) greedily wraps inline tags, chips, and compact actions (`flex-wrap: wrap`). Isolate a `Cluster` inside `data-axm-atom="container"` with `--axm-start-measure` if you place it inside a `Switcher` or `Grid`.
- **`Switcher`** (adaptive 1D) puts all of its members in one row when they fit and all of them in one column otherwise.
- **`Grid`** (adaptive 2D) lays out equal-track cards or stat tiles into balanced, orphan-free column counts (for example `6 → 3 → 2 → 1` instead of `5+1` or `4+2`), bounded by optional `data-axm-max-columns`.
- **`PairList`** (adaptive 2D) aligns key-value rows across a shared CSS Grid `subgrid` key column whenever keys and values fit, and switches atomically to a 1-column stack otherwise.

Nest a group directly inside another group whenever a subset of controls belongs together. Here, the primary action sits beside a secondary Switcher so the outer row can stack first while the secondary controls stay in one row until they also run out of space:

```html
<axiomatic-layout>
  <nav data-axm="Switcher" data-axm-attachment="distinct" aria-label="Session">
    <a data-axm-atom href="#session">Open investigation session</a>
    <div data-axm="Switcher" data-axm-attachment="related">
      <a data-axm-atom href="#runs">Other runs</a>
      <a data-axm-atom href="#alert">Alert in Vercel</a>
      <button data-axm-atom type="button" aria-pressed="false">
        Follow investigation
      </button>
    </div>
  </nav>
</axiomatic-layout>
```

Spacing scales automatically with nesting (`data-axm-level`), or you can declare explicit semantic spacing with `data-axm-attachment="tight" | "related" | "distinct" | "section"` and add `data-axm-divider="row-only"` for a centered hairline divider that appears only in row mode (see [Split File Heading](/studies/showcase/#specimen-1) in the Living Architecture Showcase).

## 2. Atom modes: natural, wrapping, and container

Every direct child of a `Stack`, `Shelf`, or `Switcher` must be either another marked group or an atom:

- **`data-axm-atom`** (default): single-line action or short label measured at its natural width (`white-space: nowrap`, zero inline margin).
- **`data-axm-atom="wrap"`**: measures at its natural one-line width when room exists, and wraps cleanly within its slot (`max-inline-size: 100%`) when narrower in a column or `Stack` (while scrolling unwrapped in a `Shelf`). Good for breadcrumbs and long link titles.
- **`data-axm-atom="container"`**: establishes an isolated `container-type: inline-size` subtree whose starting row width comes from `--axm-start-measure` on its enclosing group. Useful for hosting an independent nested `<axiomatic-layout>` composition or a `@design-axioms/layout/more` row inside a Switcher. Call `refresh()` after toggling `hidden` on a container atom.

```html
<axiomatic-layout>
  <div
    data-axm="Switcher"
    data-axm-attachment="distinct"
    data-axm-divider="row-only"
  >
    <ol class="breadcrumb" aria-label="Breadcrumb" data-axm-atom="wrap">
      <li><a href="#files">Files</a></li>
      <li><a href="#layout">packages/layout</a></li>
      <li aria-current="page">index.ts</li>
    </ol>
    <nav data-axm="Switcher" data-axm-attachment="related" aria-label="File">
      <a data-axm-atom="wrap" href="#guide">Guide</a>
      <a data-axm-atom="wrap" href="#github">GitHub</a>
    </nav>
  </div>
</axiomatic-layout>
```

## 3. Row allocation: `equal` and `grow`

By default, members of a `Switcher` keep their starting sizes when arranged in a row. Add `data-axm-allocation` to control how spare row width is shared:

- **`data-axm-allocation="equal"`**: gives every member an equal CSS Grid track (`n × max(member) + gaps`). Direct fixed and `wrap` atoms stay at their natural width inside their track (`justify-self: start`), while enclosed card groups fill their equal tracks.
- **`data-axm-allocation="grow"`**: shares extra row width across nested groups and `data-axm-atom="container"` members from their starting sizes (`flex: 1 0 ...`), while direct fixed and `wrap` atoms keep their natural widths.

Enclosed nested groups can also carry length-resolved inline padding and borders (or `data-axm-enclosure="card"`), and inner text blocks can bound line length independently with `data-axm-readable-box` and `--axm-readable-measure`:

```html
<axiomatic-layout>
  <nav
    class="chapter-nav"
    aria-label="Chapter pagination"
    data-axm="Switcher"
    data-axm-allocation="equal"
    data-axm-attachment="distinct"
    style="--axm-start-measure: 22ch; --axm-readable-measure: 36ch;"
  >
    <a
      href="#prev"
      rel="prev"
      data-axm="Stack"
      data-axm-attachment="tight"
      data-axm-enclosure="card"
    >
      <small data-axm-atom>Previous</small>
      <span data-axm-atom="wrap" data-axm-readable-box>
        Action bars with Switcher
      </span>
    </a>
    <a
      href="#next"
      rel="next"
      data-axm="Stack"
      data-axm-attachment="tight"
      data-axm-enclosure="card"
    >
      <small data-axm-atom>Next</small>
      <span data-axm-atom="wrap" data-axm-readable-box>
        Shells, overflow, and inline breaking →
      </span>
    </a>
  </nav>
</axiomatic-layout>
```

Explore this live in [Chapter Navigation Cards](/studies/showcase/#specimen-2) and the [Sizing & Composition study](/studies/sizing/).

## 4. Aligned key-value lists with `PairList`

Use `data-axm="PairList"` for API symbol indexes, property tables, and metadata lists that should align their keys in one shared column using CSS Grid `subgrid` whenever keys and values both fit—and switch atomically to a 1-column stack when they do not:

```html
<axiomatic-layout>
  <dl
    class="api-index"
    data-axm="PairList"
    style="--axm-value-min-measure: 26ch; --axm-key-ceiling: 0.4;"
  >
    <div data-axm-pair-row>
      <dt><code>registerAuthoredComposition</code></dt>
      <dd>Attaches the shared ResizeObserver to an application-owned group.</dd>
    </div>
    <div data-axm-pair-row>
      <dt><code>defineAxiomaticLayout</code></dt>
      <dd>Registers the declarative <code>&lt;axiomatic-layout&gt;</code> element.</dd>
    </div>
  </dl>
</axiomatic-layout>
```

- **CSS-first default:** Renders as a 1-column stack before JavaScript runs; registration observes each live key's border box directly through the shared `ResizeObserver` (without cloning DOM, mutating live keys, or forcing synchronous layout) and publishes `data-axm-pairs-layout="aligned" | "stacked"` and `--axm-pair-key-track`.
- **Long-key ceiling:** By default, if the widest natural key exceeds `--axm-key-ceiling` (`0.4` of slot width) or leaves less than `--axm-value-min-measure` (`26ch`) for values, the whole list switches cleanly to `stacked`. Add `data-axm-key-wrap="allow"` on the `PairList` to cap the key track at the ceiling and wrap long keys instead.

Try short vs. long identifiers and `data-axm-key-wrap="allow"` live in [Aligned Multi-Row Pairs](/studies/showcase/#specimen-5).

## 5. Recipes outside the core primitives (dense trees & hanging leads)

Two common interface patterns do **not** need custom `data-axm` primitives—writing them directly in CSS keeps the core primitive set small and avoids bundling product-specific chrome into layout:

### Hanging-indent lead row (`Lead`)

For a status dot, icon, or short label aligned beside wrapping text, use a 4-line CSS Grid:

```css
.lead-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: baseline;
  column-gap: var(--axm-gap-inline, 0.5rem);
}
```

### Dense interactive trees and sidebars (2-edge full-bleed recipe)

When single-line interactive rows sit at WCAG `24px` fine-pointer (or `44px` coarse-pointer) target floors with `12–13px` labels, the invisible hit-target and leading air already exceeds $1.2\times$ the glyph cap-height ($\rho_{\text{air}} > 1.2$). At that density, buying grouping with vertical whitespace makes lists feel sparse and detached. Instead:

1. **Pack rows at `row-gap: 0px`** inside a flex column (or `Stack`), keeping `--row-min-block: 24px` (fine) and `44px` under `@media (pointer: coarse)`.
2. **Keep rows full-bleed and indent via `padding-inline-start`** (`calc(8px + var(--depth, 0) * 16px)`) so focus rings, gutter marks, and trailing action columns stay on two clean outer edges.
3. **Gate guide rails on multi-item branches (`k >= 2`)** using `:has(> .child:nth-child(2))::before` painted inside the reserved indent slot, so singleton rows never carry floating vertical lines that compete with active-selection bars.
4. **Add an exit break only around expanded subtrees** (`.unit:has(> .children) { margin-block: 4px; }`) so flat leaf peers pack contiguously while expanded branches stay distinct from the next peer.

[Next: Shells, overflow, and inline breaking](shells-and-overflow.md).
