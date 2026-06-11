import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { addCard, addColumn, newRoom } from "./helpers";

test("a populated board has no serious accessibility violations", async ({ page }) => {
  await page.goto(`/b/${newRoom()}`);
  await addColumn(page, "To Do");
  await addCard(page, "To Do", "An accessible card");

  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter((violation) =>
    ["serious", "critical"].includes(violation.impact ?? ""),
  );
  expect(serious, JSON.stringify(serious, null, 2)).toEqual([]);
});

test("columns can be reordered with the keyboard alone", async ({ page }) => {
  await page.goto(`/b/${newRoom()}`);
  await addColumn(page, "Alpha");
  await addColumn(page, "Beta");

  await expect(page.locator(".column__title")).toHaveText(["Alpha", "Beta"]);

  const moveRight = page.getByRole("button", { name: "Move column Alpha right" });
  await moveRight.focus();
  await page.keyboard.press("Enter");

  await expect(page.locator(".column__title")).toHaveText(["Beta", "Alpha"]);
});
