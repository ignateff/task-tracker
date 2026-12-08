import { expect, test } from "@playwright/test";

test("the empty starter loads and renders at desktop and mobile widths", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  await expect(page).toHaveTitle("Task Tracker");
  await expect(page.locator("html")).toHaveAttribute("data-mantine-color-scheme", "light");
  await expect(page).toHaveScreenshot("starter-desktop.png");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page).toHaveScreenshot("starter-mobile.png");
  expect(errors).toEqual([]);
});
