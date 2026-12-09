# Axiomatic

Describe a hierarchy once, and let its composition carry the layout through changes in content and available space.

An article has a headline, a byline, and a body. A result has supporting facts and a next action. You already know which things belong together. Axiomatic aims to make that understanding enough to get useful spacing and responsive behavior, without repeatedly tuning each boundary.

This is the working guide for a library in development. Its examples execute a small candidate foundation; prose ceilings, general spacing and hierarchy algebra, and final public API names remain open.

[Start with the primitives](onboarding/index.md), then [compose them through a change of width](onboarding/changing-space.md). The [investigation study](onboarding/investigation.md) puts those ideas beside a real interface problem.

To integrate the experimental `@design-axioms/layout` alpha package (published on npm under the `alpha` tag)—covering single-line native links and buttons, wrapping atoms (`data-axm-atom="wrap"`), isolated container subtrees (`data-axm-atom="container"`), enclosed nested groups with `Switcher` row allocation (`equal` / `grow`), aligned key-value pairs (`PairList`), unified 1/2/3-region page shells (`Shell` with `commandfor` primary / `popovertarget` supported and agnostic `Switcher`/`More` headers), overflow rows via `@design-axioms/layout/more`, and Wadler-Lindig inline switchers (`InlineSwitcher`) via `@design-axioms/layout/inline`—follow [Use native actions in your app](onboarding/native-actions.md).

[Open the playground](/_media/documentation/playground/index.html) to compose your own. Keep named drafts in your browser, compare the same composition in a wide card and a narrow rail, and share a fixed snapshot of what you made. The guide and playground use the same primitives.

Explore the interactive [Living Architecture Showcase](/studies/showcase/) (6/6 shipped micro → meso → macro specimens from `packages/layout/`, `packages/layout/more`, and `packages/layout/inline`) and the [Sizing & Composition study](/studies/sizing/).
