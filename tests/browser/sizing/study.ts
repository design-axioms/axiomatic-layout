import {
  expect,
  test as base,
  type Locator,
  type Page,
} from "@playwright/test";
import { studyAddress } from "./build-study.ts";

/** The four persistent chapter rows, by their live navigation's name. */
const navigations = {
  own: "Chapter navigation, each card’s own width",
  equal: "Chapter navigation, equal widths",
  bounded: "Chapter navigation, equal cards with bounded title text",
  oneLine: "Chapter navigation, each card’s own width up to one line",
} as const;
type RowName = keyof typeof navigations;

/** One title box, with its distance from each inline edge of its card. */
interface TitleBox {
  width: number;
  start: number;
  end: number;
}

/** What the browser laid out for one chapter row. Lengths are in ch. */
interface RowLayout {
  /** Read from where the cards are, not from an attribute. */
  arrangement: "row" | "column";
  /** The width of the row's starting row: what it needs to be one row. */
  needs: number;
  cards: [number, number];
  titles: [TitleBox, TitleBox];
  /** Each card's label and title text as rendered, at its widest line. */
  labels: [number, number];
  texts: [number, number];
  /** Whether a card's content extends past its box. */
  overflows: boolean;
}

/** The parts of a row a test describes. Each may be a value or a matcher. */
type ExpectedRow = { readonly [Part in keyof RowLayout]?: unknown };

/**
 * A length in ch, within a twentieth of a character. Engines lay out in
 * fractions of a pixel, so an allocation such as 45.5ch is not exact.
 */
export const ch = (length: number) => expect.closeTo(length, 1);

/** The study page, driven through the controls a reader uses. */
export class Study {
  readonly #page: Page;
  constructor(page: Page) {
    this.#page = page;
  }

  /** The control whose value is the width both rows are actually offered. */
  get edge(): Locator {
    return this.#page.getByRole("slider", {
      name: "Available width of both rows",
    });
  }

  get widthField(): Locator {
    return this.#page.getByRole("spinbutton", { name: /Width of each option/ });
  }

  /** Shows one of the chapter cards' three comparisons. */
  async compare(
    choice: "Matching widths" | "Limiting growth" | "Cards and text",
  ): Promise<void> {
    await this.#page.getByRole("radio", { name: choice, exact: true }).check();
  }

  /**
   * Types a width for both rows, and waits until the page reports offering
   * it. A window too narrow to offer that much fails here.
   */
  async offer(width: number): Promise<void> {
    await this.widthField.fill(String(width));
    await this.widthField.press("Enter");
    await expect(this.edge).toHaveAttribute("aria-valuenow", String(width));
  }

  async retitle(card: "Previous" | "Next", title: string): Promise<void> {
    await this.#page
      .getByRole("textbox", { name: `${card} title` })
      .fill(title);
  }

  /** A chapter row's live Switcher. */
  row(name: RowName): Locator {
    return this.#page.getByRole("navigation", {
      name: navigations[name],
      exact: true,
    });
  }

  layout(name: RowName): Promise<RowLayout> {
    return this.row(name).evaluate((live): RowLayout => {
      // The page's ruler: one thousand characters of the rows' font.
      const character =
        document.querySelector("#unit")!.getBoundingClientRect().width / 1000;
      const inCh = (pixels: number) =>
        Math.round((pixels / character) * 100) / 100;
      const pair = <T>(values: T[]) => values as [T, T];
      const rendered = (element: Element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return inCh(range.getBoundingClientRect().width);
      };
      const cards = [...live.querySelectorAll(":scope > a")];
      const boxes = cards.map((card) => card.getBoundingClientRect());
      const startRow = live
        .closest("section")!
        .querySelector(".chapters-start")!;
      return {
        arrangement: boxes[1]!.top < boxes[0]!.bottom - 1 ? "row" : "column",
        needs: inCh(startRow.getBoundingClientRect().width),
        cards: pair(boxes.map((box) => inCh(box.width))),
        titles: pair(
          cards.map((card, index) => {
            const title = card
              .querySelector(".chapter-title")!
              .getBoundingClientRect();
            return {
              width: inCh(title.width),
              start: inCh(title.left - boxes[index]!.left),
              end: inCh(boxes[index]!.right - title.right),
            };
          }),
        ),
        labels: pair(
          cards.map((card) => rendered(card.querySelector(".chapter-label")!)),
        ),
        texts: pair(
          cards.map((card) => rendered(card.querySelector(".copy")!)),
        ),
        overflows: cards.some(
          (card) => card.scrollWidth > card.clientWidth + 1,
        ),
      };
    });
  }

  /** Waits for a row to be laid out as described. Unnamed parts are free. */
  async expectRow(name: RowName, expected: ExpectedRow): Promise<void> {
    await expect(async () => {
      expect(await this.layout(name)).toMatchObject(expected);
    }).toPass();
  }
}

/** Opens the study for each test, and fails a test whose page reported an error. */
export const test = base.extend<{ study: Study }>({
  study: async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.goto(studyAddress);
    // Side by side, each row has half the window. Stacked, either can be
    // offered the full 100ch.
    await page
      .getByRole("combobox", { name: /Compare/ })
      .selectOption("Stacked");
    await use(new Study(page));
    expect(errors).toEqual([]);
  },
});
export { expect };
