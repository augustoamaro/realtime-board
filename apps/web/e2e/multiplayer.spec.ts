import { test, expect } from "@playwright/test";
import { addCard, addColumn, newRoom } from "./helpers";

test("two people in the same room see each other's changes in realtime", async ({
  browser,
}) => {
  const room = newRoom();

  const alice = await browser.newContext();
  const pageA = await alice.newPage();
  await pageA.goto(`/b/${room}`);
  await addColumn(pageA, "To Do");
  await addCard(pageA, "To Do", "Hello from Alice");
  await expect(pageA.getByText("Hello from Alice")).toBeVisible();

  // Bob joins the same room and should converge to the existing board.
  const bob = await browser.newContext();
  const pageB = await bob.newPage();
  await pageB.goto(`/b/${room}`);
  await expect(pageB.getByText("Hello from Alice")).toBeVisible();

  // Bob's edit propagates back to Alice live.
  await addCard(pageB, "To Do", "Reply from Bob");
  await expect(pageA.getByText("Reply from Bob")).toBeVisible();

  // Alice sees Bob's presence avatar.
  await expect(pageA.locator(".presence__avatar")).toHaveCount(1);

  await alice.close();
  await bob.close();
});
