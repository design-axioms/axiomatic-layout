# The current CSS-first runtime

Updated 30 November 2026. The guide uses separable primitives and a shared coordinator. The controlled teaching renderer and application-owned action adapter retain two bounded sizing contracts. The coordinator now lives in the Layout package's internal modules; the public registration and CSS entries are unchanged. The [axioms](CSS-FIRST-AXIOMS.md) explain the direction; the [plan](CSS-FIRST-PLAN.md) records the delivery sequence.

## What an author describes

A composition states membership and arrangement. Stack keeps a sequence vertical; Shelf keeps a row and permits scrolling; Switcher chooses an atomic row or column from content and available space. Nesting keeps the same members and reading order through those changes. The guide now demonstrates Switcher inside Switcher: the outer group becomes a column first, giving its inner group room to remain a row.

The structural spacing policy is still provisional. The renderer emits levels and boundary cues when the tree changes. CSS maps those levels to 8/16/32px, with at least 1em separation in rows. This is not a published general spacing algebra.

## Who owns each operation

- `primitives.ts` renders native elements, structural metadata, and a distinct authored-node identity. `mountComposition` registers the resulting Switchers, replaces them on a tree edit, and unregisters them on disposal.
- `primitives.css` owns sizing, flow, gaps, overflow and the arrangement that follows a decision. It runs on a bare page or in the guide's shadow roots.
- `authored-elements.ts` registers existing marked elements. It preserves the application’s nodes and behavior, computes structural metadata on registration/refresh, and derives action requirements from observed boxes.
- [`packages/layout/internal/switcher-coordinator.ts`](../packages/layout/internal/switcher-coordinator.ts) compares native observer-delivered or adapter-derived requirements with slots and publishes changed decisions. The old guide module re-exports this implementation, including the same per-document singleton. One coordinator and one ResizeObserver serve both adapters and any internal decisions using that module. It reads no rectangles and schedules no animation-frame solver.
- The example controller owns width interaction, linked widths, editing and persistence. Formatting follows composition, code-panel width and font metrics. Inspection decorates the real boxes with CSS fills, outlines and anchors.

Plain Stack and Shelf compositions register no Switchers and create no requirement specimens. Their geometry remains native layout.

## Internal decisions share the observation pass

An internal behavior can use `measure()` to receive sizes and `decide()` to
conclude from the values it holds. Every report in a delivery is received before
any affected decision concludes, once for that pass. An invalidation outside a
delivery concludes synchronously. Switchers use this same flow; they retain the
same comparison, tolerance, hidden-state handling and write-only-on-change rule.

A conclusion can invalidate a participant that has not yet concluded; that
participant joins the pass without nesting its callbacks. Invalidating an already
concluded participant, including itself, throws. This bounds that pass; callback
order does not refresh geometry or establish layout dependencies. The existing
ResizeObserver depth and independent-input obligations remain in force. A
receiver or conclusion exception that escapes the callback ends the pass without
retrying outstanding work or emitting its completed trace. A browser event or
custom-element reaction can report an invalidation error without propagating it
to the conclusion. Earlier writes are not rolled back. Later deliveries and
invalidations can run again.
This mechanism does not provide an application-effects queue or error isolation.

Writing a Switcher's arrangement can synchronously invoke custom-element
reactions. The coordinator suspends the active pass around this native write so
an application's explicit `refresh()` runs a fresh pass and finishes before
returning. It then restores the original pass and its pending work, even after
an exception. A participant pending in the original pass may also conclude in
the nested pass; each pass retains its own trace, with nested traces completing
first. This preserves existing synchronous refresh behavior. It does not impose
a new limit on finite application reactions or promise to terminate cyclic user
scripts. Ordinary decisions still cannot re-invalidate themselves in their pass;
geometry dependencies still wait for native reports.

Stopping a decision suppresses even an already-queued conclusion. A registrant
releases measured boxes separately, using the handles returned by `measure()`.
Switcher `size` and `trace` still describe Switchers only; other decisions require
their own observation-cleanup checks. These handles remain internal and are not
exported from the package's public entry.

This is the scheduling part of the Core/More boundary. More's selection,
prefer-inline ordering, popover, focused-member retention and pending-press
protection belong to that optional behavior. None is implemented here. Before
More is exported, its parent changes, lifecycle, empty/hidden-member distinction
and synchronous application callbacks need their own integration contract.
In particular, a generic decision handler calling `refresh()` on a Switcher
already concluded in that same pass still hits the guard; the native-publication
boundary does not turn every application callback into a fresh pass. Conversely,
a native Switcher reaction can run another internal decision in a fresh pass,
without consuming its pending place in the suspended pass. These mixed cases
are covered explicitly; they do not establish More's handler policy.
The core arrangements continue to preserve authored parentage, identity and
native control state. Grouping, arrangement, content role, prominence and inline
preference remain distinct; no universal sizing or priority rule is added.

## Controlled teaching content

A host imposes an independent inline size on the root composition. For controlled text, each Switcher's requirement is its max-content row, with nested Switchers also arranged as rows. A persistent hidden specimen supplies that number through the shared observer. Each outermost Switcher owns one specimen of its subtree; nested Switchers observe their corresponding boxes inside it. The specimen is built from the composition, never cloned from a live arrangement. It carries no inspection identity, is inert and hidden from accessibility, and has a contained zero-size holder.

Content edits replace both representations. Inherited typography and the named CSS inputs reach both. Browser layout therefore reports changed requirements for fonts, text size, density and content without a separate font-reset cache. This is faithful controlled-text duplication, not a protocol for cloning arbitrary stateful components.

The available slot is a zero-block-size target spanning the Switcher's content inline size. A content-sized child of a row cannot supply an independent slot: its own arrangement would determine its width. In the supported tree, CSS derives a row for nested Switchers inside a fitting row or Shelf, including through Stack. The row requirement already allowed for those rows. A Shelf inside a Switcher contributes its full row requirement, so it does not need to scroll while that Switcher is a row. A column ancestor instead supplies a bounded slot, which the browser redelivers to deeper descendants when it changes.

The comparison is stateless. Equality is a row with 1/16px numerical slack; there is no hysteresis or authored collision breakpoint. The coordinator records all entries in a delivery before deciding, and writes only changed attributes. ResizeObserver redelivers targets deeper than the shallowest target delivered in the preceding round across the document. Slot placement and the scoped CSS rule are both part of this adapter's dependency contract; sorting writes alone would not establish it.

## Application-owned actions

[Bring your own content](../experiments/04-bring-your-own-content/README.md) starts with the investigation’s native links and a stateful Follow button, then nests the secondary actions in another Switcher. Each composition appears in a wide card and a narrow rail. The application creates and owns every control, event handler and value. The adapter marks arrangement and appends inert mechanical boxes; it never clones or moves a live control.

An author marks groups with `data-axiomatic="Stack"`, `"Shelf"` or `"Switcher"` and their other members with `data-axiomatic-atom`, then calls `registerAuthoredComposition(root)`. These are experimental integration names. Group membership is explicit; an unmarked wrapper is not silently interpreted as another group. Empty and singleton groups remain authored groups. The existing provisional structural levels map to CSS gap lengths; this adapter does not add the teaching renderer’s boundary cues.

For this first child contract, an atom is a non-wrapping action at its natural border-box width. That width is independent of arrangement. The shared observer reports real atom border boxes, including padding and borders. An empty, contained two-item CSS ruler reports each group’s computed row gap. A Stack contributes the largest member requirement; a Shelf or Switcher contributes the sum plus gaps between rendered members. A nested Switcher therefore contributes its independent row requirement even while it is visibly a column. CSS still owns all placement, sizing, spacing and overflow.

This arithmetic is an adapter’s exceptional fit input, not a layout solver. The controlled-text specimen cannot be generalized by cloning live controls: doing so would duplicate stateful content and introduce style/semantics problems. Native observations of arrangement-independent action boxes provide the necessary inputs here. The coordinator receives all reports in a delivery before deciding. Cached sums invalidate up the authored parent chain. CSS performs outside-in arrangement with the existing nested-row rule.

Every Switcher slot target sits deeper than every measured atom/ruler in its composition and deeper than each enclosing Switcher’s slot. Changing membership can change those dependencies; refresh rebuilds mechanical chains when needed while leaving authored elements intact. This is the native ResizeObserver delivery contract, not a promise that document-order writes alone solve dependencies.

Text, fonts, padding, density and visibility changes invalidate through native box reports. The application calls `refresh()` after structural changes in an ordinary task or animation frame, and `dispose()` when registration ends. Structural mutation inside a ResizeObserver callback is outside this qualification: the newly observed boxes may not be delivered before that frame ends. Pure Stack/Shelf trees acquire no geometry observations. The authored and controlled adapters share the same coordinator and observer.

The supported boundary is deliberately specific:

- A host supplies an independent inline size. An individual action can overflow a narrower slot; the consumer provides native horizontal scrolling and keyboard access.
- Atoms preserve natural sizing: no wrapping, shrinking, stretching or member margins, and at least one nonzero rendered dimension. A visible 0×0 atom cannot be distinguished from a hidden atom by these observations. Empty **groups** have a separate rendered signal and are supported.
- Nested groups have no inline padding/border/margin or independent width bound. Gap values must resolve independently of the ruler’s size; percentage gaps are outside this contract.
- Group containers must accept inert mechanical `div` children. Those children affect `:empty` and `:last-child`; `ul`/table integration is outside this adapter.
- Runtime metadata and mechanical attributes are reserved. Transfer between independently registered compositions releases the source registration’s ownership before acquiring the destination’s.
- Wrapping prose, images, independently bounded children, vertical writing and cross-shadow authored nesting remain separate contract work. The next user decision is how prose contributes a requirement, before extending this adapter to it.

## Observing an explanation without changing the layout

Auxiliary targets carry exactly the dimensions their consumers need. Their unused axis is zero. An observation may depend on its host or an ancestor changing arrangement, but must not accidentally subscribe to a descendant's changing height. Dependent targets sit deeper than the deciding Switcher's targets, allowing same-frame redelivery.

Stage, viewport, code-panel and Shelf width observers use native zero-height boxes. Numeric captions observe the relevant axis of the first adjacent pair's CSS-anchored gap bands. Mode names follow the coordinator's attribute changes and read effective CSS direction, including derived nested rows. Inspection does not copy node rectangles into another drawing layer.

Remaining geometry/style reads have specific consumers:

| Read | Consumer and invalidation |
| --- | --- |
| One viewport rectangle and direction | Pointer-down establishes the drag origin and logical direction. Pointer moves write width through one coalesced frame. |
| Shelf scroll extent and client width | Keyboard scroll accessibility, when its width or anchored member extent changes. |
| Effective Switcher direction | Accessible source names and notes, after composition or published-mode changes. |
| Selected group's computed gap | Numeric caption, after selection, gap or mode changes. |
| Source font and a canvas glyph metric | Source formatting, on font readiness/loading; code width has its own observation. |
| Shelf scroll offset during working-copy text edits | Preserve view state when replacing the same authored paths; the browser clamps the restored offset. This runs on wording changes and cancellation, never on resize or structural edits. |

## A slot must remain independent

Classic scrollbar feedback is a real boundary. In the fixture, an outer width of 422.58px offered 422.58px without a scrollbar and 402.58px with one, against a 414.58px requirement. Starting wide produced a row; starting narrow produced a column. A scrollbar-induced slot change also produced an observer warning.

Native `scrollbar-gutter: stable` on the scroll host reserved the same space on each route and removed both effects. The documentation reader already uses a stable root gutter. A primitive does not silently style its ancestors; an integrating host must preserve the independent-slot condition. No dead band was introduced.

## Evidence and limits

Codex independently ran the bare runtime's 120-report suite across ten compositions in Chromium and Safari: no failed reports or observer-loop errors. It covers route independence around intrinsic requirements,240 after-layout frame samples per composition, fixed-width content/style/font changes, hidden states, reparenting, cleanup and separate shadow roots. Cases without Switchers skip Switcher-specific invalidation probes. Ten additional measurement-isolation reports passed in Chromium. A native Chromium trace and sampled filmstrip support the nested transition sequence; the after-layout sampler alone does not prove every compositor presentation.

The integrated guide preserves Group/Ungroup, Undo, keyboard focus, reopened grouping, linked and independent widths, pointer dragging, content editing and native inspection. A nested 120-frame sweep with inspection made no rectangle, client/scroll-width or source-rebuild calls; the caption refinement reduced computed-style calls from 132 to 14 in that specimen. These are call counts, not FPS or universal performance guarantees. Shelf accessibility deliberately still reads actual scroll extent.

A bounded-prose experiment showed a native child-owned width bound can change its contribution. The copy-free fit-content candidate still reports a nested group's current mode-dependent width, so it does not replace the independent specimen. Neither experiment changes the teaching authoring model.

Firefox has not been available for this qualification. Arbitrary children, late-loading images, vertical writing, independently styled nested components and cross-shadow nested composition need further adapter work. Separate guide examples in shadow roots are covered. The local review directory retains complete Chromium reports, Safari's result summary, fixture sources, and the review discussion; raw historical sources remain unchanged.


### Authored-action qualification — 21 November 2026

The new consumer’s 18 browser reports pass in Chromium and Safari: flat equality, 120 consecutive first-frame width changes per nested shape, deep-label invalidation at fixed width, native focus/state/handler/identity, empty/singleton groups, hidden groups, intact moves, cross-registration transfer rejection/recovery, unmarked input rejection, shared-observer coexistence and complete cleanup. There were no observer-loop errors. A first-frame sample is a task after layout and delivery, not a compositor trace. The existing controlled-content suite separately passed all 130 reports in Chromium after the coordinator extension.

Review reproduced a moved-group depth defect before repair: retaining a mechanical chain by its desired root-relative depth was insufficient when the group’s own depth changed. The adapter now retains it by the required depth **below the group**. Atom ownership and direct-text validation also moved into the preflight pass so an invalid refresh leaves existing registrations intact. Zero-sized initial observations retain native semantics: waiting for every hidden box’s first report would wait forever, so no such pending-observation gate was added.
