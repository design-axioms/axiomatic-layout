# Axiomatic Layout

This local package arranges application-owned groups of native actions. The application keeps the same elements, listeners, focus and form values as each group changes arrangement. The package adds layout attributes and a few inert measurement boxes, and removes them on disposal.

Dual-licensed under [MIT](https://opensource.org/license/mit) or [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0), at your option. Both license texts are included in the package as `LICENSE-MIT` and `LICENSE-APACHE`.

`@design-axioms/layout` (`0.0.0-local.0`, private) is experimental and unpublished; install it from a local archive built from this repository rather than from a package registry. Its attribute and function names are the current experimental integration names, and the spacing policy is provisional. In the Axiomatic repository, [Use native actions in your app](../../documentation/onboarding/native-actions.md) walks through a first working page and adapting your own controls.

```html
<nav id="actions" data-axiomatic="Switcher">
  <a data-axiomatic-atom href="#session">Open session</a>
  <button data-axiomatic-atom type="button">Follow</button>
  <a data-axiomatic-atom href="#runs">Other runs</a>
</nav>
```

```ts
import "@design-axioms/layout/style.css";
import { registerAuthoredComposition } from "@design-axioms/layout";

const actions = registerAuthoredComposition(
  document.querySelector<HTMLElement>("#actions")!,
);
```

## Attributes the application writes

| Attribute | On | Meaning |
| --- | --- | --- |
| `data-axiomatic="Stack"` | a group | Its members stay in a column. |
| `data-axiomatic="Shelf"` | a group | Its members stay in a row, which scrolls when it is too narrow. |
| `data-axiomatic="Switcher"` | a group | Its members share one row when they all fit, and otherwise one column. |
| `data-axiomatic-atom` | every other member | An action or label on one line at its natural width, such as a link or a button. |
| `hidden` | a group or an atom | The member takes no room and no gap. The others keep adapting. |

Every child of a group is another marked group or an atom, so put text inside an atom. Groups nest. An empty group and a group with one member are still groups.

Every other attribute beginning `data-axiomatic-` belongs to the package.

## The stylesheet

`@design-axioms/layout/style.css` is one self-contained stylesheet. Load it in the document or shadow root that holds the composition. It owns each group's flow, gap, overflow and arrangement, and it keeps each atom on one line at its own width.

Registration adds the structural attributes that establish each group as a flex container and select its spacing. The stylesheet can already affect marked elements before registration, including atom wrapping and group direction. The application owns its first-paint and no-JavaScript fallback. A bounded Switcher starts in a column until its first fit decision.

Spacing follows nesting: a group's gap is one step larger than the largest gap inside it, in three steps of 8px, 16px and 32px. Set `--axiomatic-space` to change the 8px unit. Members of a row are at least 1em apart.

## Lifecycle

Register the outermost group once, passing that group's `HTMLElement`. Inside a shadow root, pass the outermost group `HTMLElement` within the shadow root—not the `ShadowRoot` itself—and keep each registered composition within one DOM tree. Registration throws before changing anything if that element is not a group, if a group has a child that is neither a group nor an atom, or if any of the elements already belongs to another registration.

Changes to labels, fonts, spacing, visibility and available width update automatically.

Call `refresh()` after adding, moving or removing a member, or after changing a group's kind. Call it where the application makes that change: an event handler, a task or an animation frame. It throws on the same conditions as registration and then leaves the registration as it was.

Call `dispose()` when the application stops using the composition. It removes everything the package added. To move an element between two registered compositions, refresh or dispose the one it leaves first.

Load one copy of the package in a page. Registrations made through that copy share one `ResizeObserver` and one record of which registration owns each element.

## What keeps the arrangement right

A Switcher is decided from the natural widths of the atoms below it and the gaps between them. That holds within these boundaries. A composition outside them is unsupported, and the package reports nothing about it.

- The host gives the outermost group an inline size that does not depend on the composition's height. A scrolling host with classic scrollbars needs `scrollbar-gutter: stable`.
- An atom keeps the stylesheet's sizing: it does not wrap, shrink, stretch or take a margin, and its width does not depend on any group's arrangement. A rendered atom has a size. An atom wider than its slot overflows, so give the host horizontal scrolling where that can happen.
- A group inside a Switcher has no inline padding, border or margin, and no width bound of its own. Put those on a wrapper outside the composition. The outermost Switcher may have its own padding and border.
- A group's `column-gap` resolves to a length.
- A group accepts appended `div` children. They are inert and take no room, and they count for `:empty`, `:last-child` and child selectors. A `ul` or a table needs a different integration.
- The composition is in horizontal writing and within one DOM tree.

Wrapping paragraphs, images, and members whose width depends on a group's arrangement are outside this contract.

## Building the archive

From the repository root, run `pnpm install --frozen-lockfile`, then `pnpm --filter @design-axioms/layout pack --pack-destination /tmp`. The archive holds this file, the built ES module with its declarations, and the built stylesheet with a declaration that lets TypeScript check its import. All implementation sources are inside this package: `index.ts`, `style.css` and `internal/`. Its build uses the repository's TypeScript configuration and pinned development tools.
