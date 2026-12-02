import type { SwitcherCoordinator } from "../../documentation/components/source/switcher-coordinator.ts";
import {
  bound,
  shown,
  write,
  type Experiment,
  type Page,
} from "./experiment.ts";
import { installSwitcherRow } from "./switcher-row.ts";

/** Real ts-docs guide titles, one short and one long. Both can be edited. */
const titles = {
  previous: "Publish your docs",
  next: "Give each kind of reader their own journey",
};
type Place = keyof typeof titles;

/** The one choice a comparison changes. */
type Relationship = "widths" | "growth" | "text";

/** What one row measures, in ch. Growth and spare width describe a row. */
interface Measured {
  /** The width its starting row needs. */
  needs: number;
  gap: number;
  starts: readonly [number, number];
  cards: readonly [number, number];
  /** Actual title boxes, where this comparison inspects them. */
  texts: readonly [number, number] | undefined;
  /** How far each card is past its start. */
  grew: readonly [number, number];
  /** The offered width that no card took. */
  spare: number;
  isRow: boolean;
}

const tenth = (ch: number): number => Math.round(ch * 10) / 10;

/** Two lengths for a sentence: `49ch each`, or `21ch and 48ch`. */
const pair = ([first, second]: readonly [number, number]): string =>
  first === second
    ? `${shown(first)} each`
    : `${shown(first)} and ${shown(second)}`;

/**
 * Each fixed row holds the same two cards. A comparison chooses a reference
 * and one variation: matching the card widths, limiting the cards' growth,
 * or bounding the text inside equal cards. Membership stays the same.
 */
export function installChapters(
  coordinator: SwitcherCoordinator,
  page: Page,
): Experiment {
  const installRow = (name: string) => {
    const section = document.querySelector<HTMLElement>(
      `.variant[data-experiment="chapters"][data-row="${name}"]`,
    )!;
    const live = section.querySelector<HTMLElement>(".chapters")!;
    // Caption-only instrumentation, installed once. Observe zero-height
    // extents so wrapping height never becomes an input to these captions.
    // The build writes every extent; a row has only the kinds it reports.
    const extents = (kind: string) =>
      [...section.querySelectorAll(`[data-extent="${kind}"]`)].map(page.watch);
    return {
      section,
      /** Whether the cards match widths, as the row's own CSS reads it. */
      matched: live.dataset.widths === "equal",
      switcher: installSwitcherRow(
        live,
        section.querySelector(".chapters-start")!,
        coordinator,
        page.changed,
      ),
      starts: extents("start"),
      cards: extents("card"),
      /** The live title boxes, in the rows that report them. */
      texts: extents("text"),
    };
  };
  type Row = ReturnType<typeof installRow>;

  /** References reused across comparisons without replacing their nodes. */
  const own = installRow("own");
  const equal = installRow("equal");
  const oneLine = installRow("one-line");
  const bounded = installRow("bounded");
  const rows = [own, equal, oneLine, bounded];

  // The page owns the titles. Each is written to every copy at once: the
  // live cards, the starting rows, and the hidden twins that carry a card's
  // starting size where its growth stops. Only the copy's own text is
  // replaced, so the extents beside it stay. The next card ends in an arrow,
  // as the reader's does.
  function writeTitle(place: Place, title: string): void {
    const text = place === "next" && title ? `${title} →` : title;
    for (const copy of document.querySelectorAll(`[data-title="${place}"]`))
      write(copy, text);
  }
  for (const place of ["previous", "next"] as const) {
    const field = document.querySelector<HTMLInputElement>(`#${place}-title`)!;
    field.value = titles[place];
    field.addEventListener("input", () => writeTitle(place, field.value));
    writeTitle(place, titles[place]);
  }

  /** What `row` measures at `has`, once everything has been reported. */
  function measure(row: Row, has: number): Measured | undefined {
    const needs = row.switcher.requirement;
    const [firstStart, secondStart] = row.starts.map((read) => read());
    const [first, second] = row.cards.map((read) => read());
    const [firstText, secondText] = row.texts.map((read) => read());
    if (
      needs === undefined ||
      firstStart === undefined ||
      secondStart === undefined ||
      first === undefined ||
      second === undefined
    )
      return undefined;
    const gap = tenth(page.ch(needs) - firstStart - secondStart);
    return {
      needs: page.ch(needs),
      gap,
      starts: [firstStart, secondStart],
      cards: [first, second],
      texts:
        firstText === undefined || secondText === undefined
          ? undefined
          : [firstText, secondText],
      grew: [tenth(first - firstStart), tenth(second - secondStart)],
      spare: tenth(has - first - gap - second),
      isRow: row.switcher.row,
    };
  }

  /** Writes one row's captions. Each is read from the row, not configured. */
  function caption(
    { section, matched }: Row,
    measured: Measured,
    has: number,
  ): void {
    const [firstStart, secondStart] = measured.starts;
    const gap = shown(measured.gap);
    write(
      bound(section, "resolved"),
      matched
        ? `A row needs the larger start twice: 2 × ${shown(firstStart)} + ${gap} = ${shown(measured.needs)}.`
        : `A row needs both starts: ${shown(firstStart)} + ${gap} + ${shown(secondStart)} = ${shown(measured.needs)}.`,
    );
    write(
      bound(section, "status"),
      measured.isRow
        ? `One row: ${shown(measured.needs)} fits in ${shown(has)}`
        : `One column: a row needs ${shown(measured.needs)}, more than ${shown(has)}`,
    );
    write(
      bound(section, "starts"),
      `Cards start ${matched ? "matched " : ""}at ${shown(firstStart)} + gap ${gap} + ${shown(secondStart)}`,
    );
    const [first, second] = measured.grew;
    const grew =
      first === second
        ? `each grew ${shown(first)}`
        : `grew ${shown(first)} and ${shown(second)}`;
    write(
      bound(section, "received"),
      measured.isRow
        ? `Cards ${pair(measured.cards)} · ${grew}${measured.spare > 0 ? ` · ${shown(measured.spare)} spare` : ""}`
        : `Each card takes the full ${shown(has)}`,
    );
    if (measured.texts)
      write(bound(section, "text"), `Title boxes ${pair(measured.texts)}`);
  }

  /**
   * One comparison: a reference row beside a row that differs from it in one
   * relationship. The words are provisional descriptions of what an author
   * means, not option names.
   */
  interface Comparison {
    reference: Row;
    /** The row that differs from this comparison's reference. */
    changed: Row;
    title: string;
    frame: string;
    tryIt: string;
    standing: string;
    /** One sentence about the two rows together. */
    together(reference: Measured, changed: Measured, has: number): string;
  }
  const columns = "Both are columns, and every card takes the full width.";
  const comparisons: Record<Relationship, Comparison> = {
    widths: {
      reference: own,
      changed: equal,
      title: "Should the cards match widths?",
      frame:
        "Both rows keep growing; only Equal widths matches its card widths. Each card’s own width is also the reference for Limiting growth.",
      tryIt:
        "With the opening titles, try 55ch, then widen. Both rows eventually fill their space, but only one keeps the cards equal.",
      standing:
        "These are author intentions, not API options. Membership, padding and gaps stay the same; this specimen shares extra width in equal increments.",
      together(own, equal, has) {
        if (equal.isRow && own.isRow) {
          const [first, second] = own.grew;
          const grew =
            first === second
              ? `each start plus ${shown(first)}`
              : `their starts plus ${shown(first)} and ${shown(second)}`;
          return `Both are rows, and both use all ${shown(has)}. With equal widths the cards are ${pair(equal.cards)}. On their own widths they are ${pair(own.cards)}: ${grew}.`;
        }
        if (own.isRow)
          return `Between ${shown(own.needs)} and ${shown(equal.needs)} only the cards on their own widths share a row. Equal widths need the larger start twice, so those cards are still a column.`;
        return columns;
      },
    },
    growth: {
      reference: own,
      changed: oneLine,
      title: "Where should each card stop growing?",
      frame:
        "Both rows use each card's own starting width. In Stop at one-line content size, cards stop growing at that limit. Remaining space goes to cards that can still grow.",
      tryIt:
        "With the opening titles, widen past 71ch: both limited cards stop, leaving spare room. Lengthen Previous to see it grow too.",
      standing:
        "These limits apply only in a row. In a column, every card fills the width. Limit ownership and the general sizing contract remain open.",
      together(own, stopping, has) {
        const fit = `Both rows need ${shown(own.needs)}`;
        if (own.isRow && stopping.isRow) {
          // With width to share, a card that did not grow is at its stop.
          const held = stopping.cards.filter(
            (_, card) => stopping.grew[card] === 0 && own.grew[card]! > 0,
          );
          const why =
            held.length === 2
              ? " Both cards started at their one-line limits."
              : held.length === 1
                ? ` The ${shown(held[0]!)} card started at its limit; extra space goes to the other card until it reaches its own limit.`
                : "";
          const spare =
            stopping.spare > 0
              ? `, leaving ${shown(stopping.spare)} after the cards in this specimen`
              : "";
          return `${fit}, so they became rows together. Sharing all of ${shown(has)}, the cards are ${pair(own.cards)}. Stopping at one line, they are ${pair(stopping.cards)}${spare}.${why}`;
        }
        if (!own.isRow && !stopping.isRow)
          return `${columns} ${fit}, so they become rows together.`;
        return `Only one is a row. They need ${shown(own.needs)} and ${shown(stopping.needs)}.`;
      },
    },
    text: {
      reference: equal,
      changed: bounded,
      title: "Equal cards; how much space should the text use?",
      frame:
        "Both versions give the cards equal widths. In Bounded text, the title boxes stop at the illustrative 30ch limit. The solid card edges keep growing around them.",
      tryIt:
        "Widen past 70ch to separate the dashed text edges from the solid cards. Choose Stacked for more room. At 58ch the cards share a row; just below it they fill a column, where the title limit still applies.",
      standing:
        "These landmarks use the opening titles. The text limit applies in rows and columns; it is not a limit on the card. The 30ch measure and API remain open.",
      together(reference, limited) {
        if (!reference.texts || !limited.texts)
          return "Measuring the title boxes…";
        const mode = reference.isRow ? "rows" : "columns";
        const same = reference.texts.every(
          (width, index) => width === limited.texts![index],
        );
        const why = same
          ? " The title boxes fit within the limit here, so both versions look the same. Offer more width to see them separate; choose Stacked if this view runs out of room."
          : " The card allocation is unchanged; the limit belongs to the inner text box in this experiment.";
        return `Both are ${mode}, with cards ${pair(reference.cards)}. Both row requirements stay at ${shown(reference.needs)}. Filling title boxes use ${pair(reference.texts)}; bounded title boxes use ${pair(limited.texts)}.${why}`;
      },
    },
  };

  // Show this comparison's reference and variation. Mark the sentence that
  // differs between them in each row.
  const isRelationship = (name: string): name is Relationship =>
    name in comparisons;
  let relationship: Relationship = "widths";
  function compare(next: Relationship): void {
    relationship = next;
    const { reference, changed } = comparisons[next];
    for (const row of rows) {
      row.section.toggleAttribute(
        "data-set-aside",
        row !== reference && row !== changed,
      );
      row.section.classList.toggle("first", row === reference);
      row.section.classList.toggle("second", row === changed);
    }
    document.getElementById("comparison")!.dataset.question = next;
    for (const part of document.querySelectorAll("[data-text-comparison]"))
      part.toggleAttribute("hidden", next !== "text");
    write(
      equal.section.querySelector(".name")!,
      next === "text" ? "Equal cards · filling text" : "Equal widths",
    );
    for (const sentence of document.querySelectorAll<HTMLElement>(
      '.variant[data-experiment="chapters"] [data-relation]',
    ))
      sentence.classList.toggle("choice", sentence.dataset.relation === next);
  }
  for (const choice of document.querySelectorAll<HTMLInputElement>(
    'input[name="relationship"]',
  )) {
    if (!isRelationship(choice.value)) continue;
    const { value } = choice;
    choice.addEventListener("change", () => {
      compare(value);
      page.reworded();
    });
    if (choice.checked) relationship = value;
  }
  compare(relationship);

  return {
    id: "chapters",
    label: "Chapter cards",
    get title() {
      return comparisons[relationship].title;
    },
    get frame() {
      return comparisons[relationship].frame;
    },
    get tryIt() {
      return comparisons[relationship].tryIt;
    },
    get standing() {
      return comparisons[relationship].standing;
    },
    startsAt: 60,
    describe(has) {
      const { reference, changed, together } = comparisons[relationship];
      const [shared, other] = [reference, changed].map((each) => {
        const measured = measure(each, has);
        if (measured) caption(each, measured, has);
        return measured;
      });
      return shared && other ? together(shared, other, has) : undefined;
    },
  };
}
