# Sizing without erasing hierarchy

This working model follows the equal-card/bounded-title comparison. It preserves the [CSS-first foundation](CSS-FIRST-AXIOMS.md) and keeps general prose sizing, nested composition laws and public API spelling open. The comparison it describes is an experiment; it adds no package sizing contract.

Hosted static builds serve the interactive comparison at `/studies/sizing/`. To open it locally, [build the standalone page](../experiments/08-allocation-disclosure/README.md#open-build-and-test). The earlier measurements this model draws on are not in the repository. Their constraints and counterexamples are restated here, with their numbers, so the model can be read and questioned without them.

## The purpose we are preserving

An author should express what belongs together and how it should arrange, then move that composition into another slot without reconstructing the whole page's layout. Useful properties should survive composition without the author attending to them while choosing and combining primitives. That is the project's founding request, carried by [the first axiom](CSS-FIRST-AXIOMS.md#1-composition-declares-relationships-adaptation-preserves-them). It is a goal for local reasoning. It is not proof that every wrapper preserves geometry or that every composition has one context-free width.

Hierarchy is part of that promise. When a Shelf beside a Stack becomes two Stacks, orientation stops distinguishing them. The request that raised this example asks us to preserve readable grouping, and offers a rule of two cues as inspiration rather than a literal law. The chapter cards retain attachment between label and title, enclosure around each link, and separation between links in both arrangements. Their fixed gaps and padding demonstrate these relationships; they do not settle a general spacing formula.

The project's early foundation review separated membership, prominence, presentation and mechanical nesting. The sizing model should preserve those distinctions too. Equal widths do not mean equal importance. A title's content role does not determine its prominence. A measurement box introduces no new authored group.

## The smallest model

Keep ordered content and groups, with an arrangement for each group. Sizing describes relationships among those existing boxes and their supported content contracts. The comparisons do not require a new primitive for each size we can measure. A declared group keeps its membership and identity even when empty or containing one member; that does not establish that adding a group leaves external sizing unchanged.

| Choice                                                                 | Responsibility                                                 | What composition should supply                                                |
| ---------------------------------------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Match sibling card widths, or let each start from its own contribution | The parent relating those immediate members                    | A row requirement and allocation consistent with that same relationship       |
| Wrap or bound the title's text box                                     | The title's content policy                                     | The title respects its own constraint inside the space it receives            |
| Place a label and title together, including enclosure and alignment    | The card's composition                                         | Its starting requirement accounts for both children and enclosure             |
| Decide whether the whole row fits                                      | Switcher, through its supported adapter and shared coordinator | An atomic row/column choice from the current independent slot and requirement |

The parent of the cards and the parent of their text are different boundaries. A card's parent matches the outer boxes. Inside a card, the Stack arranges and aligns the label and title. The title can stop widening while the card remains a large navigation target with a matching surface. This case needs no independently authored Stack growth ceiling.

The box a setting constrains is separate from where the author supplies its value. A shared configuration might provide a text measure, with a local override, while the constraint still applies only to the text box. Neither configuration syntax nor a default prose measure is chosen here.

A local constraint can still influence what an ancestor needs through intrinsic sizing. Keeping a ceiling on the title does not mean the parent may ignore the title's constraints; it means the parent does not automatically acquire that same ceiling. The unchanged fit in this comparison depends on its supported starting recipe and the bound being above the title's start.

### Starting contribution, allocation and limits

For the supported horizontal-writing chapter specimen, a Stack's inline starting contribution is its larger child contribution plus enclosure. An individual-width row combines its member starts and gap. A matched pair uses the larger start twice and the gap. CSS performs this composition; these descriptions are not a proposal to write a recursive width solver.

Shelf and Switcher can share a row-allocation intention. Switcher additionally asks whether that row fits; Shelf remains a row with its declared overflow behavior. Matching therefore can change a fit requirement without being a special Switcher policy. A whole-card growth stop, by contrast, does not change this specimen's starting row.

An earlier version of the specimen used different intrinsic CSS encodings under the equal-track and individual-width recipes. Rereading it, and probing the three engines, showed that this difference followed the experimental whole-card stop, not the parent's width relationship: the uncapped individual-width cards can use the matched cards' title recipe. The one-line stop still needs a separate representation of the title's starting contribution and its natural one-line extent. A starting contribution is not a hard minimum on the live box: a title can use less room in a narrow column.

Two different constraints need to remain distinct. The title's **bound** applies to its box in both rows and columns. The experimental whole-card **stop** governs how much extra width the card accepts while sharing a row; the card fills its column even beyond that stop. Who authors that stop remains open. Its current mechanism must not turn into a general maximum-width contract by accident.

The useful direction is: **supported starting needs compose outward; allocated space flows inward; each constraint keeps its box and its conditions.** This is an ownership account, not a guarantee that arbitrary nested content is already supported. Starting needs do not imply that a group automatically inherits all its descendants' bounds or stops.

## What the comparisons establish

With the opening chapter titles, the individual starts are 21ch and 28ch, including padding. Their row needs 51ch with the 2ch gap. Matching makes both starts 28ch and the row requirement 58ch. Once the row fits, CSS distributes available space according to the selected recipe. Matching and limiting growth are distinct choices.

At 100ch, both matched versions give each card 49ch. The filling title boxes take 45ch inside the padding; the bounded ones take 30ch. At 60ch both title boxes take 25ch, so the bound has no effect. Below 58ch the cards become a column, while the text bound continues to apply. A bounded title can wrap more and make its card taller; only the widths and fit are held equal.

The illustrative 30ch bound exceeds the existing 24ch title starting contribution. Both variants reuse the same starting recipe, faithfully in this case because the bound cannot reduce that start. This is not evidence for what should happen when a ceiling is smaller than the authored starting contribution.

An earlier trace exposed a different disagreement. It put a wrapping finding beside a 20ch action in a 60ch row with a 2ch gap. Flat, the finding counted at its 30ch start, the row needed 52ch, and CSS gave the finding the remaining 38ch. Grouping the finding with a short heading in an undecorated Stack changed nothing in the adapter, which kept reporting 52ch. CSS, however, started that Stack at its widest child's max-content contribution and assigned it 145ch. A later CSS-only candidate recovered the 52ch boundary and a 38ch Stack at 60ch, and let a wider heading move the boundary. That finding supports a CSS-first approach; it does not qualify every later ceiling mechanism.

A later nested-card comparison supplies the counterexamples. A row of short and long prose started at 44ch whether both members were flat or either was wrapped in an undecorated singleton Stack. At 60ch, a candidate whose groups keep growing gave the flat members 12ch and 46ch, and 20ch and 38ch once the short member was wrapped: the group changed how the surplus was shared while preserving the starting requirement. A recipe that inherits the text's ceiling kept 12ch and 46ch for those shapes in Chromium and Firefox. In WebKit a direct long member stayed at its 30ch start until it was wrapped. Giving direct members a specified intrinsic inline size fixed that in all three engines, and then clamped a Stack containing a row: at 82ch it received 52ch instead of 60ch. That refinement was not adopted. Those cases prevent us from silently turning this card comparison into a general inheritance or wrapper-invariance law.

The rereading also recovered a disclosure counterexample: an 8ch trigger and a 40ch expanded group have no useful intermediate 24ch form. One start and one stop cannot describe every member. Outside-in processing establishes dependency order; it does not decide whether this member should give way before growing prose or an enclosing Switcher. That policy remains open, including More inside Switcher.

## Architecture that follows

The [current runtime](CSS-FIRST-RUNTIME.md) already has the necessary core boundary:

- CSS owns flow, intrinsic sizing, allocation, gaps, overflow and decoration.
- Each qualified adapter establishes a requirement independent of the mode being decided and an independently constrained slot.
- The shared coordinator receives measurements and invalidations and makes exceptional decisions. Plain Stack and Shelf acquire no measured sizing loop.
- Content components keep their own wrapping, formatting, copy and selection contracts. CodeBlock's column minimum is not a general row-fit setting.
- More remains an internal optional behavior. Its selection, prefer-inline ordering, focused-member retention and press protection stay outside core sizing. Stable identity and native interaction meaning are obligations; More's particular retention rule is one behavior's implementation of them.
- Teaching captions and width controls explain or offer space. They do not allocate it.

The existing distinction between controlled teaching content and application-owned natural-width actions remains necessary. Building an inert representation from known content is not permission to clone arbitrary live controls. A generic prose adapter still needs evidence for ownership, wrappers, mutation, fonts and supported writing modes.

### How the comparison is built

The chapter specimen has one authored pair of cards and four treatments. An earlier version repeated that structure in four hand-maintained sections, each with a live and a starting representation. Title edits already had one source; the structural correspondence still depended on editing repeated markup consistently. The comparison now makes that correspondence structural:

1. The fixed chapter pair and its four supported treatments are described once, privately within [the experiment](../experiments/08-allocation-disclosure/README.md). The description keeps ordinary content, order and the distinctions between parent width matching, an outer-card stop and an inner-title bound.
2. The build generates the persistent live markup and the inert starting markup from that controlled description. The differences between the two stay explicit. Application DOM is never cloned, and neither resize nor a comparison change rebuilds the cards.
3. The parents keep their equal-grid and individual-width flex relationships. The three rows without a whole-card stop share the title's starting recipe. Only the experimental one-line-stop row keeps the hidden title twin and a specified intrinsic inline size, including in its starting copy. The specified size carries a demonstrated WebKit constraint for that recipe.
4. The title-caption markers are generated at build time as well. They observe existing title boxes and stay out of the geometry decisions.
5. The shared coordinator, package exports and More are unchanged. This comparison is not the public API's first spelling.

This simplifies one relationship while making another proof explicit. The matching comparison shares a single title recipe; the no-stop and one-line-stop growth comparison uses two recipes whose starting requirements must continue to agree. Keeping the exceptional mechanism beside the unsettled stop makes that obligation easier to find, and the browser tests check it for short, long, one-letter, empty and unbroken titles.

Removing repeated markup earns its place only if the constraints become easier to maintain and the result stays the same. A general renderer, constraint registry or content-sizing protocol would widen the task before the supported cases justify it.

### Questions deliberately left for later

- How a content ceiling smaller than its starting contribution affects the row requirement.
- How equal outer widths compete with different hard limits on those same outer boxes.
- Whether an undecorated declared singleton group should preserve external sizing; mechanical wrapper semantics are a separate question.
- Mixed rows/Stacks/Switchers, richer content, semantic wrappers, slots and other writing modes.
- Members with separate useful forms, such as a collapsed disclosure or More inside Switcher, and their competition with growing content.
- Who declares a row-only growth stop, and how matching would work for the application-owned action adapter whose qualified requirement is an observed sum.
- General growth sharing, spare-space placement, prose defaults/overrides and public names.
- Spacing, density and prominence laws across independently authored groups. Matching widths is one useful relationship, not the whole hierarchy algebra.

These questions should have concrete examples and explicit decisions before changing behavior or author obligations. They need not block the bounded source distillation above or the already separate package-consumer work.

### Phase 4B application-owned contract (6 December 2026)

Informed by real `ts-docs` consumers (`Files` heading and `.chapter-nav`), `@design-axioms/layout` now carries the twin-free subset established above for application-owned DOM:

- **Wrapping and isolated container atoms:** `data-axiomatic-atom="wrap"` preserves `max-content` fit when room exists while wrapping cleanly in narrow columns; `data-axiomatic-atom="container"` isolates arbitrary subtrees with `container-type: inline-size` (zero ResizeObserver loop risk, clearing inherited `--axiomatic-unbounded-direction`) and takes its starting contribution from the enclosing group's `--axiomatic-measure` ruler. Inside a `container` atom (`"place"`-only claim), independent nested Switchers or `More` rows adapt to that container's allocated width without claiming conflicts.
- **Enclosed nested groups:** measured nested groups report their length-resolved inline padding and border via an inert `enclosure` probe without leaking internal sizes out.
- **Row allocation modes on `Switcher`:** `data-axiomatic-allocation="equal"` (`n × max(starts) + gaps` in row fit, CSS Grid equal tracks when `row`) and `data-axiomatic-allocation="grow"` (`flex: 1 0 auto`, or `flex: 1 0 var(--axiomatic-measure, 0px)` on direct `container` atoms).

Still deliberately left open and outside this package contract: content ceilings narrower than `--axiomatic-measure`, row-only one-line stops requiring hidden title twins, content-exact short-title prose shrinking without duplication, and general spacing/density algebra across arbitrary trees.

## Qualification

`pnpm test:browser` builds the comparison and runs [its browser tests](../tests/browser/sizing/chapters.spec.ts) in Chromium, Firefox and WebKit. They drive the page through its own controls and state this model's constraints for the controlled chapter specimen:

- the 51ch and 58ch fits, with a row that exactly fits counted as a row;
- allocation under each parent, and growth that stops at one line in a row but not in a column;
- equal cards around filling and bounded title boxes, in rows and in columns;
- edited titles that are short, long, one letter, empty or one unbroken word, including the agreement between the two growth recipes;
- recovery when space returns, and when a row the comparison had set aside is shown again;
- the same live links, focus and selection across resizing, and the same titles and width across comparisons.

[A second file](../tests/browser/sizing/collapsible-group.spec.ts) covers the page's earlier whole-group example and its hold.

Before publication, the comparison as now built was also compared state by state with the page it replaced: generated semantics, card text and geometry in all three comparisons, with the same kinds of edited title, in the three engines. That check needed the earlier page and cannot be repeated from this repository; the tests restate its constraints directly.

Playwright's builds of the three engines are not the shipping browsers. Physical Safari, touch, screen readers, browser zoom and classic scrollbars remain unchecked. The equality of starts is qualified for this plain-text specimen in horizontal writing. It is not a law for text or for nested content.

The user-established constraints behind this model are the [CSS-first axioms](CSS-FIRST-AXIOMS.md): composition declares relationships that adaptation preserves, decisions come from content and its actual slot, CSS owns geometry, and Switcher is one atomic decision with a narrow runtime boundary. Historical model proposals are not additional decisions.
