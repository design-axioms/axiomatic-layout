# The Axiomatic Spacing Algebra (Formally Audited)

> **Goal:** Make spacing a deterministic consequence of declared relationships, enclosures, and platform floors — composing cleanly with `@design-axioms/layout`'s `Stack`, `Shelf`, and `Switcher` with zero per-frame JS solvers, 100% `Switcher` fit-invariance, and verified behavior under Forced Colors, 200% text zoom, and coarse touch.
>
> **Acceptance bar:** A good designer should be happy to leave spacing to the algorithm after tuning the semantic knobs (`attachment`, `enclosure`, `framing`, `density`), especially once they see it hold up reliably across viewports, devices, and zoom levels without case-by-case hand-tuning. "Plausible at a quick glance" does not pass.

---

## 1. The Author's Mental Model: One Coherent Vocabulary

Before the math, a developer or designer building a UI needs a small, intuitive set of concepts that fit together across **Color**, **Layout**, and **Interaction** — without learning a separate "spacing theory" or dialing abstract hierarchy numbers.

### Why "hierarchy" is an *outcome*, not a knob

"Hierarchy" is what a reader *perceives* when an interface works, not a single property an author sets. Asking an author to assign a "hierarchy level" (like `level="2"`) fails because three distinct decisions get collapsed into one number:
- **Belonging** (*which items go together, and how closely?*): a heading and its subtitle are tightly bound even though the heading is prominent and the subtitle is quiet.
- **Enclosure** (*is this a separate visual region?*): a card with a visible border/surface already separates its contents from the page without needing a huge gap.
- **Prominence** (*what leads attention?*): an urgent badge or a display heading leads the eye through size, weight, and text grade — not by pushing its neighbors farther away.

When you separate those three decisions, **hierarchy emerges automatically** from the same six concepts the author already uses across Axiomatic:

| Concept | Question the author answers | Where it already lives | What the Spacing Algebra adds |
|---|---|---|---|
| **Surface & Enclosure** | *Where does this sit, and is it framed?* | Color (`surface-*`, `border-*`) · Layout (`data-axm-enclosure`) | A Forced-Colors-surviving enclosure **absorbs** grouping pressure (Palmer–Rock), and scales its padding coherently without starving narrow screens. |
| **Group & Arrangement** | *How do these members sit together as space changes?* | Layout (`Stack`, `Shelf`, `Switcher`, `atom`) | `Switcher` decides row vs. column; when a flip drops the orientation cue, block spacing steps in while keeping inline geometry 100% fit-invariant. |
| **Closeness** *(Attachment)* | *How tightly bound are these siblings?* | Layout (`fused`, `tight`, `related`, `distinct`, `section`) | Replaces raw pixel gaps and blind tree-depth levels. Says *how closely* members belong, while preserving axis legibility floors. |
| **Role & Prominence** | *What introduces what, and what leads the eye?* | Color (`text-high`…`text-subtlest`) · Typography · Subgroup (`Stack(tight)`) | Leading *and* trailing attachments (`[label, input, hint, error]`) bind via `tight` subgroups (preserving `margin: 0`) rather than inflating sibling gaps. |
| **Control & Framing** | *Is this an interactive control, and does it have a visible frame?* | Interaction (`<a>`, `<button>`, `aria-pressed`) · Layout (`data-axm-framing`) | Distinguishes **framed controls** (buttons, inputs: hit-box = line-box) from **unframed controls** (text links), keeping row word-clearance intact and handling coarse-touch floors honestly. |
| **Density** | *How compact or spacious should this view feel?* | Layout (`--axm-density`: `0.75` / `1` / `1.25`) | One coherent multiplier over closeness tiers, with floors and ratios preserved across every density and zoom level. |

### How an author describes real UIs with this

- **Settings form:** An `enclosed` card (`surface-card` + `data-axm-enclosure="card"`) containing a `Stack(distinct)` of `[header, fields, footer]`. Each field is a `Stack(tight)` of `[<label>, <input>, <p class="hint">]` — handling both leading labels and trailing hints/errors with zero margin hacks. The card's block padding tracks its effective internal block gap, while its inline padding stays bounded on narrow screens.
- **Home page `.pillars-grid` (CSS `subgrid` boundary):** Where cross-card baseline alignment requires CSS Grid `subgrid` (`<h2>`, `<p>`, `<nav>` on shared tracks), `subgrid` owns the outer 3 tracks while `@design-axioms/layout` owns the leaf `Switcher(tight)` of unframed `<a>` links inside the footer track — automatically keeping `>= 1em` inline clearance in a row and transitioning cleanly on coarse touch.

---

## 2. The Core Algebraic Objects

Every **group** $G$ and **member** $m \in G$ participates in four orthogonal, CSS-expressible quantities:

### A. Boundary Strength ($b \in \{0, 1, 2, 3, 4\}$)
A prosodic declaration of how strongly $G$ separates its direct members (`data-axm-attachment`):
- **`fused` ($0$):** Intra-unit binding (icon + label, badge + value). Exempt from inter-item word-clearance floors.
- **`tight` ($1$):** Closely bound peers, label-to-input, input-to-hint, heading-to-subtitle, or button cluster.
- **`related` ($2$):** Peer items in a collection (paragraphs, list items, form fields, card actions). Default.
- **`distinct` ($3$):** Separate logical blocks within a region (card + card, form sections, investigation + remediation plan).
- **`section` ($4$):** Major thematic shift (page bands, sidebar + main).

> **Base unit (`rem`, not `px`):** Default `--axm-space: 0.5rem` (`8px` at default `16px` root; `16px` at 200% WCAG 1.4.4 text zoom), so block spacing scales proportionally with line-height leading and never inverts against `em` inline gaps. Physical pointer/touch target floors (`24px`, `28px`, `44px`) remain in `px`.

### B. Line-Box-Calibrated Hit-Target Inset ($\eta_i$)
Base spacing tiers are calibrated to **CSS line-box edges (`1lh`)**, not raw glyph cap-height (avoiding `text-box-trim` descender clipping, Firefox gaps, and `24px` target collapse). Excess hit-target inset is defined dynamically in pure CSS using `lh`:
$$\eta_i = \max\!\left(0\text{px},\; \frac{\text{target-min}_i - 1\text{lh}}{2}\right)$$
- For **framed** controls (buttons, inputs, chips): $\eta_i = 0$.
- For `16px` text at `line-height: 1.5` (`1lh = 24px`): WCAG 2.5.8 AA (`24px`) has $\eta = 0$; fine comfort (`28px`) has $2\eta = 4\text{px}$; coarse touch (`44px`) has $2\eta = 20\text{px}$.
- At **200% text zoom** (`1lh = 48px`): $\eta$ automatically drops to **`0px`** with zero JS and zero over-subtraction.
- Pairwise perceptual separation between adjacent siblings $i, j$ is $d_{\text{opt}}(i, j) = \text{gap} + \eta_i + \eta_j \ge \eta_i + \eta_j$.

### C. Forced-Colors-Surviving Enclosure ($e \in \{\text{open}, \text{enclosed}\}$)
A group qualifies as $e = \text{enclosed}$ (absorbing Law 1 grouping contrast) **only if it carries a real CSS `border`** (such as `[data-axm-enclosure="card"]`, or `border: 1px solid transparent` on a tonal surface so Forced Colors paints it as `CanvasText` without layout shift). Tonal fills (`background-color`) or `box-shadow: inset` alone do **not** absorb Law 1 because `@media (forced-colors: active)` strips them to `Canvas` (notably including inverted position-0 `.surface-spotlight`).

### D. Axis-Split Effective Tiers & Framing
- **`axis(G) ∈ {inline, block}`:** `Stack` is `block`; `Shelf` is `inline`; `Switcher` is `inline` when in `row` (or under a `Shelf`/row-`Switcher` ancestor), else `block`.
- **`data-axm-framing="framed | unframed"`:** Defaults safely to `unframed` when omitted or mixed.

---

## 3. The Five Laws (Formally Verified & CSS-First)

Every law below is **falsifiable** in Playwright on computed boxes. Per `CONSTRAINTS.md` C7, $C_{\min} = 1.5$ is the starting hypothesis to validate on real specimens.

### Law 1 — Manifested Open Grouping Contrast & Enclosure Absorption (C2)
Define the **manifested strength** $b_{\text{vis}}(c, \alpha)$ of a visible member $c$ along axis $\alpha \in \{\text{inline}, \text{block}\}$ (with $\max \emptyset = -\infty$):
$$b_{\text{vis}}(c, \alpha) = \begin{cases}
-\infty & \text{if } c \text{ is an atom, } e(c) = \text{enclosed, or } n_{\text{vis}}(c) = 0 \\
b_{\text{vis}}(m_1, \alpha) & \text{if } e(c) = \text{open} \land n_{\text{vis}}(c) = 1 \text{ (forwards sole visible member } m_1\text{)} \\
b_{\text{eff}}(c, \alpha) & \text{if } e(c) = \text{open} \land n_{\text{vis}}(c) \ge 2 \land \text{axis}(c) = \alpha \\
-\infty & \text{if } e(c) = \text{open} \land n_{\text{vis}}(c) \ge 2 \land \text{axis}(c) \ne \alpha \text{ (orientation carries cue)}
\end{cases}$$
Then for every group $G$ along its active axis $\alpha$:
$$b_{\text{eff}}(G, \alpha) = \min\!\left(4,\; \max\!\left(b(G),\; 1 + \max_{m \in \text{vis}(G)} b_{\text{vis}}(m, \alpha)\right)\right)$$
- **Order-theoretic properties:** For fixed arrangements, $b \mapsto b_{\text{eff}}$ is a **closure operator** (extensive, monotone, idempotent). Empty groups ($n_{\text{vis}}=0$) and singletons ($n_{\text{vis}}=1$, e.g. a field whose error `<p hidden>` is hidden) never falsely promote their parent; singleton open wrappers transparently forward their inner group's manifested strength.
- **Ceiling signal:** If $\max b_{\text{vis}} = 4$ (`section`), promotion saturates; dev/audit recommends an enclosure or divider.

### Law 2 — Axis-Aware Floors & The Proximity-Viability Boundary (C6 / Interaction)
Let the base geometric block scale be $s_{\text{block}}(b, D) = 0.5\text{rem} \cdot D \cdot 2^{b - 2}$ (`0.125, 0.25, 0.5, 1, 2 rem` × $D$; at `16px` root and $D=1$: `2, 4, 8, 16, 32px`, exact $2\times$ ratio):
- **Framed inline rows (`data-axm-framing="framed"`):** $\text{gap}_{\text{inline}} = s_{\text{block}}(b, D)$.
- **Unframed / mixed inline rows:**
  - `fused` ($b=0$): $0.375\text{em} \cdot D$ (intra-unit, exempt from `1em` word-clearance floor).
  - Inter-item tiers ($b \in \{1, 2, 3, 4\}$): anchored at `1em` with exact geometric ratio $r(D) \ge 1.5$:
    $$s_{\text{inline,unframed}}(b, D) = f(D) \cdot r(D)^{b - 1}, \quad f(D) = 1\text{em} \cdot \max(1, D),\quad r(D) = \begin{cases}1.5 & D = 0.75 \\ 1.5 & D = 1.0 \\ 1.5 & D = 1.25\end{cases}$$
    At $D = 1.0$: **`1em / 1.5em / 2.25em / 3.375em`** (every consecutive ratio is exact $1.500$, fixing `3.25/2.25 = 1.444`, and Compact $D=0.75$ preserves both the `1em` floor and the $1.5\times$ ratio). *(Assumes $\text{font-size}(G_{\text{out}}) \ge \text{font-size}(G_{\text{in}})$ for open nested inline groups; use `rem` if font sizes invert.)*
- **Block columns with unframed interactive targets — Proximity-Viability Theorem:**
  $$\text{proximity-viable}(b, \eta, D) \iff s_{\text{block}}(b, D) \ge 2\eta$$
  - When **viable** (e.g., `24px` AA where $\eta=0$, `28px` fine comfort at $b \ge 1, D \ge 1$, or 200% zoom where $\eta=0$): $\text{gap}_{\text{block}} = \max(0\text{px},\; s_{\text{block}}(b, D) - 2\eta)$.
  - When **not viable** ($s_{\text{block}}(b, D) < 2\eta$, notably `44px` coarse touch where $2\eta = 20\text{px} > s(\text{distinct})$): proximity alone cannot distinguish tight tiers without overlapping hit-boxes. Stacked unframed links switch to a **block-axis non-proximity cue** (subtle `border-block-start` row divider or item surface at `gap: 0px`), keeping hit-boxes non-overlapping and avoiding `39px+` parent gap inflation.
- **Row-only dividers (`data-axm-divider="row-only"`):** Treated as a floor `max(2.25em, var(--axm-gap-inline-tier))` so dividers never shrink `section` (`3.375em`) or ignore `--axm-density`.

### Law 3 — Asymmetric Attachment via Subgroups, Preserving `margin: 0` (C6)
`authored-elements.css` keeps `margin: 0` on all direct group members so parent `gap` is the sole owner of separation. Leading *and* trailing attachments (`[heading, subtitle]`, `[label, input, hint, error]`, `[figure, caption]`) are expressed as `Stack(tight)` subgroups. Law 1 guarantees the enclosing `Stack(related)` separates them cleanly, with zero margin leaks and clean handling when trailing errors are `[hidden]`.

### Law 4 — Axis-Split Fit-Invariant Cue Preservation Across `Switcher` Flips (C3 / Axiom 5)
To satisfy `CSS-FIRST-AXIOMS.md` Axiom 5 with zero extra layout passes and zero oscillation:
1. **`data-axm-eff-inline="0..4"` is STATIC (registration-time only):** Computed once in `place()` assuming every `Switcher` is in `row` (exact under `primitives.css`'s *"under a row, a row"* rule). `Switcher`'s `ruler` (`column-gap`) is therefore **100% mode-independent**.
2. **`data-axm-eff-block="0..4"` updates ONLY on `Switcher` flip:** Invoked via an `onArrangement` hook in `switcher-coordinator.ts` `conclude()` only when `written === true`, walking `group.parent` up to the first `[data-axm-enclosure]` or root.
3. **Fit-invariance guard:** `data-axm-eff-block` and coarse-touch row cues touch **only** block-axis properties (`--axm-gap-block`, `border-block-start`). Never mutate `padding-inline`, `border-inline`, or `column-gap` on arrangement flip → **0 extra ResizeObserver rounds, 0 oscillation**.

### Law 5 — Monotone Fluidity, Density & Bounded Enclosure Padding (C6 / C7 / C8)
- **Fluidity theorem (C7):** For any future fluid scaling $s_i(t) = (1 - E(t)) s_{i,\min} + E(t) s_{i,\max}$ with a **shared** non-overshooting easing $E(t) \in [0, 1]$, $s_{i+1}(t)/s_i(t)$ is Möbius-monotone in $E(t)$; therefore:
  $$\forall t \in [0, 1],\; \frac{s_{i+1}(t)}{s_i(t)} \ge C_{\min} \iff \frac{s_{i+1,\min}}{s_{i,\min}} \ge C_{\min} \;\land\; \frac{s_{i+1,\max}}{s_{i,\max}} \ge C_{\min}$$
- **Density inheritance rule:** Always compute `calc(<k> * var(--axm-space, 0.5rem) * var(--axm-density, 1))` directly on each group/enclosure (never inherit a pre-multiplied `--axm-unit` from `:root`, which would break nested density subtrees).
- **Axis-decoupled, tapered enclosure padding (C6):**
  - **`padding-block`** tracks $b_{\text{eff,block}}(G)$ (`>= internal row-gap`, 100% fit-invariant because `enclosureProbe` only reads inline geometry).
  - **`padding-inline`** depends **only** on static declared `data-axm-attachment`, `--axm-space`, and `--axm-density` (never dynamic `data-axm-eff-block`, preventing `enclosureProbe` feedback loops), clamped and tapered for nested enclosures (`[data-axm-enclosure] [data-axm-enclosure]`) so 3-deep cards never starve a `320px` viewport or 200% text zoom.
- **Optical Air Ratio & Proximity-Viability Boundary (dense interactive chrome; see [DENSE-INTERACTIVE-CHROME.md](./DENSE-INTERACTIVE-CHROME.md)):**
  - For unframed single-line interactive rows of border-box height $H = \max(1\text{lh}, \text{target-min})$ and cap-height $h_{\text{cap}}$, define the dimensionless **Optical Air Ratio** $\rho_{\text{air}} = (H - h_{\text{cap}}) / h_{\text{cap}}$. At `13px` text ($h_{\text{cap}} \approx 9.4\text{px}$), `24px` fine targets have $\rho_{\text{air}} = 1.55$ and `44px` coarse targets have $\rho_{\text{air}} = 3.68$.
  - **Proximity-viability boundary:** Once $\rho_{\text{air}} > 1.2$, proximity grouping mathematically retires for sibling lists. Amplifying inter-group gaps to satisfy $C_{\min} = 1.5$ on ink-to-ink distance destroys scan density and inflates vertical height by 40–100%. Dense interactive lists pack at `row-gap: 0px` and express hierarchy through Bertin's non-proximity retinal variables: strict 2-edge full-bleed alignment (`padding-inline-start` by `--depth`), luminance/weight contrast, hover/selection plates, and $k \ge 2$ branch guide rails (`:has(> :nth-child(2))`).
  - **Heterogeneous Peer List Corollary:** Boundary strength is a pairwise relation $b_{\text{pair}}(m_i, m_{i+1})$, not a uniform container gap. Flat leaf peers pack contiguously at base pitch (`0px`), while an expanded compound branch may apply a small exit break *only after* its visible child run (`:has(> .children:not([hidden])) + :not([hidden])`).
  - `--axm-density` scales explicit gaps and comfort padding above the WCAG target floor, never shrinking interactive targets below `24px` (fine) or `44px` (coarse).

---

## 4. Explicit System Boundaries & Cross-Pillar Follow-Ups

1. **CSS Grid / `subgrid` boundary:** Laws 1 & 3 govern Flexbox composition trees (`Stack`/`Shelf`/`Switcher`). When a multi-column grid uses `grid-template-rows: subgrid` for cross-card baseline alignment (like `.pillars-grid`), the grid owns the outer tracks and `@design-axioms/layout` owns leaf `Switcher`s inside their tracks.
2. **`@design-axioms/layout/more` boundary:** A `More` row requires one uniform `column-gap` for `more-admission.ts`; isolated unframed actions in a mixed toolbar add transparent inline hit-padding (`padding-inline: 0.5em`) rather than inflating framed neighbors. An open `[data-axm-more="panel"]:popover-open` acts as an enclosed uniform menu-row surface (`36px` fine / `44px` coarse, `gap: 0`).
3. **`@design-axioms/color` follow-up:** Emit a `1px solid CanvasText` Forced-Colors fallback on inverted position-0 surfaces (`.surface-spotlight`) and high-contrast-scale tonal surfaces so tonal enclosures never vanish under Windows High Contrast.
4. **`@design-axioms/interaction` (`auditor.ts`) follow-up:** Replace the static `[data-axm-attachment="tight"]` heuristic with computed-gap checks, and exempt `>= 44px` full-width divided vertical list rows from `crowded-pair`.

---

## 5. Next: Prototype Against Three Real Specimens

1. **`axioms.design` home `.pillars-grid`:** Drop the handcoded `--axm-gap-inline: 1.25em` workaround from `site.css`; verify fine pointer, 200% text zoom, and coarse touch.
2. **`axiomatic-layout` `01-reading-path`:** Verify Law 1 (manifested open contrast + enclosure absorption) and Law 4 (axis-split fit-invariant `Switcher` flip) across densities and widths.
3. **Settings Form specimen:** Verify `Stack(tight)` field groups (`label + input + hint + error`), axis-decoupled enclosure padding, and mixed footer actions.
