# Axiomatic Layout

Describe a hierarchy once, and let its composition carry the layout through changes in content and available space—without media-query breakpoints or DOM cloning.

An article has a headline, a byline, and a body. An action bar has a primary destination and related secondary controls. You already know which things belong together. Axiomatic Layout uses that hierarchy to keep related items close, separate distinct groups, and switch arrangements based on actual content and available space.

## Choose where to start

### Learn the model (3 interactive chapters)

Build intuition through live compositions you can group, arrange, and resize directly in the page:

1. [Compose a hierarchy](onboarding/index.md) — group what belongs together and compare `Stack`, `Shelf`, and `Switcher`.
2. [Keep relationships through change](onboarding/changing-space.md) — nest groups so each level responds independently to its own space.
3. [Try a real composition](onboarding/investigation.md) — compose an investigation card, edit your own, and see how the teaching notation maps directly to HTML.

### Use in your app (`@design-axioms/layout@alpha`)

Add intrinsic responsive layout to native HTML elements your application already owns:

1. [Action bars with Switcher](onboarding/native-actions.md) — install `@design-axioms/layout@alpha` and wire up a single-row / single-column action bar in five minutes.
2. [Nested groups, allocation, and PairList](onboarding/nested-groups.md) — nest groups, control row allocation (`equal` and `grow`), configure wrapping or container atoms, and align key-value lists.
3. [Shells, overflow, and inline breaking](onboarding/shells-and-overflow.md) — build 1/2/3-region page shells, overflow bars with `@design-axioms/layout/more`, and adaptive inline breaking with `@design-axioms/layout/inline`.

## Playground and studies

- [Playground](/_media/documentation/playground/index.html) — compose your own hierarchy, compare it in a wide card and a narrow rail, save drafts in your browser, and share fixed snapshot links.
- [Living Architecture Showcase](/studies/showcase/) — six interactive micro, meso, and macro specimens running the published `@design-axioms/layout`, `@design-axioms/layout/more`, and `@design-axioms/layout/inline` modules.
- [Sizing & Composition study](/studies/sizing/) — controlled `ch`-unit comparisons of equal widths, growth limits, readable title bounds, and collapsible action groups.

> [!NOTE]
> `@design-axioms/layout` is published on npm under the `alpha` dist-tag (`pnpm add @design-axioms/layout@alpha`). The API reference below documents the published `@design-axioms/layout`, `@design-axioms/layout/more`, and `@design-axioms/layout/inline` entry points. Prose ceilings, general spacing algebra, and final public API names remain under active design.
