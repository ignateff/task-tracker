import { expect, test, type Page } from "@playwright/test";

const welcome = "Добро пожаловать в Task tracker";

async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
}

async function expectWelcome(page: Page) {
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1, name: welcome, exact: true })).toBeVisible();
  const link = page.getByRole("main").getByRole("link", { name: "Dashboard", exact: true });
  await expect(link).toHaveCount(1);
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", "/dashboard");
  await expect(
    page
      .getByRole("navigation", { name: "Основная навигация" })
      .getByRole("link", { name: "Dashboard", exact: true }),
  ).toHaveAttribute("href", "/dashboard");
  await expectNoOverflow(page);
}

async function expectDashboard(page: Page) {
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(
    page.getByRole("heading", { level: 1, name: "Dashboard", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(welcome, { exact: true })).toHaveCount(0);
  await expectNoOverflow(page);
}

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
]) {
  test.describe(`${viewport.width}px`, () => {
    test.use({ viewport });
    let errors: string[];
    test.beforeEach(({ page }) => {
      errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
    });
    test.afterEach(() => {
      expect(errors).toEqual([]);
    });

    test("click navigates client-side and Back restores the welcome page", async ({ page }) => {
      await page.goto("/");
      await expectWelcome(page);
      // A full document navigation would clear this marker.
      await page.evaluate(() =>
        document.documentElement.setAttribute("data-navigation-marker", "set"),
      );
      await page.getByRole("main").getByRole("link", { name: "Dashboard", exact: true }).click();
      await expectDashboard(page);
      await expect(page.locator("html")).toHaveAttribute("data-navigation-marker", "set");
      await page.goBack();
      await expect(page).toHaveURL(/\/$/);
      await expectWelcome(page);
    });

    test("Tab exposes a visible focus indicator and Enter opens Dashboard", async ({ page }) => {
      await page.goto("/");
      await expectWelcome(page);
      for (const name of ["Task Tracker", "Главная", "Dashboard"]) {
        await page.keyboard.press("Tab");
        const region =
          name === "Dashboard" ? page.getByRole("navigation") : page.getByRole("banner");
        await expect(region.getByRole("link", { name, exact: true })).toBeFocused();
      }
      await page.keyboard.press("Tab");
      const link = page.getByRole("main").getByRole("link", { name: "Dashboard", exact: true });
      await expect(link).toBeFocused();
      expect(await link.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
      const outline = await link.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          style: style.outlineStyle,
          width: parseFloat(style.outlineWidth),
          color: style.outlineColor,
        };
      });
      expect(outline.style).not.toBe("none");
      expect(outline.width).toBeGreaterThan(0);
      expect(outline.color).not.toBe("rgba(0, 0, 0, 0)");
      await page.keyboard.press("Enter");
      await expectDashboard(page);
    });

    test("direct Dashboard entry survives reload", async ({ page }) => {
      const response = await page.goto("/dashboard");
      expect(response?.ok()).toBe(true);
      await expectDashboard(page);
      await page.reload();
      await expectDashboard(page);
    });
  });
}
