import {
  arrangement,
  expect,
  offer,
  painted,
  rowWidth,
  test,
} from "./consumer.ts";

test("unframed link Switcher keeps >= 1em inline clearance in row pre-JS and preserves fit-invariance on flip", async ({
  page,
}) => {
  await page.goto("/qualification/spacing-algebra.html");
  const host = page.locator("#sa-links-host");
  const links = page.locator("#sa-links");
  await painted(links);

  // Wide: links fit in one row with 1em (16px) inline clearance even under `tight`.
  expect(await arrangement(links)).toBe("row");
  const rowMetrics = await page.evaluate(() => {
    const c = document.querySelector("#sa-card")!;
    const l = document.querySelector("#sa-links")!;
    return {
      linksColumnGap: parseFloat(getComputedStyle(l).columnGap),
      linksRowGap: parseFloat(getComputedStyle(l).rowGap),
      cardPadInline: parseFloat(getComputedStyle(c).paddingInlineStart),
      hasDividerInsetOnUnmarked: [...l.children].some(
        (ch) =>
          ch instanceof HTMLElement &&
          ch.style.getPropertyValue("--axm-divider-inset") !== "",
      ),
    };
  });
  expect(rowMetrics.linksColumnGap).toBe(16);
  expect(rowMetrics.linksRowGap).toBe(4);
  // Switchers without `data-axm-divider="row-only"` do not write inline `--axm-divider-inset` styles.
  expect(rowMetrics.hasDividerInsetOnUnmarked).toBe(false);

  // Narrow below row requirement so links flips to `column`.
  const need = await rowWidth(links);
  await offer(host, links, Math.floor(need) - 20);
  expect(await arrangement(links)).toBe("column");

  const colMetrics = await page.evaluate(() => {
    const c = document.querySelector("#sa-card")!;
    const l = document.querySelector("#sa-links")!;
    return {
      linksColumnGap: parseFloat(getComputedStyle(l).columnGap),
      cardPadInline: parseFloat(getComputedStyle(c).paddingInlineStart),
    };
  });
  // Fit-invariance: inline gap and card inline padding MUST NOT change on flip.
  expect(colMetrics.linksColumnGap).toBe(16);
  expect(colMetrics.cardPadInline).toBe(rowMetrics.cardPadInline);

  // Widening back past threshold restores `row` cleanly (zero path-dependence).
  await offer(host, links, Math.ceil(need) + 20);
  expect(await arrangement(links)).toBe("row");
});

test("unframed inline progression preserves exact 1.5x ratios, 1em floor, and divider floor under compact density (D=0.75)", async ({
  page,
}) => {
  await page.goto("/qualification/spacing-algebra.html");
  await painted(page.locator("#sa-inline-host"));

  const gaps = await page.evaluate(() => {
    const col = (id: string) =>
      parseFloat(getComputedStyle(document.querySelector(id)!).columnGap);
    return {
      fused: col("#sa-unframed-fused"),
      tight: col("#sa-unframed-tight"),
      related: col("#sa-unframed-related"),
      distinct: col("#sa-unframed-distinct"),
      section: col("#sa-unframed-section"),
      sectionDivider: col("#sa-unframed-section-divider"),
      framedTight: col("#sa-framed-tight"),
    };
  });

  // Compact density D=0.75 at 16px font:
  // fused = 0.375 * 16 * 0.75 = 4.5px; tight..section = 16, 24, 36, 54px (exact 1.5x ratios!).
  expect(gaps.fused).toBeCloseTo(4.5, 2);
  expect(gaps.tight).toBeCloseTo(16, 2);
  expect(gaps.related).toBeCloseTo(24, 2);
  expect(gaps.distinct).toBeCloseTo(36, 2);
  expect(gaps.section).toBeCloseTo(54, 2);
  // Row-only divider acts as a floor (2.25em = 36px) and never shrinks `section` (54px).
  expect(gaps.sectionDivider).toBeCloseTo(54, 2);
  expect(gaps.related / gaps.tight).toBeCloseTo(1.5, 4);
  expect(gaps.distinct / gaps.related).toBeCloseTo(1.5, 4);
  expect(gaps.section / gaps.distinct).toBeCloseTo(1.5, 4);
  // Framed tight uses geometric block scale: 0.5 * 8 * 0.75 = 3px.
  expect(gaps.framedTight).toBeCloseTo(3, 2);
});

test("Settings Form card enclosure keeps logical padding-block >= internal row-gap", async ({
  page,
}) => {
  await page.goto("/qualification/spacing-algebra.html");
  await painted(page.locator("#sa-form-outer"));

  const formMetrics = await page.evaluate(() => {
    const outer = document.querySelector("#sa-form-outer")!;
    const os = getComputedStyle(outer);
    return {
      outerRowGap: parseFloat(os.rowGap),
      outerPadBlock: parseFloat(os.paddingBlockStart),
      outerPadInline: parseFloat(os.paddingInlineStart),
    };
  });

  expect(formMetrics.outerRowGap).toBe(16);
  expect(formMetrics.outerPadBlock).toBeGreaterThanOrEqual(
    formMetrics.outerRowGap,
  );
  expect(formMetrics.outerPadInline).toBe(16);
});

test("Grid steps 4 items 4 -> 2 -> 1 without 3+1 orphan, lifts 2D row-gap >= column-gap, and nests Switcher cleanly", async ({
  page,
}) => {
  const loopErrors: string[] = [];
  page.on("pageerror", (err) => loopErrors.push(err.message));

  await page.goto("/qualification/spacing-algebra.html");
  const host = page.locator("#sa-grid-host");
  const grid = page.locator("#sa-grid");
  await painted(grid);

  const readGrid = () =>
    grid.evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        columns: el.getAttribute("data-axm-columns"),
        rowGap: parseFloat(s.rowGap),
        columnGap: parseFloat(s.columnGap),
      };
    });

  // 4 items * 180 + 3 * 24 = 792px fits inside 900px -> 4 columns
  await expect.poll(async () => (await readGrid()).columns).toBe("4");
  const wide = await readGrid();
  expect(wide.columnGap).toBeCloseTo(24, 1);
  expect(wide.rowGap).toBeGreaterThanOrEqual(wide.columnGap);

  // 640px fits 3 columns (588px) but NOT 4 (792px) -> orphan-free 2x2, never 3+1
  await offer(host, grid, 640);
  await expect.poll(async () => (await readGrid()).columns).toBe("2");
  const mid = await readGrid();
  expect(mid.columnGap).toBeCloseTo(24, 1);
  expect(mid.rowGap).toBeGreaterThanOrEqual(mid.columnGap);

  // 300px fits only 1 column -> 1 column, row-gap returns to block tier (8px)
  await offer(host, grid, 300);
  await expect.poll(async () => (await readGrid()).columns).toBe("1");
  const narrow = await readGrid();
  expect(narrow.columnGap).toBeCloseTo(24, 1);
  expect(narrow.rowGap).toBeCloseTo(8, 1);

  // Widening back to 900px recovers 4 columns (path-independent)
  await offer(host, grid, 900);
  await expect.poll(async () => (await readGrid()).columns).toBe("4");
  expect(loopErrors).toEqual([]);
});

test("Switcher[allocation=equal] with wrap atoms does not latch in row mode when narrowed", async ({
  page,
}) => {
  await page.goto("/qualification/spacing-algebra.html");
  const host = page.locator("#sa-equal-wrap-host");
  const sw = page.locator("#sa-equal-wrap");
  await painted(sw);

  // Starts wide -> row
  await expect(sw).toHaveAttribute("data-axm-arrangement", "row");

  // Narrowed to 500px -> must flip to column (not latch in row by squeezing wrap atoms)
  await offer(host, sw, 500);
  await expect(sw).toHaveAttribute("data-axm-arrangement", "column");

  // Widened back to 1200px -> recovers row
  await offer(host, sw, 1200);
  await expect(sw).toHaveAttribute("data-axm-arrangement", "row");
});

test("Enclosed card Grid gets isotropic 16px/16px gutters across 2 -> 1 columns, clears .surface-card shadow, and Lead/Cluster compose inside Switcher", async ({
  page,
}) => {
  await page.goto("/qualification/spacing-algebra.html");
  const host = page.locator("#sa-enclosed-grid-host");
  const grid = page.locator("#sa-enclosed-grid");
  await painted(grid);

  const readState = () =>
    page.evaluate(() => {
      const g = document.querySelector("#sa-enclosed-grid")!;
      const card = document.querySelector("#sa-enclosed-card-1")!;
      const lead = document.querySelector("#sa-lead")!;
      const cluster = document.querySelector("#sa-cluster")!;
      const gs = getComputedStyle(g);
      const cs = getComputedStyle(card);
      const ls = getComputedStyle(lead);
      const cls = getComputedStyle(cluster);
      return {
        columns: g.getAttribute("data-axm-columns"),
        rowGap: parseFloat(gs.rowGap),
        columnGap: parseFloat(gs.columnGap),
        cardBoxShadow: cs.boxShadow,
        cardBorderTopWidth: parseFloat(cs.borderTopWidth),
        leadDisplay: ls.display,
        leadOverflowX: lead.scrollWidth > lead.clientWidth + 1,
        clusterFlexWrap: cls.flexWrap,
      };
    });

  // 720px fits 2 cards (2 * 240 + 16 = 496px) with isotropic 16px/16px gutters
  await expect.poll(async () => (await readState()).columns).toBe("2");
  const wide = await readState();
  expect(wide.rowGap).toBeCloseTo(16, 1);
  expect(wide.columnGap).toBeCloseTo(16, 1);
  // Color x Layout double-border coordination: real 1px border wins, inset shadow cleared
  expect(wide.cardBoxShadow).toBe("none");
  expect(wide.cardBorderTopWidth).toBe(1);
  // Lead & Cluster registered cleanly without horizontal overflow
  expect(wide.leadDisplay).toBe("grid");
  expect(wide.leadOverflowX).toBe(false);
  expect(wide.clusterFlexWrap).toBe("wrap");

  // Narrowed to 300px -> 1 column, still keeps 16px isotropic card row-gap (never drops to 8px)
  await offer(host, grid, 300);
  await expect.poll(async () => (await readState()).columns).toBe("1");
  const narrow = await readState();
  expect(narrow.rowGap).toBeCloseTo(16, 1);
  expect(narrow.columnGap).toBeCloseTo(16, 1);
  expect(narrow.leadOverflowX).toBe(false);
});

test("RowList packs leaf rows at 0px gap with >= 24px targets, separates outer groups, and draws rail & row dividers", async ({
  page,
}) => {
  await page.goto("/qualification/spacing-algebra.html");
  await painted(page.locator("#sa-rowlist-tree"));

  const m = await page.evaluate(() => {
    const tree = document.querySelector("#sa-rowlist-tree")!;
    const branch = document.querySelector("#sa-rowlist-branch")!;
    const leaf1 = document.querySelector("#sa-row-leaf-1")!;
    const feedSecond = document.querySelector("#sa-rowlist-feed-second")!;
    const ts = getComputedStyle(tree);
    const bs = getComputedStyle(branch);
    const fs = getComputedStyle(feedSecond);
    return {
      treeRowGap: parseFloat(ts.rowGap) || 0,
      branchRowGap: parseFloat(bs.rowGap) || 0,
      branchIndent: parseFloat(bs.marginInlineStart) || 0,
      branchRailWidth: parseFloat(bs.borderInlineStartWidth) || 0,
      leafHeight: leaf1.getBoundingClientRect().height,
      feedDividerWidth: parseFloat(fs.borderBlockStartWidth) || 0,
    };
  });

  // Outer group RowList separates project groups (>= 10px at 24px pitch)
  expect(m.treeRowGap).toBeGreaterThanOrEqual(10);
  // Leaf branch packs rows at 0px gap, indented with 1px Forced-Colors-safe rail
  expect(m.branchRowGap).toBe(0);
  expect(m.branchIndent).toBeGreaterThanOrEqual(10);
  expect(m.branchRailWidth).toBe(1);
  // WCAG 2.5.8 target floor (>= 24px)
  expect(m.leafHeight).toBeGreaterThanOrEqual(24);
  // Flat feed divider="rows" draws 1px hairline between sibling rows
  expect(m.feedDividerWidth).toBe(1);
});
