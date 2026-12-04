import type { Page } from "@playwright/test";
import { ch, expect, test } from "./study.ts";

// The page's second experiment is kept from an earlier comparison: three
// secondary actions form one group that is in its Shelf whole, or behind an
// Actions trigger whole. It keeps its original broad hold: the group keeps
// its form while its panel is open, while focus is in the row, and while a
// control is pressed.

/** Shows the experiment and names its parts as a reader meets them. */
async function showGroup(page: Page) {
  await page.getByRole("radio", { name: /collapsible group/i }).check();
  const shelf = page.getByRole("navigation", {
    name: "Investigation actions, with one collapsible group",
  });
  return {
    shelf,
    plain: page.getByRole("navigation", {
      name: "Investigation actions, plain Shelf",
    }),
    trigger: shelf.getByRole("button", { name: "Actions" }),
    group: shelf.getByRole("group", { name: "More investigation actions" }),
    follow: shelf.getByRole("button", { name: /^Follow/ }),
  };
}

test("the group is in the row when the whole row fits, and behind Actions otherwise", async ({
  study,
  page,
}) => {
  const { shelf, plain, trigger, group } = await showGroup(page);
  const members = `
    - link "Other runs"
    - link "Alert in Vercel"
    - button "Follow investigation"
  `;
  await study.offer(100);
  await expect(shelf.getByRole("link").first()).toHaveAccessibleName(
    "Open investigation session",
  );
  await expect(group).toMatchAriaSnapshot(members);
  await expect(trigger).toBeHidden();

  // The four labels, their padding and the gaps between them need 85ch. A
  // row that exactly fits is in the row.
  const needs = await page
    .locator("section.variant", { has: shelf })
    .locator('.actions-start[data-form="expanded"]')
    .evaluate(
      (row) =>
        row.getBoundingClientRect().width /
        (document.querySelector("#unit")!.getBoundingClientRect().width / 1000),
    );
  expect(needs).toEqual(ch(85));
  await study.offer(85);
  await expect(group).toBeVisible();
  await expect(trigger).toBeHidden();

  // Half a character less, and the group moves whole. The plain Shelf keeps
  // all four actions in its row and scrolls instead.
  await study.offer(84.5);
  await expect(trigger).toBeVisible();
  await expect(group).toBeHidden();
  await expect(shelf.getByRole("link")).toHaveCount(1);
  await expect(plain.getByRole("link")).toHaveCount(3);
  await expect(plain.getByRole("button")).toHaveCount(1);
  expect(await plain.evaluate((row) => row.scrollWidth > row.clientWidth)).toBe(
    true,
  );

  // The same controls are behind the trigger, as links and a button.
  await trigger.click();
  await expect(group).toMatchAriaSnapshot(members);
  await page.keyboard.press("Escape");
  await expect(group).toBeHidden();
});

test("the group keeps its form while it is in use, then decides again", async ({
  study,
  page,
}) => {
  // Resizing the window changes what the page can offer without moving
  // focus, closing a panel or lifting a press. Both sizes keep the row's
  // controls under a pointer that stays where it pressed.
  const { height } = page.viewportSize()!;
  const roomy = { width: 1000, height };
  const narrow = { width: 400, height };
  await page.setViewportSize(roomy);
  const { shelf, trigger, group, follow } = await showGroup(page);
  await study.offer(100);
  await expect(follow).toBeVisible();
  await page.setViewportSize(narrow);
  await expect(trigger).toBeVisible();

  // While the panel is open the group stays collapsed, though the row fits.
  // The keyboard opens it, so the trigger has focus in every engine.
  await trigger.press("Enter");
  await expect(group).toBeVisible();
  await page.setViewportSize(roomy);
  await expect(
    page.getByText("Waiting while the panel is open."),
  ).toBeVisible();
  await expect(group).toBeVisible();

  // Escape returns to a trigger that is still there, and focus in the row
  // holds the group's form as well.
  await follow.focus();
  await page.keyboard.press("Escape");
  await expect(group).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(
    page.getByText("Waiting while focus stays in the row."),
  ).toBeVisible();

  // Once focus leaves the row it decides again: the group is in the row.
  await study.widthField.focus();
  await expect(trigger).toBeHidden();
  await expect(follow).toBeVisible();

  // A press holds it too: the row scrolls instead. Where a press also
  // focuses the link, that focus keeps holding after the release. The group
  // collapses once the press has ended and focus is outside the row.
  await shelf.getByRole("link", { name: "Other runs" }).hover();
  await page.mouse.down();
  await page.setViewportSize(narrow);
  await expect(
    page.getByText(/In the row for now\..* Waiting while/),
  ).toBeVisible();
  await expect(trigger).toBeHidden();
  await page.mouse.up();
  await study.widthField.focus();
  await expect(trigger).toBeVisible();
  await expect(group).toBeHidden();
});

test("Follow keeps its state and its button as the group changes form", async ({
  study,
  page,
}) => {
  const { plain, trigger, follow } = await showGroup(page);
  await study.offer(85);
  const original = await follow.elementHandle();
  const kept = async () => {
    await expect(follow).toHaveAccessibleName("Following investigation");
    await expect(follow).toHaveAttribute("aria-pressed", "true");
    expect(
      await follow.evaluate((button, first) => button === first, original),
    ).toBe(true);
  };

  // Both rows show the same investigation, so the plain Shelf follows too.
  await follow.click();
  await expect(
    plain.getByRole("button", {
      name: "Following investigation",
      pressed: true,
    }),
  ).toBeVisible();

  // The longer label needs more than 85ch. Where the press focused the
  // button, the group waits; in macOS WebKit it collapses at once. Either
  // way it is collapsed once nothing in the row is in use, and the same
  // button is behind the trigger.
  await study.widthField.focus();
  await expect(trigger).toBeVisible();
  await expect(follow).toBeHidden();
  await trigger.click();
  await kept();

  // With room again it returns to the row, still pressed.
  await page.keyboard.press("Escape");
  await study.offer(100);
  await expect(trigger).toBeHidden();
  await kept();
});
