# The current CSS-first runtime

Updated for `@design-axioms/layout/more` graduation. The guide uses separable primitives and a shared coordinator. The controlled teaching renderer and application-owned action adapter retain two bounded sizing contracts. The Layout package now owns everything its public entries need: the authored adapter, the group stylesheet, the coordinator, the ownership ledger, the shared cross-container observer depth registry ([`container-depth.ts`](../packages/layout/internal/container-depth.ts)), and the graduated [`More` subpath](../packages/layout/more.ts). The public registration and CSS entries keep their names and signature, and [the guide consumes the package's sources](#what-the-package-owns). The [axioms](CSS-FIRST-AXIOMS.md) explain the direction.

## What an author describes

A composition states membership, arrangement, and semantic relationship. Six core `Kind`s cover the orthogonal layout basis: `Stack` keeps a sequence vertical; `Shelf` keeps a row and permits scrolling; `Switcher` chooses an atomic row or column from content and available space; `PairList` aligns key-value rows; `Grid` balances orphan-free columns; and `Cluster` wraps inline tokens. Nesting keeps the same members and reading order through those changes. The guide demonstrates `Switcher` inside `Switcher`: the outer group becomes a column first, giving its inner group room to remain a row.

Structural spacing is computed in pure CSS via semantic attributes and custom properties—`data-axm-attachment` (`none | fused | tight | related | distinct | section`), `data-axm-enclosure`, `data-axm-framing` (`unframed | framed`), and `--axm-density`—so inner separation stays tighter than outer separation across nesting without JavaScript measurement. (The teaching renderer's historical level cues remain local to the guide specimen.)

## Who owns each operation

- The guide's [`primitives.ts`](../documentation/components/source/primitives.ts) renders native elements, structural metadata, and a distinct authored-node identity. `mountComposition` registers the resulting Switchers, replaces them on a tree edit, and unregisters them on disposal.
- [`packages/layout/internal/primitives.css`](../packages/layout/internal/primitives.css) owns sizing, flow, gap lengths, overflow, the arrangement that follows a decision, and the slot. It runs on a bare page or in a shadow root. The guide's [`primitives.css`](../documentation/components/source/primitives.css) imports it and adds what only the controlled renderer emits: the boundary cue, the Text, Heading and Meta leaves, and the requirement copy.
- [`packages/layout/internal/authored-elements.ts`](../packages/layout/internal/authored-elements.ts) registers existing marked elements. It preserves the application’s nodes and behavior, computes structural metadata on registration/refresh, and derives action requirements from observed boxes (including group-font-resolved `--axm-measure-resolved` and cross-`container` slot depth coordination). Its stylesheet beside it holds the atom's natural-size, container-boundary, allocation, and ruler rules.
- [`packages/layout/internal/switcher-coordinator.ts`](../packages/layout/internal/switcher-coordinator.ts) compares native observer-delivered or adapter-derived requirements with slots and publishes changed decisions. The old guide module re-exports this implementation, including the same per-document singleton. One coordinator and one ResizeObserver serve both adapters and any internal decisions using that module. It reads no rectangles and schedules no animation-frame solver.
- [`packages/layout/internal/claims.ts`](../packages/layout/internal/claims.ts) records what each registration relies on about an element, so the authored adapter and More refuse each other's elements. It is a ledger of exact elements, not a membership registry.
- [`packages/layout/internal/more.ts`](../packages/layout/internal/more.ts), with its selection, interaction and stylesheet modules, is the optional More behavior. It changes which of two parents a member has. No primitive does that, and no primitive depends on it.
- The example controller owns width interaction, linked widths, editing and persistence. Formatting follows composition, code-panel width and font metrics. Inspection decorates the real boxes with CSS fills, outlines and anchors.

A plain Stack has **zero size observations**. A plain Shelf has **accessibility observations only**. Neither creates a requirement specimen or runs a sizing solver. Their geometry remains native layout.

## Scroll reachability is a Baseline-holdout bridge, not a fit decision

Chromium (`KeyboardFocusableScrollers`) and Firefox already place bare overflowing scrollports in sequential keyboard focus without author intervention, while WebKit still tracks the gap in Bugzilla `#190870` and `#277290`. Until WebKit ships native keyboard-focusable scrollers and `@design-axioms/interaction`'s behavioral Tab probe passes without it, `@design-axioms/layout` ships a thin Baseline-holdout bridge. Once that sunset trigger clears, the JS focus-stop manager is deleted: `<axiomatic-scroll>` and `scroll.css` remain for CSS scrollport styling, and `registerScrollable(element)` becomes a no-op.

The [standalone scroll entry](../packages/layout/scroll.ts) and main entry expose the same bridge. It serves `<axiomatic-scroll>`, existing scrollports registered with `registerScrollable(element)`, authored Shelves and real controlled Shelves, never the guide's requirement copies. The [stylesheet](../packages/layout/scroll.css) supplies axis defaults and the focus ring without imposing containment.

[Reachability](../packages/layout/internal/scroll-reachability.ts) pairs computed `overflow-x` or `overflow-y` (`auto` or `scroll`) with `scrollWidth - clientWidth` or `scrollHeight - clientHeight` **greater than 2 CSS px on that axis**, matching Interaction. This is an audit tolerance, not a claim about exact browser Tab order. The bridge checks rendered, enabled sequential descendants in the same tree—including links, controls, explicit nonnegative tabindex, media controls, editing hosts, frames, summaries and nested scrollports—using `checkVisibility({ visibilityProperty: true })` when available so descendants inside `content-visibility: hidden` or closed `<details>` do not suppress the stop. Under macOS WebKit's default setting, plain `Tab` skips links and buttons (requiring Full Keyboard Access or `Option+Tab`); scrollports with rendered links still count as having an eligible descendant under the shared contract and receive no port stop. The bridge reads dirty regions innermost first, using planned inner stops before writing any attributes. A needed stop is `tabindex="0"`. Removing it while the port has focus can drop focus, so the bridge leases `-1` until blur or a return to `0`. It supplies no role, name, key handler or focus movement. An explicit tabindex wins, including a same-value takeover. Registrations share one writer until the final disposal.

[The adapter](../packages/layout/internal/scrollable.ts) watches the port, direct content and intrinsic media/table boxes passively on the document's existing ResizeObserver. Active `measure()` remains exclusive and controls its box option. A flex Shelf can resize at or above the current delivery depth when an arrangement is published. Deferring the read alone still produces skipped observations. During delivery, the coordinator suspends passive-only observations before publication (also before the receiver writes a resolved measure), invalidates them and resumes current subscriptions next frame. Active sizing inputs never pause for this purpose. No new sizing decision or observer depth dependency is introduced.

A fixed-width `pre` can gain scroll extent without any observed box resizing. Scoped subtree mutations, captured `load` and `toggle`, focus departure, shared document font readiness/completion/error and explicit refresh all feed the same per-document animation-frame read/write batch. Use `refresh()` for outside changes such as inherited spacing or stylesheet edits that cause no local mutation or measured size change. There is no polling or cross-shadow traversal. [Packed browser cases](../tests/consumer/scroll.spec.ts) exercise keyboard scrolling, focus retention, fixed boxes, mutations, nested and shadow-root ports and adaptive flex members; the [guide fixture](../tests/browser/guide-scroll.spec.ts) checks measurement isolation and cleanup.

## What the package owns

`@design-axioms/layout` exposes its core entry (`index.ts` + `./style.css`) and its graduated `More` entry (`more.ts` + `./more.css`), while keeping `./experimental/more` (+ `./experimental/more.css`) as temporary deprecated aliases during transition. `registerAuthoredComposition(root)` returns `refresh()` and `dispose()`; `installMore(parts, preferred)` manages row-or-overflow action rows with optional `slot` / `gapMeasure` mechanical boxes. All entries' implementation sources live under `packages/layout/`: the package's build has that directory as its root, so a reach into the guide fails it. The [package README](../packages/layout/README.md) is the first consumer's account of the attributes, lifecycle and natural-size boundaries.

The guide depends on the package, and the package depends on nothing in the guide. Three guide paths remain for existing importers and fixtures: `authored-elements.ts` and `switcher-coordinator.ts` re-export the package's modules, and `authored-elements.css` imports the package's rules. Every importer therefore reaches the same adapter, the same per-document coordinator and the same ledger. A page that loaded two separately bundled copies of the package would have two of each, and neither copy could refuse the other's elements.

The controlled-text model stays in the guide: the Composition tree, its renderer, the leaf typography and the requirement copy. The public stylesheet no longer carries those rules, the boundary cue or the `data-axiomatic-bounded` ablation hook. None was reachable from the authored contract. What remains is the earlier public stylesheet without exactly those rules, in the same order, and the guide's stylesheet is the same set of declarations as before. Two reorderings follow from the split and cannot change a computed value: the rule for every measurement box now precedes the cue's rules, which address different boxes at a higher specificity.

The guide's components embed stylesheet text in shadow roots. Their builds flatten imports before embedding it ([`scripts/css-text.ts`](../scripts/css-text.ts)). A stylesheet with no import is embedded as written. A page that links the guide's `primitives.css`, or bundles it as CSS, gets the import from the browser or the bundler. Code that fetches that file as text for a constructed stylesheet must supply the package's file too: `replaceSync` ignores imports. The historical local coordinator fixture still fetches the raw source and needs that adjustment before it is reused.

The spacing-level rule is still stated twice, once in the authored adapter and once in the teaching `spacingLevels` with its cue. They agree today and are both provisional. Giving them one owner is part of the spacing decision, not of this ownership change.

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
protection belong to that optional behavior, described
[below](#more-an-optional-behavior-beside-the-primitives). None of it is in
the coordinator.

A generic decision handler calling `refresh()` on a Switcher already concluded
in that same pass still hits the guard; the native-publication boundary does
not turn every application callback into a fresh pass. A decision whose own
native call can run application code makes that call through the coordinator's
`publish()`, which is the boundary a Switcher's attribute write already uses:
the pass is suspended around the call and restored after it, even after an
exception. Conversely, a native Switcher reaction can run another internal
decision in a fresh pass, without consuming its pending place in the suspended
pass. `publish()` is for a native call and what it runs, and for a decision's
direct call into application code, as [More continues a caller](#when-the-row-is-decided)
once its row is decided. It queues nothing,
defers nothing and isolates no error, and a decision that used it to invalidate
itself without the application asking would be unbounded.
The core arrangements continue to preserve authored parentage, identity and
native control state. Grouping, arrangement, content role, prominence and inline
preference remain distinct; no universal sizing or priority rule is added.

## More: an optional behavior beside the primitives

More arranges one row of application-owned native actions and puts the ones that do not fit behind one native popover (`panel`) or an inert non-popover overflow surface (`parking`). It is exported at `@design-axioms/layout/more` with standalone styles at `@design-axioms/layout/more.css` ([`more.ts`](../packages/layout/more.ts) and [`internal/more.ts`](../packages/layout/internal/more.ts)); `./experimental/more` and `./experimental/more.css` remain as `@deprecated` forwarding aliases.

The [bare native consumer](../tests/browser/more/README.md) runs without the guide and exercises the real More and authored-adapter modules together. `pnpm more:build` builds it with the existing toolchain and records its actual source inputs; the page exposes repeatable native browser checks.

The application supplies the row, trigger, overflow surface (`panel` or `parking`), and members in authored order, and keeps every element, listener and value; `slot` and `gapMeasure` are optional and auto-created as inert `aria-hidden="true"` `<div>` boxes inside `row` when omitted. The trigger, overflow surface, and any supplied slot/gap measure are children of the row. A member is a native link or button, or a natural-size group of them. More decides one thing, which of two parents each immediate member has. CSS owns every width, the gap, scrolling, whether the trigger shows and where the panel opens. When `More` sits inside an enclosing `data-axm-atom="container"`, [`container-depth.ts`](../packages/layout/internal/container-depth.ts) ensures `More`'s slot sits strictly deeper than any enclosing `Switcher` slot or probe so nested `Switcher > Switcher > container > More` trees settle without `ResizeObserver` loops.

### What it decides

The row is one decision in the shared pass. The slot, the gap measure, the trigger and each member report through the one observer, and the row concludes once per delivery from the sizes it holds. It reads no layout.

- **Width.** If every member fits, all are in the row and More takes no room. Otherwise More is in the row and members are tried beside it: preferred members first, then the rest, each in authored order. A member that fits is admitted; one that does not is skipped and the next is still tried. Admitted members show in authored order. A preference is soft: with Open and Follow preferred, 60ch skips Follow and admits Other runs, and 62ch replaces Other runs with Follow.
- **Use.** The immediate member that contains focus keeps the surface it is on, and the others are admitted around it. Kept in the row it takes its width first, even if the row must then scroll; kept in the panel it keeps More. This outranks a preference. Opening the panel retains nothing.
- **A press.** While a pointer press, a native drag or a held Space that began in a member or on the trigger is unfinished, nothing moves. The current width and focus apply when it completes or is cancelled. Nothing is synthesized or prevented.
- **Groups.** A group is one member and moves whole, however deep its focused descendant is and however its own members are arranged. A preference inside a group is not the group's. There is one More decision per row: focus crossing a boundary inside a retained member releases nothing.

Only a member whose surface changes is moved, and each surface keeps authored order. Under retention the focused member never changes parent while More is installed, so no conclusion re-focuses a control it moved. When More goes away with focus on its trigger, focus continues to the first eligible returning control, otherwise the last eligible already-inline control, otherwise the row itself. A panel left open with nothing to show is closed. The browser judges eligibility by whether it accepts focus. If an application handler sends focus elsewhere, the search stops; More does not take it back. Outside focus is never moved.

### What the measurement relies on

A member and the trigger keep one border box on both axes in the row, in the open panel, in the closed panel, and as an unused trigger. `more.css` keeps them laid out when they are not seen, so a move resizes nothing the row watches and a label that changes behind the closed panel is still reported. A group that arranges its own members as a fixed row or fixed column meets this, whether the application styles it or it is the outermost group of an authored composition. An adapting Switcher, wrapping prose or anything whose size follows its container does not, and nothing diagnoses that.

An empty group's 0×0 border box is indistinguishable from a hidden box. More therefore appends an inert, contained rendered signal to each group, as the authored adapter does. Its observed child has a nonzero block size without changing the group's natural dimensions or scroll extent. Native links and buttons use their own border boxes and must have at least one nonzero dimension when rendered. No author marker is required.

A rendered empty group needs zero width but still takes its gap. A hidden member contributes neither width nor gap and is not moved; the others keep adapting. Until the slot, gap measure and trigger report, the row makes no decision. Initially hidden zero-size boxes need not produce an initial report; the initial row delivery also gathers active member and deeper signal observations before any decision. This is a native observation contract, not a general inference that missing data means hidden.

Groups must accept the inert mechanical child, which affects `:empty`, `:last-child` and child counts. For example, `:empty { display: none }` stops hiding an otherwise empty group, and `> :not(:last-child)` starts matching the last real child. This is the same mechanical-child constraint as the authored adapter, now applied to More's groups without requiring an authored marker.

An application may replace a group's children wholesale. If this removes the signal, the controller restores it at the next decision. A same-task `mark()` still decides synchronously from the last attached reports. If the browser has already reported the detached signal, its zero box says nothing about whether the group is empty or hidden: the controller restarts that box's observation through the shared observer and waits for a fresh attached report before deciding. A fresh zero report releases this wait too. The repair relies on that restarted observation delivering even a zero box, verified in Chromium, Firefox and WebKit. Installation does not require a first report for initially hidden boxes. A member whose parent is neither row nor panel is absent and is never brought back by admission or disposal.

The slot is the row's content box at zero height. When `More` is hosted inside one or more `data-axm-atom="container"` ancestors under an enclosing `Switcher` composition, [`container-depth.ts`](../packages/layout/internal/container-depth.ts) keeps `More`'s observed slot target strictly deeper than the deepest enclosing Switcher slot or measurement probe, in either registration order and across `refresh()` and `dispose()`. What an enclosing Switcher should count a bare uncontained `More` row as remains intentionally outside this contract.

### Ownership and lifecycle

While installed, More arranges the children of the row and of the panel. The application owns everything inside a member and must not place members, the trigger or the panel: a framework that reconciles the row's children would undo More's moves. The member list is fixed for an installation.

Claims are shared with the authored adapter. Either registration is refused, in either order, when the other arranges the same row, holds one of its members, or seals an atom around the row; an exact-element check alone would miss that last case, so More also marks the row's ancestors as needing to stay unsealed. An element cannot carry two different reserved More parts: using another More row as an immediate member is refused before mutation in either installation order. A group is not refused for carrying authored marks. A member may be the outermost group of an authored composition: the composition arranges inside it and More places it.

Installation checks the parts and every claim before changing anything. If a later step is refused, for example because a box is already observed, everything acquired is released before the error is thrown. Disposal is idempotent. It stops deciding, returns each member still in the panel to the row in authored order without touching members already there, re-focuses a control it returned, closes an open panel, and then releases every claim, observation, listener, pending press and attribute. It leaves an absent member where the application put it. A row can be installed again afterwards.

### Application code during a decision

Moving an element, `focus()` and `hidePopover()` can run application handlers synchronously. Made directly inside the pass, a handler that called `mark()` on the row, or `refresh()` on a composition whose Switcher had already concluded in that delivery, met the already-concluded guard: the error was reported by the browser's event dispatch and the invalidation was lost. More therefore makes its native writes through `publish()`. The handler's call runs a fresh pass and finishes before it returns, work still due in the suspended pass is concluded afterwards, and if the handler made this row decide again, the interrupted decision stops because the newer one has already answered from current state.

If an application reaction focuses a member still in the panel while other members return, that member and the panel remain in place. Disclosure reflects the rendered members actually left in the panel. A member removed or transferred by an earlier reaction is not brought back by a later move in the same decision.

This publication boundary does not change native observer depth scheduling. Removing a still-observed element synchronously inside an observer-triggered application callback can produce one `ResizeObserver loop completed with undelivered notifications` report, followed by delivery in the next frame. An observer-only control reproduces this in Chromium, Firefox and WebKit without Axiomatic. Structural mutation during observer delivery already lies outside the authored adapter's qualification; More does not introduce a general member detach/reobserve lifecycle or a timer-based layout loop to conceal that boundary. Reobserving a repaired internal signal supplies its missing attached report; it does not suppress member-removal warnings. The normal layout, focus, mark, refresh and disposal cases are checked separately from this structural-removal diagnostic.

### When the row is decided

An application sometimes has something to do after the row has answered a change it made—for example, when someone chooses an item behind More, the application prefers that item in the row, and focus should follow it if it was admitted. The application cannot do that by waiting a task. It would be guessing that More's press-end task runs before its own, and the guess says nothing when More is still paused or has no sizes.

The row is **decided** while the surface each member is on is its answer to everything it holds now: its marks, its reports and where focus is. That begins when a decision has been written in full and ends when an input next changes. Four things follow.

- **A decision that moves nothing decides the row.** A chosen tab that cannot fit stays behind More, and that is the answer. So this is not a report that a member moved, and no observation of the DOM could stand in for it.
- **A row that was asked and has not answered is not decided.** That is a row that is unknown, a row whose decision is due later in the delivery it joined, and a row whose focus has moved since its last decision. A decision that a newer one interrupted, or that application code kept from being written in full, answers nothing.
- **A row that a press pauses is not decided, whether or not anything was asked of it.** The pause lets the browser's own activation finish on a page nothing has disturbed, and a continuation is application code that usually moves focus. The row decides when the press completes, and that decision is the answer.
- **It describes this row's decision only.** It does not say the browser has laid the result out, and it does not say the row will stay as it is.

`whenDecided(then, signal)` calls `then` once from that state. A decided row calls it before returning. Otherwise it is called at the end of the decision that answers, after that decision's last write. Both calls are made through `publish()`, so `then` may call `mark()`, `dispose()` or another registration's `refresh()`, and may move focus, whichever way it was reached: a decided row can be asked from inside a pass in which it has already concluded. The application states what it wants first, by marking or by moving focus, and then asks; there is no order of subscription and update to get right.

Several waits are called oldest first, each forgotten before it is called. One that changes an input leaves the rest for the decision that answers the change, so none is told about a placement that is no longer the row's answer. A wait is never called twice, after its signal aborts or after disposal, and it then keeps nothing: no entry and no abort listener.

This adds no observer, no timer, no layout read and no pass. The row already knows when it has written a decision: the state is two values, how many times it has been asked and where focus was when it last answered, read beside the press the interaction module already tracks. The press-end task in the interaction module is unchanged. It bounds the browser's own activation, which is a different thing from an application placing itself after that task.

The platform has no event for this. A `MutationObserver` sees a move and not a decision that moved nothing. `ResizeObserver` reports no change when a fixed-size member changes parent, by design. A popover's `toggle` reports the panel, not admission. A timer, an animation frame or `scheduler.postTask` chooses when code runs and says nothing about what the row has done.

An error a continuation throws leaves through whatever called it: the `whenDecided` call, or the decision, whose pass it ends as a conclusion that throws does. It is not called again. Waits behind it are called when the row next decides or is next asked.

Two limits are known. A change the row is never told about leaves a wait in place until some later decision, or until its signal aborts: focus that is lost by removing the focused element, in a browser that sends no `focusout` for removal, a Space press whose button is removed, which is cleared without an event; and a member that a reaction moves out of the row part-way through a decision without changing its size. And a continuation is application code inside a decision, so one that asks again each time it is called is the application's own loop.

### Focus continuation and its tradeoff

The three-step fallback preserves a meaningful keyboard location when focused More disappears. Returning controls come first because they are what More represented. If none accepts focus, the nearest preceding inline control preserves progress at the end of the row: Tab leaves the row and Shift+Tab moves backward. If no control accepts focus, the row receives programmatic focus with a temporary `tabindex="-1"`, retained until focus leaves. An existing authored tabindex is preserved. The row gains no new sequential Tab stop, and no menu/toolbar role or accessible name is invented. More's CSS supplies a visible row focus outline.

The application owns deliberate focus changes, including changes made inside a focus handler, an attribute reaction or a member's return during disposal. More stops trying candidates once focus leaves its trigger, even if it leaves the whole component. Disposal follows the current focus at each return: if application code redirects it to another member still in the panel, that later choice is restored after its own move. It restores focus only when a move left focus on the document, not when application code left focus on another control. A Space-pressed button that loses focus through removal or transfer also releases its hold, even in browsers that send no focusout for removal.

The accessibility review considered retaining focused More and its contents when nothing returning could take focus. That would avoid putting an unrelated action under the next Enter/Space solely because the width changed. The chosen fallback instead keeps the existing width/retention selection rule and lets the browser judge eligibility after members return; predicting eligibility inside a closed panel would require another mechanism. A held native press still completes or cancels before membership changes. This is a design tradeoff, not an algorithm prescribed by WCAG or APG. Screen-reader announcements, browse-cursor effects and magnifier tracking remain unverified; native focus/navigation checks do not establish those experiences.

### Remaining boundaries

The member list is fixed for an installation. To add, remove or replace declared members, dispose and install again; this closes an open panel. No in-place structural update API is selected.

Two independently adapting More levels, More inside a Switcher, growing text, editors, selections and custom elements as members remain outside this contract, as do touch, physical Safari and assistive-technology announcements.

## Controlled teaching content

A host imposes an independent inline size on the root composition. For controlled text, each Switcher's requirement is its max-content row, with nested Switchers also arranged as rows. A persistent hidden specimen supplies that number through the shared observer. Each outermost Switcher owns one specimen of its subtree; nested Switchers observe their corresponding boxes inside it. The specimen is built from the composition, never cloned from a live arrangement. It carries no inspection identity, is inert and hidden from accessibility, and has a contained zero-size holder.

Content edits replace both representations. Inherited typography and the named CSS inputs reach both. Browser layout therefore reports changed requirements for fonts, text size, density and content without a separate font-reset cache. This is faithful controlled-text duplication, not a protocol for cloning arbitrary stateful components.

The available slot is a zero-block-size target spanning the Switcher's content inline size. A content-sized child of a row cannot supply an independent slot: its own arrangement would determine its width. In the supported tree, CSS derives a row for nested Switchers inside a fitting row or Shelf, including through Stack. The row requirement already allowed for those rows. A Shelf inside a Switcher contributes its full row requirement, so it does not need to scroll while that Switcher is a row. A column ancestor instead supplies a bounded slot, which the browser redelivers to deeper descendants when it changes.

The comparison is stateless. Equality is a row with 1/16px numerical slack; there is no hysteresis or authored collision breakpoint. The coordinator records all entries in a delivery before deciding, and writes only changed attributes. ResizeObserver redelivers targets deeper than the shallowest target delivered in the preceding round across the document. Slot placement and the scoped CSS rule are both part of this adapter's dependency contract; sorting writes alone would not establish it.

## Application-owned actions

[Bring your own content](../experiments/04-bring-your-own-content/README.md) starts with the investigation’s native links and a stateful Follow button, then nests the secondary actions in another Switcher. Each composition appears in a wide card and a narrow rail. The application creates and owns every control, event handler and value. The adapter marks arrangement and appends inert mechanical boxes; it never clones or moves a live control.

An author marks groups with `data-axm="Stack"`, `"Shelf"`, `"Switcher"`, `"PairList"`, `"Grid"`, or `"Cluster"` (plus optional semantic spacing attributes `data-axm-attachment`, `data-axm-enclosure`, `data-axm-framing`, and `--axm-density`) and marks non-group members with `data-axm-atom`, loads `@design-axioms/layout/style.css`, and wraps the root in `<axiomatic-layout>` or calls `registerAuthoredComposition(root)`. Group membership is explicit; an unmarked wrapper is not silently interpreted as another group. Empty and singleton groups remain authored groups. Pure-CSS Spacing Algebra maps attachment, enclosure, framing, and density directly to gap lengths; this adapter does not add the teaching renderer’s boundary cues.

For this first child contract, an atom is a non-wrapping action at its natural border-box width. That width is independent of arrangement. The shared observer reports real atom border boxes, including padding and borders. An empty, contained two-item CSS ruler reports each group’s computed row gap. A Stack contributes the largest member requirement; a Shelf or Switcher contributes the sum plus gaps between rendered members. A nested Switcher therefore contributes its independent row requirement even while it is visibly a column. CSS still owns all placement, sizing, spacing and overflow.

This arithmetic is an adapter’s exceptional fit input, not a layout solver. The controlled-text specimen cannot be generalized by cloning live controls: doing so would duplicate stateful content and introduce style/semantics problems. Native observations of arrangement-independent action boxes provide the necessary inputs here. The coordinator receives all reports in a delivery before deciding. Cached sums invalidate up the authored parent chain. CSS performs outside-in arrangement with the existing nested-row rule.

Every Switcher slot target sits deeper than every measured atom/ruler in its composition and deeper than each enclosing Switcher’s slot. Changing membership can change those dependencies; refresh rebuilds mechanical chains when needed while leaving authored elements intact. This is the native ResizeObserver delivery contract, not a promise that document-order writes alone solve dependencies.

Text, fonts, padding, density and visibility changes invalidate through native box reports. The application calls `refresh()` after structural changes in an ordinary task or animation frame, and `dispose()` when registration ends. Structural mutation inside a ResizeObserver callback is outside this qualification: the newly observed boxes may not be delivered before that frame ends. Pure Stack/Shelf trees acquire no sizing observations; Shelf reachability is separate. The authored and controlled adapters share the same coordinator and observer.

The supported boundary is deliberately specific:

- A host supplies an independent inline size. An individual fixed atom can overflow a narrower slot; `data-axm-atom="wrap"` wraps inside narrow columns/Stacks while keeping `max-content` in wide slots, and `data-axm-atom="container"` isolates its interior with `container-type: inline-size` and draws its starting contribution from its enclosing group's `--axm-measure` ruler (requiring `refresh()` after toggling `hidden`).
- Fixed/wrap atoms preserve natural/wrap CSS sizing with zero margin and at least one nonzero rendered dimension (`0×0` means hidden). Container atoms claim only `"place"` in `claims.ts`, so independent compositions or `More` rows can be mounted inside them.
- Nested groups may carry length-resolved inline padding and border (measured automatically through a `1px` `enclosure` probe) with zero inline margin. Percentage gaps, paddings, or measures are outside this contract.
- Group containers must accept inert mechanical `div` children (`slot`, `ruler`, and `enclosure`). Those children affect `:empty` and `:last-child`; `ul`/table integration is outside this adapter.
- Runtime metadata and mechanical attributes are reserved. Switchers may also declare `data-axm-allocation="equal" | "grow"`. Transfer between independently registered compositions releases the source registration’s ownership before acquiring the destination’s.
- Row-only one-line stops, ceilings narrower than starting measure, images, vertical writing and cross-shadow authored nesting remain separate contract work.

## Observing an explanation without changing the layout

Auxiliary targets carry exactly the dimensions their consumers need. Their unused axis is zero. An observation may depend on its host or an ancestor changing arrangement, but must not accidentally subscribe to a descendant's changing height. Dependent targets sit deeper than the deciding Switcher's targets, allowing same-frame redelivery.

Stage, viewport, code-panel and Shelf width observers use native zero-height boxes. Numeric captions observe the relevant axis of the first adjacent pair's CSS-anchored gap bands. Mode names follow the coordinator's attribute changes and read effective CSS direction, including derived nested rows. Inspection does not copy node rectangles into another drawing layer.

Remaining geometry/style reads have specific consumers:

| Read | Consumer and invalidation |
| --- | --- |
| One viewport rectangle and direction | Pointer-down establishes the drag origin and logical direction. Pointer moves write width through one coalesced frame. |
| Shelf scroll extent, client size and computed overflow | The guide's explanatory note, when its width or anchored member extent changes. Keyboard access is independent of this readout. |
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
