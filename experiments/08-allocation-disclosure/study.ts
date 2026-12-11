import { switcherCoordinator } from "../../documentation/components/source/switcher-coordinator.ts";
import { installActions } from "./actions.ts";
import { bindAvailableWidth, widthRange } from "./available-width.ts";
import { installChapters } from "./chapters.ts";
import { write, type Experiment, type Page } from "./experiment.ts";

const get = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const comparison = get("comparison");
const comparisonView = get<HTMLSelectElement>("comparison-view");
comparisonView.addEventListener("change", () => render());

// ---- What the browser reports ---------------------------------------------

// Switchers and the collapsible group share the coordinator. The separate
// captions' observer is made last, below,
// and then reads what CSS did with those decisions. The boxes it watches
// inside a live row sit deeper than that row's slot and starting row, so the
// browser reports them again in the same frame when a decision changes them.
// Captions describe a result. They never size anything.
const coordinator = switcherCoordinator(document);

/** Inline sizes in px of the zero-height boxes the captions describe. */
const widths = new Map<Element, number>();
const unit = get("unit");
const watched: Element[] = [unit];
const page: Page = {
  watch(target) {
    watched.push(target);
    return () => {
      const pixels = widths.get(target);
      return pixels ? page.ch(pixels) : undefined;
    };
  },
  ch(pixels) {
    const character = (widths.get(unit) ?? 0) / 1000;
    return character ? Math.round((pixels / character) * 10) / 10 : 0;
  },
  changed: () => describe(),
  reworded: () => render(),
};

// ---- The experiments ---------------------------------------------------------

const experiments: readonly Experiment[] = [
  installChapters(coordinator, page),
  installActions(page),
];
let experiment = experiments[0]!;
/** The space each experiment's rows were last asked for, in ch. */
const requested = new Map(experiments.map((each) => [each, each.startsAt]));

const available = page.watch(get("available"));
const limit = page.watch(get("limit"));
const captions = new ResizeObserver((entries) => {
  for (const entry of entries)
    widths.set(entry.target, entry.contentBoxSize[0]!.inlineSize);
  describe();
});
for (const target of watched) captions.observe(target);

const chooser = get("experiments");
experiments.forEach((each, index) => {
  const label = chooser.appendChild(document.createElement("label"));
  const radio = label.appendChild(document.createElement("input"));
  radio.type = "radio";
  radio.name = "experiment";
  radio.checked = each === experiment;
  radio.addEventListener("change", () => {
    experiment = each;
    render();
  });
  label.append(` ${index + 1} · ${each.label}`);
});

const width = bindAvailableWidth(
  get<HTMLInputElement>("width"),
  get<HTMLInputElement>("edge"),
  get("limit-note"),
  (next) => {
    requested.set(experiment, next);
    render();
  },
);

/** Shows the current experiment and offers its rows their space. */
function render(): void {
  comparison.dataset.view =
    experiment.id === "chapters" ? comparisonView.value : "stacked";
  write(get("experiment-title"), experiment.title);
  write(get("experiment-frame"), experiment.frame);
  write(get("experiment-try"), experiment.tryIt);
  write(get("experiment-standing"), experiment.standing);
  for (const part of document.querySelectorAll<HTMLElement>(
    "[data-experiment]",
  ))
    part.hidden = part.dataset.experiment !== experiment.id;
  comparison.style.setProperty(
    "--available",
    `${requested.get(experiment)!}ch`,
  );
  describe();
}

/** Writes the captions from the reported sizes. Nothing here sets a size. */
function describe(): void {
  const character = (widths.get(unit) ?? 0) / 1000;
  if (!character) return;
  const has = available();
  const most = limit();
  width.show({
    requested: requested.get(experiment)!,
    actual: has,
    // Whole half-characters, as the edge moves.
    limit:
      most === undefined
        ? undefined
        : Math.max(widthRange.min, Math.floor(most * 2) / 2),
    unit: character,
  });
  if (has === undefined) return;
  const notice = experiment.describe(has);
  if (notice !== undefined) write(get("notice"), notice);
}

render();
