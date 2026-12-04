# Chapter cards and one collapsible group

An interactive study with two experiments. Each shows two rows of the same members and changes one thing between them. The chapter cards hold three such comparisons across four persistent rows, and [Sizing without erasing hierarchy](../../research/SIZING-AND-COMPOSITION.md) is the model they support. The second experiment is an earlier one, kept as it was accepted. The study settles no public API, sizing policy or disclosure abstraction.

## Open, build and test

A hosted copy of this site serves the study at `/studies/sizing/`. `pnpm docs:build` writes it there, as `.docs-site/studies/sizing/index.html`, after the reader has written its own pages. The study is one standalone HTML file, so that file also opens directly in a browser. `pnpm docs:dev` and `pnpm docs:serve` answer only the reader's own routes.

To build it somewhere else, from the repository root:

```sh
node experiments/08-allocation-disclosure/build.ts /tmp/sizing.html
```

`pnpm check` type-checks this folder and `pnpm format:check` covers its sources. `pnpm test:browser` builds the study and runs [its browser tests](../../tests/browser/sizing/chapters.spec.ts) in Chromium, Firefox and WebKit; [Qualification](#qualification) describes them.

## What the page shows

| Experiment                      | First row                                                              | Second row                                              |
| ------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------- |
| Chapter cards · Matching widths | Each card starts at its own width                                      | The two cards match widths                              |
| Chapter cards · Limiting growth | The same first row: the cards share all of the row's extra width       | Each card stops at its one-line content size (in a row) |
| Chapter cards · Cards and text  | Equal cards with filling title boxes                                   | Equal cards with bounded title boxes                    |
| One collapsible group (earlier) | A Shelf whose three secondary actions form one group that may collapse | The same group in a plain Shelf, without disclosure     |

One edge beside both rows sets the space they are offered. Drag it, step it with the arrow keys, or type a width. Each experiment keeps its own width. Above each row, thin bars show that row at its starting size, to scale. Where a bar passes the edge, the row does not fit.

The chapter comparison opens side by side on wider windows, with aligned headings, live examples and authoring sketches. Both panels still receive the same actual width. Choose **Stacked** when a wider example will not fit in each half of the window; narrow windows stack automatically. This changes the surrounding presentation only: it does not scale the examples or change their card-sizing rules. The earlier actions experiment is always stacked.

The page opens on **Cards and text** at 60ch. Where the window supplies that width, both title boxes are 25ch and the limit has no effect yet; the caption explains this. Widen past 70ch, choosing Stacked when needed, to see the title boxes separate while card widths stay equal. The other two comparisons remain selectable.

The page uses one monospace font, so a width in `ch` is a count of characters. Padding is in characters and edges are painted; allocation can assign fractional character widths, as the captions show.

## Chapter cards

The cards are the Previous and Next links at the end of a ts-docs chapter. Each is a Stack of a label and a title. Every row keeps the same membership, inner attachment gap, enclosure padding, and separation between cards. “The relationships every row preserves” names those shared cues. The specimen uses a 0.1rem label/title gap, 0.6rem block and 2ch inline padding, and a 2ch inter-card gap. These are fixture values, not a proposed spacing vocabulary.

**The title contract belongs to this page.** A title contributes no more than 24ch to its card's starting size and wraps beyond that. A card's start is the larger of its label and its title's capped contribution, plus 4ch of padding. This is not a prose policy.

### One description, written twice

`chapter-rows.ts` describes the two cards and the four rows once. The build writes each row from it: the live Switcher and, from the same cards, the inert starting row its fit is measured from. The two representations differ in a short list kept in one function: links and `small` against inert spans, `rel` against `data-rel`, and which extents a caption reads. The live row also has the slot and, in one row, the title bound. A row's allocation is written to both, including the one-line stop, because that stop selects its card recipe in the starting row too.

Each row gets only what its own relationships need. Twins are written for the row that stops, and nowhere else. The two rows of Cards and text get a zero-height extent inside each live title and a caption for their title boxes. A row has a sentence only for the comparisons it takes part in, so the bounded row has none about growth. A title is written to its own `copy` element, so editing it never removes the boxes beside it.

This runs only in the build. The four rows are persistent markup: nothing is rendered or copied in the browser or on resize, and a hidden row keeps its nodes. It works because the page owns this content. It is not a way to clone an application's elements, and it is neither a library nor an API.

### Card allocation: two relationships, compared one at a time

An earlier version compared equal slots with cards “sized by their content”. That pair changed two things at once, and each explains different numbers:

- **Whether the cards match widths** decides what a row needs. Matched cards both start at the larger start, so a row needs it twice. Cards on their own widths need only the sum of their starts.
- **Whether a card's growth stops** decides where width goes once the row fits. It plays no part in whether the row fits.

These first two comparisons use three rows and show two at a time. One reference row is shared between them. The third comparison, described below, reuses the equal-card row and adds a fourth row with bounded text inside equal cards. The numbers are for the titles the page opens with.

| Row                           | Cards start at | Extra width                                                          | A row needs | At 60ch       | At 100ch              |
| ----------------------------- | -------------- | -------------------------------------------------------------------- | ----------- | ------------- | --------------------- |
| Each card's own width         | 21ch and 28ch  | Equal shares                                                         | 51ch        | 25.5 and 32.5 | 45.5 and 52.5         |
| Equal widths                  | 28ch and 28ch  | Equal shares                                                         | 58ch        | 29 and 29     | 49 and 49             |
| Stop at one-line content size | 21ch and 28ch  | Equal increments among growing cards, redistributing after each stop | 51ch        | 21 and 37     | 21 and 48, 29ch spare |

- **Matching widths** shows the first row beside the second. Changing width matching changes both the fit requirement and allocation: 51ch against 58ch, and 45.5/52.5 against 49/49 at 100ch. Both rows use all the width they are offered.
- **Limiting growth** shows the first row beside the third. Both need 51ch and become rows together. They differ only in where the extra width goes. With the opening titles, the shorter card's one-line size equals its start, so in the third row it does not grow; a Previous title longer than 24ch gives it room to.

Choosing a comparison keeps the offered width, the titles and the side-by-side or stacked presentation. Rows retain their nodes when hidden. Matching widths and Limiting growth share the own-width reference; Cards and text uses the equal-card reference. The sentence that differs between the two rows is marked in both.

**Equal outer widths with hard outer stops remain uncombined.** A one-line stop would ask the shorter card to stop at 21ch while equal widths start at 28ch. Which gives way is undecided. Cards and text limits an inner box instead; it does not settle a conflict between constraints on the same box.

**The descriptions are provisional.** Each row is described in sentences beside it. The sketches show only the hierarchy, which is the same in every row. Neither relationship is given a spelling, so that one does not appear to have one while the other has none. No row is presented as what an author gets by saying nothing. Open: how either relationship would be stated, who would state a stop (the row, the card or its title), where a row's spare width belongs, and how extra width is shared.

### How CSS resolves each row

**One title recipe wherever growth does not stop.** A title contributes at most 24ch to its card's `max-content` size, and a percentage minimum then stretches it to the width the card receives. The own-width, equal and bounded rows all use it. Their cards start at their `max-content` sizes, and each starting row is its parent's rule at `max-content`. Matching widths therefore changes only the parent's rule.

**Equal widths.** The live row is a grid of two equal tracks. Its starting row is the same grid at `max-content`. The browser sizes that as twice the larger card's start plus the gap, so fit and allocation come from one statement. This began as a hypothesis. It held for six title pairs in Chromium, Firefox and WebKit before the page was built on it, and the browser tests keep checking it with edited titles.

**Each card's own width.** The row is a flex row whose cards do not shrink and share one growth factor. Its starting row is the same flex row at `max-content`: both starts plus the gap. With no largest size, the cards take equal shares of the extra width. Equal shares are what this rule does, not a selected sharing rule. The rule applies only while the Switcher is a row.

**Up to one line.** The same flex row, with a second card recipe. A stop at a title's one-line width needs that width as well as the start, and the shared recipe has already spent the title's `max-content` size on the start. So this row uses a second recipe, first tried in an earlier nested-card comparison that is not in this repository. The title is uncapped. A hidden twin of it, no wider than 24ch, gives the card its `min-content` size, where it starts. The card's largest size is its `max-content` width: the wider of its unwrapped label and title, plus padding. The card also specifies `min-content` as its inline size, because a flex basis alone clamps it at its start in WebKit. The twins exist only in this row, in its live cards and in its starting row. Spare space trails the cards because the flex row uses its default packing; that placement is not a selected part of the candidate.

**The boundary is the stop, not the parent.** An earlier version gave every own-width card the twin recipe, and concluded that no single encoding served both parents. The own-width row without a stop has the same widths under the shared recipe, in all three engines. What separates the two encodings is whether a card's growth stops.

That changes which agreement is structural. Matching widths now compares two parents over one card recipe. Limiting growth compares two card recipes that must state the same start: a `max-content` size under a 24ch cap in one, and the twin's `min-content` size in the other. Those two starting rows no longer share their rules, so their equal requirement is something to check whenever either recipe changes. The browser tests check it with titles past 24ch, short, empty, of one letter, and of one unbroken word.

The existing shared coordinator makes the row-or-column decision for all four, from each row's own starting row and a zero-height slot. The starting row never depends on how the live cards are stretched, so a column cannot stick after the space widens. A row the current comparison leaves out is not rendered: its starting row reports no width, and its arrangement is kept. When it is shown again its starting row and slot are reported, and it decides again in that delivery.

### Scope of the one-line stop

The limit applies only while cards share a row. Columns still fill their offered width. One-line size includes the widest of label and title plus padding; a sufficiently short title leaves the label in charge. At 60ch with the opening titles, Previous freezes at 21ch and Next receives the 9ch surplus, reaching 37ch. At 71ch both have reached their limits; beyond that, spare room trails in this specimen. The label/title grouping does not imply this limit, and a one-line measurement does not establish that a larger navigation target has no value.

The comparison describes row allocation that is conceptually shared with Shelf. Switcher additionally compares that starting row with available space. Shelf remains a native row with overflow; no fit observer or new JavaScript sizing solver is introduced here.

### Equal cards with bounded title text

The **Cards and text** comparison reuses the equal-card row as its reference and adds a fourth row with identical card allocation. Only the live title box gains a 30ch maximum. The bound applies in rows and columns; it is never applied to the Stack/card. Previous stays aligned to the start and Next to the end inside the card's 2ch padding. Solid card edges and dashed title-box outlines are painted without changing layout. Short titles still have allocated text boxes: the dashed outline is not a glyph bounding box.

The 30ch number is a fixed experiment value, not a selected prose measure or API. It is deliberately above the existing 24ch starting contribution, so the new row uses the identical starting-row recipe. Both rows need 58ch with the opening titles. At 60ch they allocate 29ch cards and 25ch title boxes. At 100ch both allocate 49ch cards; the filling title boxes take 45ch and the bounded boxes take 30ch. In a 55ch column, each card takes 55ch, with 51ch versus 30ch title boxes. Widening through 58ch changes columns into a row and reduces each title box to 24ch. This follows the space inside the newly shared row; it is not a history-dependent measurement. Bounds below the authored starting contribution remain outside this specimen.

A bounded title may wrap into more lines and make its card taller. Only widths, membership and fit are held constant across the pair. The label's layout is unchanged. This fourth row does not resolve the conflict between equal outer cards and hard ceilings on those same outer cards: it constrains a different box.

The Matching widths and Limiting growth comparisons remain available. Fixed rows retain their nodes when hidden. The chosen comparison names both its reference and its variation; no row recipe is rewritten on resize. Text captions observe zero-height extents inside the title boxes through the existing caption observer. The build writes those extents, as it writes the ones for starts and cards; the script creates no element for them. The core coordinator, primitive sizing logic and shared width interaction are unchanged. These observers describe CSS's result and never allocate widths.

## One collapsible group, an earlier experiment

This experiment predates the chapter comparisons. It is kept as it was accepted, with its whole-group rule and its original broad interaction hold, and the page says so where it shows it. It is not the current selective More. That behavior is internal to the package, and [the runtime account](../../research/CSS-FIRST-RUNTIME.md#more-an-optional-behavior-beside-the-primitives) describes it.

`Open investigation session` always stays in the row. `Other runs`, `Alert in Vercel` and `Follow investigation` form one group. The group is in the row when the whole row fits the space the Shelf is offered, and behind an `Actions` trigger otherwise. A row that exactly fits is in the row. When even `Open` and the trigger cannot fit, the Shelf scrolls, as a plain Shelf does.

**One element, two forms.** The group's own element is the panel. While it carries the `popover` attribute it is a native popover, shown in the top layer beside its trigger with CSS anchor positioning. Without the attribute it is an ordinary part of the row. Script sets or removes that one attribute. No control is copied, recreated or moved, so links stay links and Follow keeps its state. The panel holds ordinary links and buttons in DOM order. It claims no menu role.

The panel uses native anchor alignment within viewport insets, with a block flip when it needs to open above its trigger. The Shelf leaves room below its controls for the native horizontal scrollbar. Neither uses script to position a panel or allocate a member's width.

**The decision** is in `collapsible-group.ts`. Its whole-group rule is local to this experiment, while its measurements and invalidations use the same document coordinator as Switcher and the internal More. It compares two reported widths, the Shelf's slot and the expanded row. Every report in a delivery is received before the decision concludes, and the attribute is written only when the answer changes. Finishing an interaction invalidates this same decision; disposing it stops both the decision and its measured inputs.

**The expanded row is a passive copy of the labels.** This version retains the native closed popover's `display: none` behavior, so it reads the expanded requirement from inert copies under the same styles. They are never controls. A label that changes is copied again, and the browser then reports the new width. Gap and inherited type changes reach the copies through CSS. A style applied to the live row alone would not. The internal More keeps its hidden live controls measurable instead, so copying is not a universal requirement. Sharing the coordinator did not change this experiment's measurement or presentation contract.

**While someone is using the row, the group keeps its form:** while the panel is open, while focus is anywhere in the row, and while a control is being pressed. This is the original broad hold. The row may scroll in the meantime. The decision is made again when that ends. So a control is never taken from under a reader, and Escape returns to a trigger that is still there.

## Who does what

- `chapters.css`, `actions.css`: the compositions under test. CSS resolves every width.
- `chapter-rows.ts`, `build.ts`: the chapter cards and their four rows described once, and the build that writes their markup into the page.
- `switcher-row.ts`: registers a Switcher with the shared coordinator from its starting row.
- `collapsible-group.ts`: the group's decision and its holds.
- `chapters.ts`, `actions.ts`: each experiment's content, application state and captions. `chapters.ts` also owns which of its three comparisons is shown.
- `study.ts`, `available-width.ts`, `experiment.ts`: the page, the width control and the shared caption helpers.
- `study.css`, `measure-boxes.css`, `index.html`: the page.

Script sets the offered width, the titles, the Follow state, which chapter comparison is shown, a Switcher's arrangement and the group's `popover` attribute. Nothing assigns a member's width.

## Limits

- **Not shown:** keeping some actions and moving the rest behind More, a group inside another group or a Switcher, and a group beside a member that grows.
- **The one-line stop's twin recipe is qualified for these two cards.** The counterexamples found for that recipe in the earlier nested-card comparison apply to it, and so to that row alone: a member with no group around it is clamped at its start in WebKit, and the fix clamps a group containing a row in all three engines. [The model](../../research/SIZING-AND-COMPOSITION.md#what-the-comparisons-establish) restates both with their numbers.
- **The shared recipe has its own open case from that comparison.** Where groups keep growing, wrapping one member in a group changes how the extra width is shared. Whether grouping alone should preserve a member's external sizing is undecided.
- **Still open for the chapter cards:** a title bound smaller than the title's start; equal widths with a stop on the same cards; who states a stop, where spare width belongs and how growth is shared; nested rows, Stacks and Switchers; and rich content.
- **These titles do not separate sharing rules.** In the row that stops, the shorter card cannot grow, so the longer card takes all the extra width under any rule. Equal shares are visible only in the row that does not stop, or with a longer Previous title.
- **The copies cover text labels only.** A control whose width comes from an icon, an image or a custom element would need another way to report its natural size.
- **The interaction hold is still the earlier experiment's original implementation.** It does not adopt the internal More's later refinements for native link dragging, overlapping presses or focus inside shadow roots. Its focus, open-panel, Escape and single-press cases are qualified, and those other interactions are not.
- **A pointer press does not focus a button in macOS WebKit.** There, pressing Follow where only the shorter label fits collapses the group at once. In Chromium and Firefox the button takes focus and the group waits.
- **Removing an action** while it is disclosed is an application event with its own focus question. It is out of scope.
- **Not checked:** a screen reader, physical Safari, touch, classic scrollbars and browser zoom.

## Qualification

`pnpm test:browser` builds the study with the command above and opens that build in Chromium, Firefox and WebKit. Each test has its own browser context and drives the page through the controls a reader uses: the comparison choices, the width field, the edge's keys, the title fields and the window's size. Widths are read from the laid-out boxes in `ch`.

[`chapters.spec.ts`](../../tests/browser/sizing/chapters.spec.ts) states the chapter cards' constraints:

- Own widths need 51ch and matched widths 58ch, and a row that exactly fits is a row. At 100ch the cards are 45.5ch and 52.5ch, or 49ch each.
- A one-line stop leaves the 51ch fit alone and limits growth only in a row: 21ch and 37ch at 60ch, then both cards hold their one-line sizes while the row keeps the rest. A longer Previous title grows to its own stop.
- A bound on the title box leaves card widths and the 58ch fit unchanged: 25ch title boxes at 60ch, 45ch against 30ch at 100ch, and 53.5ch against 30ch in a 57.5ch column. Each bounded title stays at its card's reading edge.
- Short, long, one-letter, empty and unbroken titles change each row's need as the title contract says, the two growth recipes agree on it, and nothing overflows at 20ch.
- A column becomes a row again when space returns, and a row that was set aside decides again when it is shown, in either direction.
- Resizing keeps the same links, focus and selected text. Choosing a comparison keeps the titles, the width and the rows' nodes. Each row is one navigation of two native links; its twins and starting copies are neither exposed to assistive technology nor part of a link's text.

[`collapsible-group.spec.ts`](../../tests/browser/sizing/collapsible-group.spec.ts) covers the earlier experiment: the group is in the row at exactly 85ch and behind Actions half a character below; it keeps its form while its panel is open, while focus is in the row and while a control is pressed; and Follow keeps its state and its button in both forms.

Set `SIZING_STUDY` to an address to test another copy as it stands, such as a preview's `/studies/sizing/`.

These tests use Playwright's builds of the three engines. They do not establish the behavior of physical Safari, touch, a screen reader, browser zoom or classic scrollbars. Where a pointer press does not focus a control, as in macOS WebKit, a press alone holds the group; elsewhere the focus it gives holds it too, so the press hold is observed on its own only in WebKit.
