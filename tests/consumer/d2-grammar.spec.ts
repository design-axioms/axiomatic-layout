import {
  arrangement,
  expect,
  offer,
  painted,
  rowWidth,
  test,
} from "./consumer.ts";

test("data-axm-attachment overrides data-axm-level and never leaks into child groups", async ({
  page,
}) => {
  await page.goto("/qualification/d2-grammar.html");
  await painted(page.locator("#d2-attachment-card"));

  const metrics = await page.evaluate(() => {
    const read = (selector: string) => {
      const el = document.querySelector(selector)!;
      const s = getComputedStyle(el);
      return {
        level: el.getAttribute("data-axm-level"),
        rowGap: s.rowGap,
        columnGap: s.columnGap,
      };
    };
    return {
      tight: read("#d2-tight-stack"),
      levelChild: read("#d2-level-child"),
      distinct: read("#d2-distinct-island"),
      related: read("#d2-related-group"),
      section: read("#d2-section-group"),
    };
  });

  // `tight` inside a level-3 card overrides level 1 (8px) to 0.5x (4px).
  expect(metrics.tight).toEqual({
    level: "1",
    rowGap: "4px",
    columnGap: "4px",
  });
  // Sibling child without data-axm-attachment inherits no parent attachment gap and uses level 2 (16px).
  expect(metrics.levelChild.level).toBe("2");
  expect(metrics.levelChild.rowGap).toBe("16px");
  // `distinct` on a 1-level island overrides level 1 (8px) to 2x block (16px) and max(1.5em, 16px) = 24px inline.
  expect(metrics.distinct).toEqual({
    level: "1",
    rowGap: "16px",
    columnGap: "24px",
  });
  expect(metrics.related).toEqual({
    level: "1",
    rowGap: "8px",
    columnGap: "16px",
  });
  expect(metrics.section).toEqual({
    level: "1",
    rowGap: "32px",
    columnGap: "32px",
  });
});

test("data-axm-divider='row-only' centers -gap/2 across three nested differently sized Switchers and passes 1px zero-flap sweep", async ({
  page,
}) => {
  await page.goto("/qualification/d2-grammar.html");
  const host = page.locator("#d2-divider-host");
  const heading = page.locator("#d2-heading");
  const deep = page.locator("#d2-deep");
  await painted(heading);

  expect(await arrangement(heading)).toBe("row");
  expect(await arrangement(page.locator("#d2-actions"))).toBe("row");
  expect(await arrangement(deep)).toBe("row");
  const rowNeed = await rowWidth(heading);

  const rowDivider = await page.evaluate(() => {
    const headingEl = document.querySelector("#d2-heading")!;
    const actionsEl = document.querySelector("#d2-actions")!;
    const deepEl = document.querySelector("#d2-deep")!;
    const deepSpecEl = document.querySelector("#d2-deep-spec")!;
    const mech = [...headingEl.children].filter((c) =>
      c.hasAttribute("data-axm-mechanical"),
    );
    const beforeActions = getComputedStyle(actionsEl, "::before");
    const beforeDeep = getComputedStyle(deepEl, "::before");
    const beforeDeepSpec = getComputedStyle(deepSpecEl, "::before");
    return {
      headingGap: getComputedStyle(headingEl).columnGap,
      actionsGap: getComputedStyle(actionsEl).columnGap,
      deepGap: getComputedStyle(deepEl).columnGap,
      beforeContent: beforeActions.content,
      beforeInset: beforeActions.insetInlineStart,
      beforeWidth: beforeActions.width,
      nestedBeforeContent: beforeDeep.content,
      nestedBeforeInset: beforeDeep.insetInlineStart,
      deepestBeforeContent: beforeDeepSpec.content,
      deepestBeforeInset: beforeDeepSpec.insetInlineStart,
      mechanicalHaveBefore: mech.some(
        (m) => getComputedStyle(m, "::before").content !== "none",
      ),
    };
  });
  expect(rowDivider.headingGap).toBe("36px");
  expect(rowDivider.actionsGap).toBe("27px");
  expect(rowDivider.deepGap).toBe("45px");
  expect(rowDivider.beforeContent).not.toBe("none");
  expect(rowDivider.beforeInset).toBe("-18px");
  expect(rowDivider.beforeWidth).toBe("1px");
  expect(rowDivider.nestedBeforeContent).not.toBe("none");
  expect(rowDivider.nestedBeforeInset).toBe("-13.5px");
  expect(rowDivider.deepestBeforeContent).not.toBe("none");
  expect(rowDivider.deepestBeforeInset).toBe("-22.5px");
  expect(rowDivider.mechanicalHaveBefore).toBe(false);

  // Hiding the first member removes any leading divider before the first visible member.
  await page.evaluate(() => {
    document.querySelector<HTMLElement>("#d2-crumb")!.hidden = true;
  });
  await painted(heading);
  expect(
    await page.evaluate(
      () =>
        getComputedStyle(document.querySelector("#d2-actions")!, "::before")
          .content,
    ),
  ).toBe("none");

  // Restoring the first member and inserting a hidden middle member keeps the divider before the last visible member.
  await page.evaluate(() => {
    const headingEl = document.querySelector("#d2-heading")!;
    const crumb = document.querySelector<HTMLElement>("#d2-crumb")!;
    const actionsEl = document.querySelector<HTMLElement>("#d2-actions")!;
    crumb.hidden = false;
    const middle = document.createElement("span");
    middle.id = "d2-hidden-middle";
    middle.setAttribute("data-axm-atom", "");
    middle.textContent = "Middle";
    middle.hidden = true;
    headingEl.insertBefore(middle, actionsEl);
    const boundary = document.querySelector(
      "#d2-divider-boundary",
    ) as HTMLElement & {
      refresh(): void;
    };
    boundary.refresh();
  });
  await painted(heading);
  const middleHiddenDivider = await page.evaluate(() => ({
    crumbBefore: getComputedStyle(
      document.querySelector("#d2-crumb")!,
      "::before",
    ).content,
    actionsBefore: getComputedStyle(
      document.querySelector("#d2-actions")!,
      "::before",
    ).content,
  }));
  expect(middleHiddenDivider.crumbBefore).toBe("none");
  expect(middleHiddenDivider.actionsBefore).not.toBe("none");
  await page.evaluate(() => {
    document.querySelector("#d2-hidden-middle")?.remove();
    const boundary = document.querySelector(
      "#d2-divider-boundary",
    ) as HTMLElement & {
      refresh(): void;
    };
    boundary.refresh();
  });
  await painted(heading);

  // Narrow below threshold: divider disappears cleanly in column mode.
  await offer(host, heading, Math.floor(rowNeed) - 24);
  expect(await arrangement(heading)).toBe("column");
  expect(
    await page.evaluate(
      () =>
        getComputedStyle(document.querySelector("#d2-actions")!, "::before")
          .content,
    ),
  ).toBe("none");

  // 1px sweep across 45 pixels around threshold ([floor - 22, ceil + 22]) with zero oscillation.
  const start = Math.max(120, Math.floor(rowNeed) - 22);
  const end = Math.ceil(rowNeed) + 22;
  const sequence: string[] = [];
  for (let w = start; w <= end; w++) {
    await offer(host, heading, w);
    const mode = await heading.getAttribute("data-axm-arrangement");
    expect(mode === "row" || mode === "column").toBe(true);
    sequence.push(mode!);
  }
  const firstRow = sequence.indexOf("row");
  expect(firstRow).toBeGreaterThan(0);
  expect(sequence.slice(0, firstRow).every((m) => m === "column")).toBe(true);
  expect(sequence.slice(firstRow).every((m) => m === "row")).toBe(true);

  // Hold at the exact threshold width across 15 animation frames: 0 flaps.
  const thresholdWidth = start + firstRow - 1;
  for (const w of [thresholdWidth, thresholdWidth + 1]) {
    await offer(host, heading, w);
    const transitions = await heading.evaluate(
      (el) =>
        new Promise<number>((resolve) => {
          let last = el.getAttribute("data-axm-arrangement");
          let changes = 0;
          let remaining = 15;
          const tick = () => {
            const cur = el.getAttribute("data-axm-arrangement");
            if (cur !== last) {
              changes++;
              last = cur;
            }
            if (--remaining <= 0) resolve(changes);
            else requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }),
    );
    expect(transitions).toBe(0);
  }
});

test("data-axm-enclosure='card' and --axm-readable-measure preserve outer equal fit invariance", async ({
  page,
}) => {
  await page.goto("/qualification/d2-grammar.html");
  const host = page.locator("#d2-chapters-host");
  const chapters = page.locator("#d2-chapters");
  const prev = page.locator("#d2-card-prev");
  const next = page.locator("#d2-card-next");
  const boxPrev = page.locator("#d2-box-prev");
  await painted(chapters);

  // Verify coordinated enclosure styling and tight inner attachment.
  const enclosureStyle = await prev.evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      paddingTop: s.paddingTop,
      paddingLeft: s.paddingLeft,
      borderLeftWidth: s.borderLeftWidth,
      borderRadius: s.borderRadius,
      rowGap: s.rowGap,
    };
  });
  expect(enclosureStyle).toEqual({
    paddingTop: "12px",
    paddingLeft: "16px",
    borderLeftWidth: "1px",
    borderRadius: "8px",
    rowGap: "4px",
  });

  // Equal row fit includes enclosure (padding + border = 34px per card), switching 1px below exact fit.
  expect(await arrangement(chapters)).toBe("row");
  const exactNeed = await chapters.evaluate((el) => {
    const style = getComputedStyle(el);
    const gapPx = parseFloat(style.columnGap);
    const card = el.querySelector<HTMLElement>("[data-axm-enclosure='card']")!;
    const cardStyle = getComputedStyle(card);
    const startPx = parseFloat(
      cardStyle.getPropertyValue("--axm-start-measure-resolved"),
    );
    const enclosurePx =
      parseFloat(cardStyle.paddingLeft) +
      parseFloat(cardStyle.paddingRight) +
      parseFloat(cardStyle.borderLeftWidth) +
      parseFloat(cardStyle.borderRightWidth);
    return 2 * (startPx + enclosurePx) + gapPx;
  });
  expect(Number.isFinite(exactNeed)).toBe(true);
  await offer(host, chapters, Math.ceil(exactNeed) + 1);
  expect(await arrangement(chapters)).toBe("row");
  await offer(host, chapters, Math.floor(exactNeed) - 1);
  expect(await arrangement(chapters)).toBe("column");
  await offer(host, chapters, 720);
  expect(await arrangement(chapters)).toBe("row");

  // Changing --axm-readable-measure alters inner [data-axm-readable-box] width without changing outer equal cards.
  const measureAt = async (readable: string) => {
    await chapters.evaluate((el, value) => {
      (el as HTMLElement).style.setProperty("--axm-readable-measure", value);
    }, readable);
    await painted(chapters);
    return {
      prevWidth: (await prev.boundingBox())!.width,
      nextWidth: (await next.boundingBox())!.width,
      boxWidth: (await boxPrev.boundingBox())!.width,
    };
  };
  const wide = await measureAt("65ch");
  const narrow = await measureAt("16ch");
  expect(Math.abs(wide.prevWidth - wide.nextWidth)).toBeLessThan(1);
  expect(Math.abs(wide.prevWidth - narrow.prevWidth)).toBeLessThan(1);
  expect(Math.abs(wide.nextWidth - narrow.nextWidth)).toBeLessThan(1);
  expect(narrow.boxWidth).toBeLessThan(wide.boxWidth - 30);

  // Setting `hidden` on [data-axm-readable-box] hides it cleanly.
  await boxPrev.evaluate((el: HTMLElement) => {
    el.hidden = true;
  });
  expect(await boxPrev.evaluate((el) => getComputedStyle(el).display)).toBe(
    "none",
  );
  await boxPrev.evaluate((el: HTMLElement) => {
    el.hidden = false;
  });
  expect(await boxPrev.evaluate((el) => getComputedStyle(el).display)).toBe(
    "block",
  );
});
