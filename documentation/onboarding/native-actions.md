# Action bars with Switcher

Suppose your app already renders a small group of native controls—for example, an **Open session** link, a **Follow** button, and an **Other runs** link. You want them to sit in one row when all three fit and move together into one column when they do not. Ordinary row wrapping would leave two actions on the first line and one alone below.

`@design-axioms/layout` arranges the elements your application already owns. It never clones, replaces, or reorders your DOM nodes, so your semantics, reading order, event listeners, keyboard focus, and control state survive every arrangement change.

> [!NOTE]
> `@design-axioms/layout` is published on npm under the `alpha` dist-tag (`pnpm add @design-axioms/layout@alpha`). To test an unreleased checkout from a local archive, see [Developing the guide](../README.md#testing-an-unreleased-checkout-from-a-local-archive).

## 1. Start from the controls your app already owns

Begin with the native links and buttons your page already renders, with your own behavior and styling. Here is a session action bar where **Open session** and **Other runs** navigate to page sections and **Follow** toggles its `aria-pressed` state:

```html
<div class="slot">
  <nav class="actions" aria-label="Session">
    <a href="#session">Open session</a>
    <button id="follow" type="button" aria-pressed="false" disabled>
      Follow
    </button>
    <a href="#runs">Other runs</a>
  </nav>
</div>
<p><output id="follow-state" for="follow">Not following</output></p>
```

Your application keeps direct ownership of both behavior and appearance:

- **Honest before-JavaScript behavior:** the two links work immediately without script, while **Follow** starts `disabled` until your click handler attaches and enables it.
- **Visual styling and state:** colors, padding, borders, typography, focus styles, and toggle state stay in your own CSS and script.

## 2. Install `@design-axioms/layout`

Install the alpha package in your application:

<div class="package-commands">
<div data-package-manager-variant="pnpm">

```sh
pnpm add @design-axioms/layout@alpha
```

</div>
<div data-package-manager-variant="npm">

```sh
npm install @design-axioms/layout@alpha
```

</div>
</div>

With Yarn, run `yarn add @design-axioms/layout@alpha`. `@design-axioms/layout` is dual-licensed under MIT or Apache-2.0 (`MIT OR Apache-2.0`).

## 3. Mark the group, load the stylesheet, and attach

Declare the group's arrangement with `data-axm="Switcher"` and mark each action as a member with `data-axm-atom`. Wrap the root group in `<axiomatic-layout>` for declarative lifecycle management—or call `registerAuthoredComposition(element)` directly after mount:

```html
<div class="slot">
  <axiomatic-layout>
    <nav class="actions" data-axm="Switcher" aria-label="Session">
      <a data-axm-atom href="#session">Open session</a>
      <button
        data-axm-atom
        id="follow"
        type="button"
        aria-pressed="false"
        disabled
      >
        Follow
      </button>
      <a data-axm-atom href="#runs">Other runs</a>
    </nav>
  </axiomatic-layout>
</div>
<p><output id="follow-state" for="follow">Not following</output></p>
```

Import `@design-axioms/layout/style.css` and `@design-axioms/layout` (which registers `<axiomatic-layout>` automatically when `customElements` is present) and wire your own control behavior:

```ts
import "@design-axioms/layout/style.css";
import { defineAxiomaticLayout } from "@design-axioms/layout";

defineAxiomaticLayout();

const follow = document.querySelector<HTMLButtonElement>("#follow");
const status = document.querySelector<HTMLOutputElement>("#follow-state");
if (follow && status) {
  follow.addEventListener("click", () => {
    const following = follow.getAttribute("aria-pressed") !== "true";
    follow.setAttribute("aria-pressed", String(following));
    status.value = following ? "Following" : "Not following";
  });
  follow.disabled = false;
}
```

If you prefer imperative registration without the `<axiomatic-layout>` wrapper element, import `registerAuthoredComposition` and pass the outermost group's `HTMLElement`:

```ts
import "@design-axioms/layout/style.css";
import { registerAuthoredComposition } from "@design-axioms/layout";

const actions = document.querySelector<HTMLElement>(".actions");
if (!actions) throw new Error("Missing .actions element");

const composition = registerAuthoredComposition(actions);
```

`@design-axioms/layout/style.css` is self-contained (no `@import` rules) and requires no guide editor, inspector, or resizer code. If your bundler emits a separate CSS file, link it in your HTML.

## 4. Give the group a bounded host

A Switcher adapts to the **actual space your host supplies**, not a media-query breakpoint and not a fixed pixel constant. Place it inside any bounded container (card, sidebar, toolbar slot, or panel) whose inline width does not depend on the group's height.

On a scrolling host with classic scrollbars, add `scrollbar-gutter: stable` so a vertical scrollbar appearing when the Switcher stacks does not shrink the slot width out from under it:

```css
.slot {
  box-sizing: border-box;
  max-inline-size: 100%;
  overflow: auto;
  scrollbar-gutter: stable;
}
```

### Safe CSS-first defaults

Before JavaScript runs—or if it never runs—`@design-axioms/layout/style.css` gives authored groups safe defaults (`Stack` and `Switcher` as columns, `Shelf` as a scrolling row, `PairList` as a 1-column stack, and `Shell` as a 1-column `main` grid with `[popover="auto"]` rails) and keeps marked atoms at their natural single-line width. You do not need custom pre-hydration fallback selectors.

Keep styling your links and buttons in your own CSS, while avoiding overrides to the atom sizing contract on default `[data-axm-atom]` elements (`white-space: nowrap`, non-shrinking, non-stretching, zero margin) so fit checks match what is rendered.

## 5. Try it in your running page

1. **Resize the host container or browser window.** All three actions share one row while their natural widths and row gaps fit, and switch together into one column the moment they do not—never leaving a lone trailing action.
2. **Use the controls across a switch, then lengthen a label.** Toggle **Follow** with the keyboard and narrow the window: the exact same DOM node stays focused with its listener and `aria-pressed` state intact. Change **Follow** to **Follow session updates** and resize again: the switch point moves automatically with the content.

Under the hood, native CSS owns flex direction, gaps, and atom sizing, while one shared per-document `ResizeObserver` watches your real atom boxes, a gap ruler, and the Switcher's available slot—publishing only `data-axm-arrangement="row" | "column"` when fit changes.

## 6. Updates, cleanup, and shadow roots

Everyday changes—editing labels, changing fonts or `--axm-space`, toggling `hidden` on a group or atom, and resizing the host—update automatically.

- **After structural DOM edits** (adding, removing, or moving a member, or changing `data-axm`), call `layout.refresh()` on `<axiomatic-layout>` or `composition.refresh()` on the imperative handle.
- **On unmount**, `<axiomatic-layout>` disposes automatically in `disconnectedCallback`; with imperative registration, call `composition.dispose()` to remove every added attribute and inert measurement box.
- **Inside a shadow root**, load `@design-axioms/layout/style.css` inside that shadow root and wrap or register the root group `HTMLElement` within the same DOM tree (never pass the `ShadowRoot` itself).

[Next: Nested groups, allocation, and PairList](nested-groups.md).
