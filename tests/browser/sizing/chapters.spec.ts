import { ch, expect, test } from "./study.ts";

// The page opens with the titles "Publish your docs" and "Give each kind of
// reader their own journey →". Under its title contract a title contributes
// at most 24ch to its card, and a card adds 4ch of padding, so the two cards
// start at 21ch and 28ch. Cards are 2ch apart.

test("matching widths changes what a row needs", async ({ study }) => {
  await study.compare("Matching widths");

  // Own widths need both starts. Matched widths need the larger start twice.
  await study.offer(50.5);
  await study.expectRow("own", {
    arrangement: "column",
    needs: ch(51),
    cards: [ch(50.5), ch(50.5)],
  });
  await study.expectRow("equal", { arrangement: "column", needs: ch(58) });

  // A row that exactly fits is a row.
  await study.offer(51);
  await study.expectRow("own", { arrangement: "row", cards: [ch(21), ch(28)] });
  await study.expectRow("equal", { arrangement: "column" });
  await study.offer(57.5);
  await study.expectRow("equal", { arrangement: "column" });
  await study.offer(58);
  await study.expectRow("equal", {
    arrangement: "row",
    cards: [ch(28), ch(28)],
  });

  // Both rows use all they are offered. Only one keeps its cards equal.
  await study.offer(100);
  await study.expectRow("own", { cards: [ch(45.5), ch(52.5)] });
  await study.expectRow("equal", { cards: [ch(49), ch(49)] });
});

test("a one-line stop limits growth in a row and leaves the fit alone", async ({
  study,
}) => {
  await study.compare("Limiting growth");

  // Both rows need 51ch, so they become rows together. The stop belongs to
  // a row: in a column every card fills the width.
  await study.offer(50.5);
  for (const row of ["own", "oneLine"] as const)
    await study.expectRow(row, {
      arrangement: "column",
      needs: ch(51),
      cards: [ch(50.5), ch(50.5)],
    });
  await study.offer(51);
  for (const row of ["own", "oneLine"] as const)
    await study.expectRow(row, {
      arrangement: "row",
      cards: [ch(21), ch(28)],
    });

  // Previous starts at its one-line size, so the other card takes the extra.
  await study.offer(60);
  await study.expectRow("own", { cards: [ch(25.5), ch(32.5)] });
  await study.expectRow("oneLine", { cards: [ch(21), ch(37)] });

  // Past both stops, each card holds its one-line size: the wider of its
  // label and its unwrapped title, plus padding. The row keeps the rest.
  const stopped = async () => {
    const { cards, labels, texts } = await study.layout("oneLine");
    expect(cards).toEqual([
      ch(Math.max(labels[0], texts[0]) + 4),
      ch(Math.max(labels[1], texts[1]) + 4),
    ]);
    return cards;
  };
  await study.offer(80);
  await expect(stopped).toPass();
  const [previous, next] = await stopped();
  expect(previous).toEqual(ch(21));
  expect(next).toBeGreaterThan(40);
  await study.offer(100);
  await study.expectRow("oneLine", { cards: [ch(previous), ch(next)] });
  await study.expectRow("own", { cards: [ch(45.5), ch(52.5)] });

  // A longer Previous title has room to grow. It reaches its stop, and the
  // remaining width goes to the card that is still growing.
  await study.retitle("Previous", "Make a guide for every reader");
  await study.offer(80);
  await study.expectRow("oneLine", { needs: ch(58), cards: [ch(33), ch(45)] });
  await study.expectRow("own", { needs: ch(58), cards: [ch(39), ch(39)] });
});

test("a bound on the title box leaves the cards' widths and fit unchanged", async ({
  study,
}) => {
  await study.compare("Cards and text");
  const filling = { start: ch(2), end: ch(2) };

  // The 30ch bound is above what the title boxes receive here.
  await study.offer(60);
  for (const row of ["equal", "bounded"] as const)
    await study.expectRow(row, {
      arrangement: "row",
      needs: ch(58),
      cards: [ch(29), ch(29)],
      titles: [
        { width: ch(25), ...filling },
        { width: ch(25), ...filling },
      ],
    });

  // With more room the cards stay equal and only the bounded title boxes
  // stop. Each stays at its card's reading edge, inside the padding.
  await study.offer(100);
  await study.expectRow("equal", {
    cards: [ch(49), ch(49)],
    titles: [
      { width: ch(45), ...filling },
      { width: ch(45), ...filling },
    ],
  });
  await study.expectRow("bounded", {
    cards: [ch(49), ch(49)],
    titles: [
      { width: ch(30), start: ch(2) },
      { width: ch(30), end: ch(2) },
    ],
  });

  // The bound is on the text, so it also applies in a column. It plays no
  // part in whether the row fits.
  await study.offer(57.5);
  await study.expectRow("equal", {
    arrangement: "column",
    cards: [ch(57.5), ch(57.5)],
    titles: [{ width: ch(53.5) }, { width: ch(53.5) }],
  });
  await study.expectRow("bounded", {
    arrangement: "column",
    cards: [ch(57.5), ch(57.5)],
    titles: [{ width: ch(30) }, { width: ch(30) }],
  });
  await study.offer(58);
  for (const row of ["equal", "bounded"] as const)
    await study.expectRow(row, {
      arrangement: "row",
      titles: [{ width: ch(24) }, { width: ch(24) }],
    });
});

// The page's title contract: a title contributes at most 24ch, and a card
// starts at the larger of its label and that contribution, plus 4ch of
// padding. The next title ends in an arrow, which counts.
const opening = "Give each kind of reader their own journey";
const editedTitles = [
  { kind: "short", previous: "Get started", next: opening },
  { kind: "long", previous: "Make a guide for every reader", next: opening },
  { kind: "one-letter", previous: "A", next: opening },
  { kind: "empty", previous: "", next: "" },
  {
    kind: "unbroken",
    previous: "Publish your docs",
    next: "Supercalifragilisticexpialidocious-and-more",
  },
];
for (const { kind, previous, next } of editedTitles)
  test(`${kind} titles change each row's fit, and both growth recipes agree`, async ({
    study,
    page,
  }) => {
    await study.retitle("Previous", previous);
    await study.retitle("Next", next);
    await study.compare("Matching widths");
    await study.offer(100);

    const { labels } = await study.layout("own");
    const start = (label: number, title: string) =>
      Math.max(label, Math.min(title.length, 24)) + 4;
    const starts = [
      start(labels[0], previous),
      start(labels[1], next && `${next} →`),
    ] as const;
    const both = starts[0] + 2 + starts[1];
    await study.expectRow("own", { needs: ch(both), overflows: false });
    await study.expectRow("equal", {
      needs: ch(2 * Math.max(...starts) + 2),
      overflows: false,
    });

    // Limiting growth compares two card recipes. They state a card's start
    // differently and must agree on it, so the stop never changes the fit.
    await study.compare("Limiting growth");
    await study.expectRow("oneLine", { needs: ch(both), overflows: false });

    // The edited need is where both become rows. The width moves in halves,
    // and a row within a hundredth of a character of its space fits.
    const { needs } = await study.layout("oneLine");
    const fits = Math.ceil((needs - 0.01) * 2) / 2;
    await study.offer(fits);
    for (const row of ["own", "oneLine"] as const)
      await study.expectRow(row, { arrangement: "row", overflows: false });
    await study.offer(fits - 0.5);
    for (const row of ["own", "oneLine"] as const)
      await study.expectRow(row, { arrangement: "column", overflows: false });

    // A space narrower than a word still holds every card.
    await study.offer(20);
    for (const row of ["own", "oneLine"] as const)
      await study.expectRow(row, {
        arrangement: "column",
        cards: [ch(20), ch(20)],
        overflows: false,
      });
    expect(
      await page.evaluate(() => {
        const { scrollWidth, clientWidth } = document.documentElement;
        return scrollWidth <= clientWidth;
      }),
    ).toBe(true);
  });

test("a row decides again when space or the row itself returns", async ({
  study,
}) => {
  await study.compare("Matching widths");
  await study.offer(100);
  await study.expectRow("own", { arrangement: "row" });

  // The edge's keys reach both limits. A column does not stick once the
  // space widens again.
  await study.edge.press("Home");
  await expect(study.edge).toHaveValue("20");
  for (const row of ["own", "equal"] as const)
    await study.expectRow(row, {
      arrangement: "column",
      cards: [ch(20), ch(20)],
    });
  await study.edge.press("End");
  await expect(study.edge).toHaveValue("100");
  await study.expectRow("own", { cards: [ch(45.5), ch(52.5)] });
  await study.expectRow("equal", { cards: [ch(49), ch(49)] });

  // Cards and text sets the own-width row aside. While it is not rendered
  // the space narrows; when it returns it is a column, not the row it was.
  await study.compare("Cards and text");
  await expect(study.row("own")).toBeHidden();
  await study.offer(40);
  await study.compare("Matching widths");
  await study.expectRow("own", {
    arrangement: "column",
    cards: [ch(40), ch(40)],
  });

  // And the other way: set aside as a column, it returns as a row.
  await study.compare("Cards and text");
  await study.offer(100);
  await study.compare("Matching widths");
  await study.expectRow("own", {
    arrangement: "row",
    cards: [ch(45.5), ch(52.5)],
  });
});

test("resizing keeps the same links, focus and selection", async ({
  study,
  page,
}) => {
  await study.compare("Cards and text");
  await study.offer(100);
  const link = study.row("bounded").getByRole("link").first();
  const original = await link.elementHandle();
  await link.focus();
  await link.evaluate((card) => {
    const text = card.querySelector(".copy")!.firstChild!;
    const range = document.createRange();
    range.setStart(text, 0);
    range.setEnd(text, "Publish".length);
    getSelection()!.removeAllRanges();
    getSelection()!.addRange(range);
  });
  const kept = async () => {
    await expect(link).toBeFocused();
    expect(await link.evaluate((card, first) => card === first, original)).toBe(
      true,
    );
    expect(await page.evaluate(() => getSelection()!.toString())).toBe(
      "Publish",
    );
  };

  // Narrowing the window narrows what the page can offer, without moving
  // focus to a control. The rows become columns and then rows again.
  const wide = page.viewportSize()!;
  await page.setViewportSize({ width: 400, height: wide.height });
  await study.expectRow("bounded", { arrangement: "column" });
  await kept();
  await page.setViewportSize(wide);
  await study.expectRow("bounded", {
    arrangement: "row",
    cards: [ch(49), ch(49)],
  });
  await kept();
});

test("choosing a comparison keeps the titles, the width and the live rows", async ({
  study,
  page,
}) => {
  await study.compare("Matching widths");
  await study.retitle("Next", "Read more");
  await study.offer(45);
  const link = study.row("equal").getByRole("link").last();
  const original = await link.elementHandle();
  await expect(link).toHaveText("ContinueRead more →");

  // The equal row is in both comparisons. The own-width row comes back.
  await study.compare("Cards and text");
  await study.compare("Matching widths");
  await expect(page.getByRole("textbox", { name: "Next title" })).toHaveValue(
    "Read more",
  );
  await expect(study.widthField).toHaveValue("45");
  await expect(study.edge).toHaveValue("45");
  expect(await link.evaluate((card, first) => card === first, original)).toBe(
    true,
  );
  await expect(study.row("own").getByRole("link").last()).toHaveText(
    "ContinueRead more →",
  );
});

test("each row is one navigation of two native links", async ({
  study,
  page,
}) => {
  // The row that stops growth also carries hidden twins of its titles, and
  // every row has an inert starting copy. Neither is exposed or selectable.
  await study.compare("Limiting growth");
  for (const row of ["own", "oneLine"] as const) {
    await expect(study.row(row)).toMatchAriaSnapshot(`
      - navigation:
        - link "Previous Publish your docs"
        - link "Continue Give each kind of reader their own journey →"
    `);
    const [previous, next] = await study.row(row).getByRole("link").all();
    await expect(previous!).toHaveAttribute("rel", "prev");
    await expect(next!).toHaveAttribute("rel", "next");
    expect(
      await previous!.evaluate((card) => (card as HTMLElement).innerText),
    ).toMatch(/^Previous\s+Publish your docs$/);
  }
  await expect(page.locator("main").getByRole("link")).toHaveCount(4);
  await expect(page.locator("header").getByRole("link")).toHaveCount(1);
  // The draggable edge is a native range slider meeting WCAG 2.5.8 target size.
  const edgeMeta = await study.edge.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return {
      tag: el.tagName.toLowerCase(),
      type: (el as HTMLInputElement).type,
      width: rect.width,
      height: rect.height,
    };
  });
  expect(edgeMeta.tag).toBe("input");
  expect(edgeMeta.type).toBe("range");
  expect(edgeMeta.width).toBeGreaterThanOrEqual(24);
  expect(edgeMeta.height).toBeGreaterThanOrEqual(24);
});
