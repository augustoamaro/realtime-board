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

test("a card can be dragged to another column with the keyboard alone", async ({
  page,
}) => {
  await page.goto(`/b/${newRoom()}`);
  await addColumn(page, "To Do");
  await addColumn(page, "Doing");
  await addCard(page, "To Do", "keyboard move");

  // dnd-kit keyboard flow: focus the drag handle, Enter picks the card up,
  // arrows move it between droppables, Enter drops it. The sensor updates the
  // drop target asynchronously, so pace the keys like a human would.
  await page.getByRole("button", { name: "Drag card: keyboard move" }).focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(250);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(250);
  await page.keyboard.press("Enter");

  const doing = page.getByRole("region", { name: "Column: Doing" });
  await expect(doing.getByText("keyboard move")).toBeVisible();
  const todo = page.getByRole("region", { name: "Column: To Do" });
  await expect(todo.getByText("keyboard move")).not.toBeVisible();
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
