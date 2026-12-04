import { installCollapsibleGroup, type Hold } from "./collapsible-group.ts";
import {
  bound,
  shown,
  write,
  type Experiment,
  type Page,
} from "./experiment.ts";

/**
 * The investigation's actions, twice: in a Shelf with one collapsible group,
 * and in a plain Shelf for reference. This is the page's earlier experiment,
 * kept as it was accepted, and it says so where it is shown.
 */
export function installActions(page: Page): Experiment {
  const section = (shelf: string) =>
    document.querySelector<HTMLElement>(
      `.variant[data-experiment="actions"][data-shelf="${shelf}"]`,
    )!;
  const collapsible = section("collapsible");
  const plain = section("plain");

  // ---- The application: it owns the controls and the Follow state --------

  // Both rows show the same investigation, so they share one Follow state,
  // and each keeps its own button.
  let following = false;
  const follows = document.querySelectorAll<HTMLButtonElement>(
    'button[data-action="follow"]',
  );
  for (const button of follows) {
    button.addEventListener("click", () => {
      following = !following;
      for (const each of follows) {
        each.setAttribute("aria-pressed", String(following));
        each.textContent = following
          ? "Following investigation"
          : "Follow investigation";
      }
    });
  }

  // ---- Passive copies of the labels, for a row's starting size -----------

  // A starting row holds a copy of each control's label under the same
  // styles. It is inert and never a control. A label that changes is copied
  // again, and the browser then reports the row's new width.
  for (const each of [collapsible, plain]) {
    const live = each.querySelector<HTMLElement>(".actions")!;
    const copy = () => {
      for (const target of each.querySelectorAll<HTMLElement>("[data-copy-of]"))
        write(
          target,
          live
            .querySelector(`[data-action="${target.dataset.copyOf}"]`)!
            .textContent!.trim(),
        );
    };
    new MutationObserver(copy).observe(live, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    copy();
  }

  // ---- The one decision, and what the captions read -----------------------

  const row = collapsible.querySelector<HTMLElement>(".actions")!;
  const group = installCollapsibleGroup(
    {
      row,
      group: row.querySelector<HTMLElement>(".members")!,
      slot: row.querySelector(".slot")!,
      expandedRow: collapsible.querySelector('[data-form="expanded"]')!,
    },
    page.changed,
  );
  const collapsedRow = page.watch(
    collapsible.querySelector('[data-form="collapsed"]')!,
  );
  const groupWidth = page.watch(
    collapsible.querySelector('[data-extent="group"]')!,
  );
  const plainRow = page.watch(plain.querySelector(".actions-start")!);

  const waiting: Record<Hold, string> = {
    open: "Waiting while the panel is open.",
    focus: "Waiting while focus stays in the row.",
    press: "Waiting while a control is pressed.",
  };
  const left = (has: number, used: number) => {
    const spare = Math.round((has - used) * 10) / 10;
    return spare > 0 ? ` · ${shown(spare)} left to the row` : "";
  };

  return {
    id: "actions",
    label: "Earlier experiment: one collapsible group",
    title: "What can a row of actions do when it cannot fit?",
    frame:
      "A Shelf is one row, and it scrolls when its actions cannot fit. Here the three secondary actions form one group that may collapse behind a trigger instead. The group moves whole: all three in the row, or all three behind Actions.",
    tryIt:
      "Widen the space until the group returns to the row. Press Follow: its label gets longer, so the row needs more. Open Actions, then press Escape.",
    standing:
      "An earlier experiment, kept as it was accepted. One whole group moves, beside actions of fixed width. It keeps its original broad hold: the group waits while its panel is open, while focus is anywhere in the row, and while a control is pressed. It is not the current selective More. Keeping some actions and hiding others, nesting, and a neighbour that grows are not shown.",
    startsAt: 60,
    describe(has) {
      const expanded = group.rowNeeds;
      const withTrigger = collapsedRow();
      const takes = groupWidth();
      const reference = plainRow();
      if (
        expanded === undefined ||
        withTrigger === undefined ||
        takes === undefined ||
        reference === undefined
      )
        return undefined;
      const full = page.ch(expanded);
      const { collapsed, hold } = group;

      write(
        bound(collapsible, "resolved"),
        `The group is in the row when the whole row fits: ${shown(full)}. Behind its trigger the row needs ${shown(withTrigger)}.`,
      );
      write(
        bound(collapsible, "status"),
        hold && collapsed
          ? `Collapsed for now. The whole row would fit in ${shown(has)}. ${waiting[hold]}`
          : hold
            ? `In the row for now. The row needs ${shown(full)}, more than ${shown(has)}, so it scrolls. ${waiting[hold]}`
            : !collapsed
              ? `In the row: ${shown(full)} fits in ${shown(has)}`
              : withTrigger <= has
                ? `Collapsed: the whole row needs ${shown(full)}, more than ${shown(has)}`
                : `Collapsed, and the row scrolls: with the trigger it still needs ${shown(withTrigger)}, more than ${shown(has)}`,
      );
      write(
        bound(collapsible, "starts"),
        `Whole row ${shown(full)} · with the trigger ${shown(withTrigger)}`,
      );
      write(
        bound(collapsible, "received"),
        collapsed
          ? `The group takes ${shown(takes)}, as its trigger${left(has, withTrigger)}`
          : `The group takes ${shown(takes)}${left(has, full)}`,
      );

      write(bound(plain, "resolved"), `The row needs ${shown(reference)}.`);
      write(
        bound(plain, "status"),
        reference <= has
          ? `Row fits: ${shown(reference)} in ${shown(has)}`
          : `Row scrolls: it needs ${shown(reference)}, more than ${shown(has)}`,
      );
      write(bound(plain, "starts"), `Whole row ${shown(reference)}`);
      write(
        bound(plain, "received"),
        reference <= has
          ? `All four actions are in view${left(has, reference)}`
          : "Scroll the row to reach the rest",
      );

      if (hold)
        return "The group keeps its form while you are using the row, and changes when you finish.";
      if (!collapsed) return "Both rows fit, and they look the same.";
      if (withTrigger <= has)
        return "The plain Shelf scrolls to reach its last actions. With the group collapsed, all four stay in reach: one in the row and three behind Actions.";
      return `Open and the trigger alone need ${shown(withTrigger)}, so both rows scroll. Nothing is hidden or cut off.`;
    },
  };
}
