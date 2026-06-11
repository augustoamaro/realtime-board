import { expect, type Page } from "@playwright/test";

/** A fresh, valid room id so tests never share persisted state. */
export function newRoom(): string {
  let id = "";
  while (id.length < 10) id += Math.random().toString(36).slice(2);
  return id.slice(0, 10);
}

export async function addColumn(page: Page, title: string): Promise<void> {
  await page.getByLabel("New column title").fill(title);
  await page.getByRole("button", { name: "Add column" }).click();
  await expect(page.getByRole("region", { name: `Column: ${title}` })).toBeVisible();
}

export async function addCard(
  page: Page,
  columnTitle: string,
  text: string,
): Promise<void> {
  const column = page.getByRole("region", { name: `Column: ${columnTitle}` });
  await column.getByLabel("New card text").fill(text);
  await column.getByRole("button", { name: "Add card" }).click();
}
