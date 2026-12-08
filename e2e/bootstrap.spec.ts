import { expect, test } from "@playwright/test";

// Pin the browser date so the copyright year in the footer never breaks the snapshots in January.
const screenshotTime = new Date("2026-07-01T12:00:00Z");

test("the welcome page loads and renders at desktop and mobile widths", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.clock.setFixedTime(screenshotTime);
  await page.setViewportSize({ width: 1280, height: 720 });
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  await expect(page).toHaveTitle("Task Tracker");
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.locator("html")).toHaveAttribute("data-mantine-color-scheme", "light");

  for (const [name, viewport] of [
    ["desktop", { width: 1280, height: 720 }],
    ["mobile", { width: 390, height: 844 }],
  ] as const) {
    await page.setViewportSize(viewport);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Добро пожаловать в Task tracker",
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(
      page
        .getByRole("navigation", { name: "Основная навигация" })
        .getByRole("link", { name: "Dashboard", exact: true }),
    ).toBeVisible();
    const link = page.getByRole("main").getByRole("link", { name: "Dashboard", exact: true });
    await expect(link).toHaveCount(1);
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "/dashboard");
    const footer = page.getByRole("contentinfo");
    await expect(footer).toHaveCount(1);
    await expect(footer).toBeVisible();
    await expect(footer).toHaveText(`© ${screenshotTime.getFullYear()} Task Tracker`);
    await expect(page).toHaveScreenshot(`starter-${name}.png`);
  }
  expect(errors).toEqual([]);
});
