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
