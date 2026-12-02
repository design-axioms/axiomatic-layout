import "@design-axioms/layout/style.css";
import { registerAuthoredComposition } from "@design-axioms/layout";

// The application owns its elements and their behavior. Follow does nothing
// without this handler, so index.html disables it and this enables it: before
// this module runs, and without JavaScript, the page offers only what works.
const follow = document.querySelector<HTMLButtonElement>("#follow")!;
const state = document.querySelector<HTMLOutputElement>("#follow-state")!;
follow.addEventListener("click", () => {
  const following = follow.getAttribute("aria-pressed") !== "true";
  follow.setAttribute("aria-pressed", String(following));
  state.value = following ? "Following" : "Not following";
});
follow.disabled = false;

// The package arranges those same elements. This page never adds, moves or
// removes an action and keeps the group for its whole life, so it has no use
// for the `refresh()` and `dispose()` that registration returns.
registerAuthoredComposition(document.querySelector<HTMLElement>(".actions")!);
