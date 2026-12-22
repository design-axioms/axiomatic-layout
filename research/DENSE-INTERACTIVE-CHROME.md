# Dense Interactive Chrome: Prior Art, Visual Semiotics, and Architectural Distillation

> **Status:** Historical research synthesis & architectural distillation record (15 December 2026). **Distillation outcome shipped:** `@design-axioms/layout` retired `Lead` and `RowList` and consolidated onto six core `Kind`s (`Stack`, `Shelf`, `Switcher`, `PairList`, `Grid`, `Cluster`).  
> **Inciting evidence:** Real-app dogfooding across `locald-dashboard` (`Rack.svelte`), `workbench` (`.work-row` Inbox/Projects), and `daily` (`ActiveDelegatesBand`, `PrFlowRail`, `CommitmentsColumn`).  
> **Sources:** Seat 1 Prior-Art & Visual Semiotics Study (Astra, grounded in VS Code, Zed, macOS Finder, Xcode, Linear, and Stripe) and Seat 2 Formal Algebra & Distillation Audit.

---

## 1. Why This Study Exists

In 48 hours of rapid dogfooding, `@design-axioms/layout` grew from four core primitives to eight `Kind`s (`Stack`, `Shelf`, `Switcher`, `Grid`, `PairList`, `Lead`, `Cluster`, `RowList`). When we put `RowList` onto `locald-dashboard`'s `Rack.svelte` sidebar, the rendered result proved that adding a widget-shaped primitive was still high-polish whack-a-mole:

- Across 8 single-service projects (`bench` → `workbench`), `RowList` recovered only **29 image pixels** (533 px → 504 px) while inserting eight floating `|` vertical marks that competed directly with the active-selection indicator (`| All project logs`).
- Childless leaf peers (`agent-platform-plan`, `scb` under `Needs attention`) remained ~43 px apart because a uniform container gap/margin treated flat leaves identically to expanded multi-row projects.
- Stacked container indent + rail border + rail padding + row padding + icon slot created **three staggered left edges** instead of a clean parent/child alignment pair.

This document establishes the theoretical foundation for dense interactive chrome and distills `@design-axioms/layout` back to a minimal, orthogonal basis.

---

## 2. Prior-Art Teardown: How Six Developer Interfaces Spend Their Rows

| Specimen | Fine-Pointer Pitch & Indent | Grouping & Hierarchy Mechanism |
|---|---|---|
| **VS Code Explorer** | **22 CSS px** pitch; **8 CSS px** per depth (configurable 4–40) | **Compact Folders** folds single-child *directory chains* (a folder with one file still shows both). Indent guides default to `onHover` (hovering the tree reveals inactive guides; active branch has its own rule). Selection plate + disclosure triangle + file icon carry distinct meanings. |
| **Zed Project Panel** | **26 logical px** default pitch (24 px label + 2 × 1 px borders); **20 px** per depth | Folds single-child directory chains. Guides default to `always` over branch runs (active branch distinct). Folder icons, indentation, status color, and sticky ancestor headers carry hierarchy rather than vertical gaps. |
| **Finder Sidebar (macOS 26.7.3)** | **20 pt** row height, **0 pt** vertical intercell spacing, **14 pt** per level | Subdued section headings + aligned icon/label pairs + system source-list selection plate. No ancestry rails — destinations answer *"where can I go?"* |
| **Xcode Project Navigator (27.3)** | **20 pt** row height, **0 pt** vertical intercell spacing, **14 pt** per level | **Identical geometry to Finder**, but communicates structural containment via disclosures, item-type icons, and successive label starts without persistent branch rails. |
| **Linear Issue List** | **40 CSS px** pitch; **36 px** group headers (public specimen) | Property group header + count; hover plate + keyboard highlight; explicit selection for bulk action. Linear's own redesign explicitly removed accumulated low-contrast separators that had begun obscuring relationships. |
| **Stripe Dashboard Payments** | Flat register (no depth indent) | One record per payment with shared comparison columns and a predictable right-edge overflow menu; underlying events stay in detail rather than multiplying rows. |

### Key Takeaways from Prior Art
1. **Identical geometry serves different product semantics:** Finder and Xcode archive the exact same `20 pt` / `0 pt` / `14 pt` metrics while performing different jobs. Layout can align edges; it cannot decide product IA.
2. **Guides earn their space only when tracing an ancestor across intervening rows:** A short `|` next to a single child directly below its parent has **zero information entropy** — the parent and child are already adjacent, so the stroke adds clutter and collides with active-location markers.
3. **Dense trees pack at `0px` vertical gap and spend horizontal alignment + luminance:** None of the six specimens tries to buy tree grouping inside `20–26px` interactive rows with large vertical whitespace gaps.

---

## 3. Formal Algebra: Where Proximity Mathematically Retires

```mermaid
flowchart LR
    H["Interactive Row Height H<br/>(24px fine / 44px coarse)"] --> A["Irreducible Ink Air<br/>A_floor = H - h_cap"]
    A --> R["Optical Air Ratio<br/>rho_air = A_floor / h_cap"]
    R -->|"rho_air <= 1.2<br/>(e.g. 16px prose)"| P["Proximity Viable<br/>Use Stack attachment ratios"]
    R -->|"rho_air > 1.2<br/>(24px fine = 1.55, 44px coarse = 3.68)"| N["Proximity Retires (row-gap: 0px)<br/>Switch to Bertin Non-Proximity Channels"]
    N --> B1["Strict 2-Edge Full-Bleed Alignment<br/>padding-inline-start by --depth"]
    N --> B2["Luminance & Weight Contrast<br/>text-high parent / text-subtle child"]
    N --> B3["Cardinality-Gated Guides<br/>rails only when k >= 2 or active branch"]
```

### A. Optical Air Ratio ($\rho_{\text{air}}$) and the Proximity-Viability Boundary
For unframed single-line interactive rows of border-box height $H = \max(1\text{lh},\; H_{\min})$ and glyph cap-height $h_{\text{cap}}$, adjacent rows at `row-gap: 0px` already contain an irreducible ink-to-ink air floor:

$$A_{\text{floor}} = H - h_{\text{cap}}, \qquad \rho_{\text{air}} = \frac{A_{\text{floor}}}{h_{\text{cap}}}$$

- **Fine (`24px` WCAG 2.5.8 target, `13px` UI text, $h_{\text{cap}} \approx 9.4\text{px}$):** $A_{\text{floor}} = 14.6\text{px}$, $\rho_{\text{air}} = \mathbf{1.55}$. Buying a $1.5\times$ ink-to-ink ratio by whitespace alone requires $g_{\text{outer}} \ge 7.3\text{px}$ (`31.3px` pitch) and $g_{\text{section}} \ge 18.3\text{px}$ (`42.3px` pitch).
- **Coarse (`44px` touch target, `13px` text):** $A_{\text{floor}} = 34.6\text{px}$, $\rho_{\text{air}} = \mathbf{3.68}$. Buying $1.5\times$ by whitespace requires $g_{\text{outer}} \ge 17.3\text{px}$ (`61.3px` pitch) — a broken void.

**Boundary rule (extending `SPACING-ALGEBRA.md` Law 2):** Proximity grouping is optically viable while $\rho_{\text{air}} \lesssim 1$ (e.g., `16px` prose at `1.5` leading). Whenever interactive target floors force $\rho_{\text{air}} > 1.2$, **proximity retires (`row-gap: 0px`)** and grouping delegates to Bertin's non-proximity channels:
1. **Strict 2-edge alignment on full-bleed rows:** Keep every row full-bleed (so hover/selection plates and active bars align on one vertical track) and indent content via `padding-inline-start: calc(var(--row-pad) + var(--depth, 0) * var(--indent))`. An optional guide paints *inside* the reserved indent slot without shifting any label.
2. **Luminance & weight contrast (Color):** Parent rows carry higher weight/luminance (`text-high`), child rows and subtitles recede (`text-subtle`).
3. **Cardinality-gated or active-branch guides:** Never paint resting rails for singletons ($k = 1$) or shallow 2-level lists where they compete with the active-selection marker.

### B. Heterogeneous Peer List Corollary (Pairwise Boundary Strength)
`SPACING-ALGEBRA.md` Law 1 defines $b_{\text{eff}}(G, \alpha)$ as a group-level scalar for CSS `gap`. In heterogeneous lists mixing **childless leaves** (`agent-platform-plan`, `scb`) with **expanded compound subtrees** (`bench [web, worker]`), uniform `gap` detaches flat leaves into orphans.

Grouping contrast across adjacent visible siblings $(m_i, m_{i+1})$ is fundamentally **pairwise**:

$$b_{\text{pair}}(m_i, m_{i+1}, \alpha) = \min\!\left(4,\; \max\!\left(b(G),\; 1 + \max\!\big(b_{\text{vis}}(m_i, \alpha),\; b_{\text{vis}}(m_{i+1}, \alpha)\big)\right)\right)$$

- **Leaf + Leaf** ($b_{\text{vis}} = -\infty$): packs at base peer pitch $b(G)$.
- **Compound + Leaf / Compound + Compound**: receives an **exit boundary** (`margin-block-start` gated in pure CSS via `:has(> .children:not([hidden])) + :not([hidden])`, zero JS) so the following sibling is never absorbed as the last child of the preceding branch.
- **Law 3 scope clarification:** `margin: 0` governs homogeneous groups owned by scalar `gap`; heterogeneous peer lists use scoped pairwise sibling deltas or retire proximity at `gap: 0px`.

---

## 4. Six Falsifiable Principles for Dense Interactive Chrome

1. **Give an independent row to an independent choice.** Repeated healthy `>_ web` sub-rows are an IA decision, not a spacing problem; validate compact singleton presentation on real navigation tasks (open project vs. scope logs vs. open URL vs. spot failure).
2. **Assign spacing to the relationship across the visible edge.** Headings attach forward, subtitles attach inward to their parent's click target, leaf peers pack contiguously, and exit boundaries belong *after* expanded branches — never unconditionally on every wrapper.
3. **Treat ink distance as a budget, not a universal perceptual threshold.** Use $A_{\text{floor}} = H - h_{\text{cap}}$ to understand why `gap: 0px` still looks airy; do not inflate whitespace to chase `1.5×` when alignment and typographic weight already establish parentage.
4. **A guide rail must resolve an ancestry question that survives ordinary alignment.** A floating stroke beside a single child directly under its parent resolves nothing and competes with active-selection bars.
5. **Give stable, non-competing meanings to position, value, and shape across states.** Current location, keyboard focus, hover surface, and error/status condition must remain simultaneously distinguishable in light, dark, and Forced Colors.
6. **Qualify target usability and reading density separately.** Inspect every actionable control (primary button, Open link, Options button) independently at fine pointer, coarse pointer, and `200%` text zoom.

---

## 5. Architectural Distillation of `@design-axioms/layout`

```mermaid
flowchart TD
    Core["@design-axioms/layout Core (6 Orthogonal Primitives)"]
    Core --> CSS["Pure-CSS 1D Flow (Zero JS)"]
    Core --> Adapt["Coordinator-Driven Adaptive (1 Shared ResizeObserver)"]
    CSS --> Stack["Stack (block)"]
    CSS --> Shelf["Shelf (inline scroll)"]
    CSS --> Cluster["Cluster (inline wrap)"]
    Adapt --> Switcher["Switcher (atomic N -> 1)"]
    Adapt --> Grid["Grid (2D balanced)"]
    Adapt --> PairList["PairList (key-track align)"]

    Recipes["Documented CSS Recipes (Outside Core Kind)"]
    Recipes --> Lead["Lead (4-line hanging-indent grid)"]
    Recipes --> Tree["Dense Tree / Feed (Stack gap:0 + Color + Interaction)"]
```

Both seats unanimously converged on a **6-primitive minimal orthogonal basis** and retiring `RowList` and `Lead` from core `Kind`s:

| Primitive | Category | Decision | Rationale |
|---|---|---|---|
| **`Stack`** | Pure-CSS 1D | **Keep in core** | Irreducible block progression (including `gap: 0px` contiguous rows). |
| **`Shelf`** | Pure-CSS 1D | **Keep in core** | Irreducible unbroken inline scrolling run. |
| **`Cluster`** | Pure-CSS 1D | **Keep in core (fix coordinator bug)** | Irreducible greedy inline wrapping (`flex-wrap: wrap`). Remove from `authored-elements.ts` unwrapped row-summing; isolate via `data-axm-atom="container"` if placed inside a `Switcher`. |
| **`Switcher`** | Adaptive 1D | **Keep in core** | Irreducible atomic row ↔ column fit decision on shared `ResizeObserver`. |
| **`Grid`** | Adaptive 2D | **Keep in core** | Irreducible balanced, orphan-free equal-track 2D arrangement. |
| **`PairList`** | Adaptive 2D (specialized) | **Keep in core (audited)** | Irreducible cross-row aligned key-track ↔ atomic stack fallback. Replaced `measureElementNaturalWidth` forced-reflow probe with direct live-key `ResizeObserver` border-box observation and CSS Grid `fit-content()` ceiling capping under `data-axm-key-wrap="allow"`. |
| **`Lead`** | CSS recipe | **Demote from `Kind` → documented CSS recipe** | 4-line fixed-arity (`auto minmax(0, 1fr)`) hanging-indent pattern; doesn't need `Kind` registration or coordinator sums. |
| **`RowList`** | Widget / recipe | **Retire from core `Kind`s** | Bundled tree indent, outer gaps, rails, dividers, row padding, and `:focus-visible` outlines (104 lines, 19% of `primitives.css`). Replace with documented dense-list recipes composing `Stack` + Color + Interaction. |

### Phased Execution Plan
1. **Distill `@design-axioms/layout` (`alpha.16`):** Retire `RowList` and `Lead` from `Kind` / `primitives.css`, fix `Cluster`'s `authored-elements.ts` row-summing contract, and update `SPACING-ALGEBRA.md` (remove the `RowList` `0.45 * --axm-row-min-block` formula, add the Heterogeneous Peer List Corollary and $\rho_{\text{air}}$ viability boundary).
2. **Prove on `Rack.svelte` (`locald#254`) as a clean recipe:** Full-bleed `24px` fine / `44px` coarse rows (`gap: 0px`), strict 2-edge alignment (`--tree-depth` inline padding), no singleton `|` rails, contiguous flat leaves in `Needs attention`, fused `demo-inplace-edit` subtitle, and subtle exit-break only after expanded branches.
3. **Document the dense-list recipes** for `locald`, `workbench` (`.work-row`), and `daily` (`ActiveDelegatesBand`) so every consumer shares the same theory without bloating the core primitive set.
