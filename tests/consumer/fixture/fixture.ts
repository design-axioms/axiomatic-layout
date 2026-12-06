// Copied into the isolated consumer as `qualification/`, and typechecked and
// built there with the consumer's own tools. The only way from here to the
// package is the archive installed in the consumer's `node_modules`.
import { registerAuthoredComposition } from "@design-axioms/layout";

const nested = document.querySelector<HTMLElement>("#nested")!;
// The public signature takes an element, so a composition in a shadow root
// is registered by its own outermost group, not by the root.
const shadowed = document
  .querySelector("#shadow-host")!
  .shadowRoot!.querySelector<HTMLElement>("#shadowed")!;

const mixed = document.querySelector<HTMLElement>("#mixed")!;
const shelf = document.querySelector<HTMLElement>("#shelf")!;
const heading = document.querySelector<HTMLElement>("#heading")!;
const wrapShelf = document.querySelector<HTMLElement>("#wrap-shelf")!;

Object.assign(window, {
  qualification: {
    /** The nested composition as authored, before any registration. */
    authored: nested.outerHTML,
    register: registerAuthoredComposition,
    nested: registerAuthoredComposition(nested),
    shadowed: registerAuthoredComposition(shadowed),
    mixed: registerAuthoredComposition(mixed),
    shelf: registerAuthoredComposition(shelf),
    heading: registerAuthoredComposition(heading),
    wrapShelf: registerAuthoredComposition(wrapShelf),
  },
});
