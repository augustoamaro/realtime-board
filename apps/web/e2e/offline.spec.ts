import { test, expect } from "@playwright/test";
import { addCard, addColumn, newRoom } from "./helpers";

test("edits made while offline merge once the connection returns", async ({
  browser,
}) => {
  const room = newRoom();

  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`/b/${room}`);
  await addColumn(page, "To Do");
  await addCard(page, "To Do", "online card");
  await expect(page.getByText("online card")).toBeVisible();

  // Go offline and keep editing — changes apply locally (offline-first).
  await context.setOffline(true);
  await expect(page.getByText("Offline", { exact: false })).toBeVisible();
  await addCard(page, "To Do", "offline card");
  await expect(page.getByText("offline card")).toBeVisible();

  // Back online: the offline edit syncs to the server.
  await context.setOffline(false);

  // A brand-new client converges to BOTH cards, proving the merge persisted.
  const observer = await browser.newContext();
  const observerPage = await observer.newPage();
  await observerPage.goto(`/b/${room}`);
  await expect(observerPage.getByText("online card")).toBeVisible({ timeout: 20_000 });
  await expect(observerPage.getByText("offline card")).toBeVisible({ timeout: 20_000 });

  await context.close();
  await observer.close();
});
