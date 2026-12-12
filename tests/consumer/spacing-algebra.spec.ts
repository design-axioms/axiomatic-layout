import {
  arrangement,
  expect,
  offer,
  painted,
  rowWidth,
  test,
} from "./consumer.ts";

test("Law 2 + Law 4: unframed link Switcher keeps >= 1em inline clearance in row, promotes parent block gap on flip without disturbing inline fit-invariance", async ({
  page,
}) => {
  await page.goto("/qualification/spacing-algebra.html");
  const host = page.locator("#sa-links-host");
  const card = page.locator("#sa-card");
  const links = page.locator("#sa-links");
  await painted(links);

  // Wide: links fit in one row with 1em (16px) inline clearance even under `tight`.
  expect(await arrangement(links)).toBe("row");
  const rowMetrics = await page.evaluate(() => {
    const c = document.querySelector("#sa-card")!;
    const l = document.querySelector("#sa-links")!;
    return {
      linksEffInline: l.getAttribute("data-axm-eff-inline"),
      linksColumnGap: parseFloat(getComputedStyle(l).columnGap),
      linksRowGap: parseFloat(getComputedStyle(l).rowGap),
      cardEffBlock: c.getAttribute("data-axm-eff-block"),
      cardRowGap: parseFloat(getComputedStyle(c).rowGap),
      cardPadInline: parseFloat(getComputedStyle(c).paddingInlineStart),
    };
  });
  expect(rowMetrics.linksEffInline).toBe("1");
  expect(rowMetrics.linksColumnGap).toBe(16);
  expect(rowMetrics.linksRowGap).toBe(4);
  // While links is in `row`, only sa-heading-group (tight=1) is open same-axis -> card stays related(2) = 8px.
  expect(rowMetrics.cardEffBlock).toBe("2");
  expect(rowMetrics.cardRowGap).toBe(8);

  // Measure row requirement and narrow below it so links flips to `column`.
  const need = await rowWidth(links);
  await offer(host, links, Math.floor(need) - 20);
  expect(await arrangement(links)).toBe("column");

  const colMetrics = await page.evaluate(() => {
    const c = document.querySelector("#sa-card")!;
    const l = document.querySelector("#sa-links")!;
    return {
      linksEffInline: l.getAttribute("data-axm-eff-inline"),
      linksColumnGap: parseFloat(getComputedStyle(l).columnGap),
      cardPadInline: parseFloat(getComputedStyle(c).paddingInlineStart),
    };
  });
  // Fit-invariance: inline gap and card inline padding MUST NOT change on flip.
  expect(colMetrics.linksEffInline).toBe("1");
  expect(colMetrics.linksColumnGap).toBe(16);
  expect(colMetrics.cardPadInline).toBe(rowMetrics.cardPadInline);

  // Widening back past threshold restores `row` cleanly (zero path-dependence).
  await offer(host, links, Math.ceil(need) + 20);
  expect(await arrangement(links)).toBe("row");
});

test("Law 2 + Law 5: unframed inline progression preserves exact 1.5x ratios and 1em floor even under compact density (D=0.75)", async ({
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

test("Law 1 + Law 5: Settings Form promotes open outer Stack, absorbs nested enclosure, and tapers nested card padding", async ({
  page,
}) => {
  await page.goto("/qualification/spacing-algebra.html");
  await painted(page.locator("#sa-form-outer"));

  const formMetrics = await page.evaluate(() => {
    const outer = document.querySelector("#sa-form-outer")!;
    const fields = document.querySelector("#sa-form-fields")!;
    const nested = document.querySelector("#sa-nested-card")!;
    const os = getComputedStyle(outer);
    const fs = getComputedStyle(fields);
    const ns = getComputedStyle(nested);
    return {
      outerEffBlock: outer.getAttribute("data-axm-eff-block"),
      outerRowGap: parseFloat(os.rowGap),
      outerPadBlock: parseFloat(os.paddingBlockStart),
      fieldsEffBlock: fields.getAttribute("data-axm-eff-block"),
      fieldsRowGap: parseFloat(fs.rowGap),
      outerPadInline: parseFloat(os.paddingInlineStart),
      nestedPadInline: parseFloat(ns.paddingInlineStart),
      nestedPadBlock: parseFloat(ns.paddingBlockStart),
    };
  });

  // sa-form-fields (open Stack(related=2)) contains open Stack(tight=1) -> stays related(2) = 8px.
  expect(formMetrics.fieldsEffBlock).toBe("2");
  expect(formMetrics.fieldsRowGap).toBe(8);
  // sa-form-outer (Stack(related=2)) contains open sa-form-fields (eff=2) -> promotes to distinct(3) = 16px.
  expect(formMetrics.outerEffBlock).toBe("3");
  expect(formMetrics.outerRowGap).toBe(16);
  // Law 5: enclosure block padding >= promoted internal row-gap (16px >= 16px).
  expect(formMetrics.outerPadBlock).toBeGreaterThanOrEqual(
    formMetrics.outerRowGap,
  );
  // Nested card tapers inline padding inward (16px -> 12px).
  expect(formMetrics.outerPadInline).toBe(16);
  expect(formMetrics.nestedPadInline).toBe(12);
  expect(formMetrics.nestedPadBlock).toBe(12);
});
