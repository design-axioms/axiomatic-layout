// The chapter cards and the four rows that hold them, described once. The
// build writes each row's markup from this description; nothing here runs in
// the browser, and nothing is rendered again on resize.
//
// A row is written twice: as the live Switcher, and as its starting row, the
// inert copy a fit is measured from. Both come from the same cards, so the
// two cannot drift apart. This works because the page owns this content. It
// is not a way to copy an application's elements.

/** One chapter link. Its title is the page's to write, at each `data-title`. */
interface Card {
  /** Which shared title this card shows. */
  place: "previous" | "next";
  rel: "prev" | "next";
  label: string;
  href: string;
}

/** The two cards every row holds: the links that end a ts-docs chapter. */
const cards: readonly Card[] = [
  {
    place: "previous",
    rel: "prev",
    label: "Previous",
    href: "#previous-chapter",
  },
  { place: "next", rel: "next", label: "Continue", href: "#next-chapter" },
];

/**
 * How a row's parent relates its cards. A stop is stated only for cards on
 * their own widths: equal widths with a stop on the same cards is undecided.
 */
type Allocation = { widths: "own"; growth?: "one-line" } | { widths: "equal" };

/** One persistent row: the same cards under one set of relationships. */
type Row = Allocation & {
  /** Matches `data-row`, and names the row's heading. */
  name: string;
  /** A note for someone reading the built page's source. */
  about: string;
  heading: string;
  /** The live navigation's accessible name. */
  navigation: string;
  /** A bound on the live title box. The starting row never carries it. */
  text?: "bounded";
  /**
   * The row's intentions, one sentence for each comparison it takes part in.
   * A row that says how its title text uses the card also reports its title
   * boxes: each live title carries an extent, and the row a caption for them.
   */
  relations: { widths: string; growth?: string; text?: string };
  /** HTML that follows the sentence under the sketch. */
  sketchNote?: string;
  /** Where the row stands until the page's script chooses a comparison. */
  initially: "first" | "second" | "set aside";
};

const rows: readonly Row[] = [
  {
    name: "own",
    about: "Own-width reference for Matching widths and Limiting growth.",
    heading: "Each card’s own width",
    navigation: "Chapter navigation, each card’s own width",
    widths: "own",
    relations: {
      widths: "Widths: each card uses its own start.",
      growth: "Growth: keep growing in equal increments.",
    },
    initially: "first",
  },
  {
    name: "equal",
    about: "Chapter cards: the same row with one change, equal widths.",
    heading: "Equal widths",
    navigation: "Chapter navigation, equal widths",
    widths: "equal",
    relations: {
      widths: "Widths: match, using the larger start.",
      growth: "Growth: keep growing in equal increments.",
      text: "Title text: use all the card’s interior width.",
    },
    initially: "second",
  },
  {
    name: "bounded",
    about: "Chapter cards: equal cards with a bound on the title box only.",
    heading: "Equal cards · bounded text",
    navigation: "Chapter navigation, equal cards with bounded title text",
    widths: "equal",
    text: "bounded",
    relations: {
      widths: "Widths: match, using the larger start.",
      text: "Title text: use the interior width up to the 30ch experiment limit.",
    },
    initially: "second",
  },
  {
    name: "one-line",
    about:
      "Chapter cards: the same row with one change, growth that stops at one line.",
    heading: "Stop at one-line content size",
    navigation: "Chapter navigation, each card’s own width up to one line",
    widths: "own",
    growth: "one-line",
    relations: {
      widths: "Widths: each card uses its own start.",
      growth:
        "Growth: stop at one-line content size; share extra space among cards still growing.",
    },
    sketchNote:
      "Writing <code>Stack(Label, Title)</code> does not ask for a stopping point.",
    initially: "set aside",
  },
];

/** The hierarchy every row shares, as its authoring sketch. */
const sketch = `Switcher(\n${cards.map(() => "  Stack(Label, Title)").join(",\n")})`;

/** Where a row's cards stop growing, if its parent states a stop. */
const stop = (row: Row): "one-line" | undefined =>
  row.widths === "own" ? row.growth : undefined;

/**
 * One card, as a live link or as its inert starting copy. The two differ in
 * what the outer element and label are, and in which extents a caption
 * reads. The starting row is hidden and inert as a whole, so only the live
 * card's helper boxes say so themselves. No whitespace is written inside a
 * card: every text node there would be content.
 *
 * A card whose growth stops states its start through a hidden twin of its
 * title, in both representations; `chapters.css` explains why. Other cards
 * carry none.
 */
function chapter(card: Card, row: Row, as: "live" | "start"): string {
  const live = as === "live";
  const twin = stop(row)
    ? `<span class="floor"${live ? ' aria-hidden="true" inert' : ""}><span class="twin" data-title="${card.place}"></span></span>`
    : "";
  // The live title box itself, where the row reports its title boxes. It
  // sits inside the title, deeper than the row's slot, so the browser
  // reports it again in the frame where a decision changes it.
  const titleExtent =
    live && row.relations.text !== undefined
      ? '<span class="extent" data-extent="text" aria-hidden="true"></span>'
      : "";
  // Titles are written to `.copy` alone, so the boxes beside it survive.
  const title = `<span class="chapter-title"><span class="copy" data-title="${card.place}"></span>${twin}${titleExtent}</span>`;
  return live
    ? `<a class="chapter" rel="${card.rel}" href="${card.href}"><small class="chapter-label">${card.label}</small>${title}<span class="extent" data-extent="card" aria-hidden="true"></span></a>`
    : `<span class="chapter" data-rel="${card.rel}"><span class="chapter-label">${card.label}</span>${title}<span class="extent" data-extent="start"></span></span>`;
}

/**
 * The attributes that carry a row's allocation to `chapters.css`. A stop
 * selects its card recipe in the starting row as well as the live one.
 */
const allocation = (row: Row): string =>
  `data-widths="${row.widths}"` +
  (stop(row) ? ` data-growth="${stop(row)}"` : "");

function section(row: Row): string {
  const { relations } = row;
  const note = (relation: keyof Row["relations"]): string => {
    const sentence = relations[relation];
    if (sentence === undefined) return "";
    // The title-text sentences appear only in the comparison about text.
    const shown = relation === "text" ? " data-text-comparison hidden" : "";
    return `
            <span data-relation="${relation}"${shown}>${sentence}</span>`;
  };
  return `
      <!-- ${row.about} -->
      <section
        class="variant ${row.initially === "first" ? "first" : "second"}"
        data-experiment="chapters"
        data-row="${row.name}"${row.initially === "set aside" ? " data-set-aside" : ""}
        aria-labelledby="${row.name}-name"
      >
        <div class="authoring">
          <h3 class="name" id="${row.name}-name">${row.heading}</h3>
          <p class="note">${note("widths")}${note("growth")}${note("text")}
          </p>
          <pre class="sketch"><code>${sketch}</code></pre>
          <p class="illustrative">
            Same hierarchy. The intentions above have no API syntax yet.${row.sketchNote ? ` ${row.sketchNote}` : ""}
          </p>
          <p class="resolved" data-bind="resolved"></p>
        </div>
        <div class="result">
          <p class="status" data-bind="status">Measuring…</p>
          <div class="start" aria-hidden="true" inert>
            <div class="chapters-start" ${allocation(row)}>
              ${cards.map((each) => chapter(each, row, "start")).join("")}
            </div>
          </div>
          <p class="caption">
            <span class="key" aria-hidden="true"></span
            ><span data-bind="starts"></span>
          </p>
          <div class="slot-box">
            <nav
              class="chapters"
              ${allocation(row)}${row.text ? ` data-text="${row.text}"` : ""}
              aria-label="${row.navigation}"
            >
              ${cards.map((each) => chapter(each, row, "live")).join("")}<span class="slot" aria-hidden="true"></span>
            </nav>
          </div>
          <p class="caption" data-bind="received"></p>${
            relations.text === undefined
              ? ""
              : `
          <p class="caption" data-bind="text" data-text-comparison hidden></p>`
          }
        </div>
      </section>
`;
}

/** The markup of the four chapter rows, for `<!-- chapter-rows -->`. */
export const chapterRows = (): string => rows.map(section).join("").trim();
