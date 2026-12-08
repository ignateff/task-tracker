import { expect, test } from "@playwright/test";

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
  { width: 320, height: 720 },
]) {
  test.describe(`${viewport.width}px header`, () => {
    test.use({ viewport });
    let errors: string[];
    test.beforeEach(({ page }) => {
      errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
    });
    test.afterEach(() => expect(errors).toEqual([]));

    test("landmarks, geometry and client navigation", async ({ page }) => {
      await page.goto("/");
      const header = page.getByRole("banner");
      const nav = page.getByRole("navigation", { name: "Основная навигация" });
      const main = page.getByRole("main");
      const brand = header.getByRole("link", { name: "Task Tracker", exact: true });
      const home = nav.getByRole("link", { name: "Главная", exact: true });
      const dashboard = nav.getByRole("link", { name: "Dashboard", exact: true });
      const button = main.getByRole("link", { name: "Dashboard", exact: true });
      await expect(header).toHaveCount(1);
      await expect(page.getByRole("navigation")).toHaveCount(1);
      await expect(main).toHaveCount(1);
      await expect(
        page.getByRole("heading", { level: 1, name: "Добро пожаловать в Task tracker" }),
      ).toBeVisible();
      await expect(page.getByRole("link", { name: "Dashboard", exact: true })).toHaveCount(2);
      await expect(home).toHaveAttribute("aria-current", "page");
      for (const [link, href] of [
        [brand, "/"],
        [home, "/"],
        [dashboard, "/dashboard"],
        [button, "/dashboard"],
      ] as const) {
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute("href", href);
        const box = await link.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.width).toBeGreaterThanOrEqual(24);
        expect(box!.height).toBeGreaterThanOrEqual(24);
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
      }
      const boxes = await Promise.all(
        [header, main, brand, home, dashboard].map((element) => element.boundingBox()),
      );
      const [h, m, b, a, d] = boxes.map((box) => box!);
      expect(h.y + h.height).toBeLessThanOrEqual(m.y);
      expect(b.x).toBeLessThan(a.x + a.width);
      for (const [first, second] of [
        [b, a],
        [b, d],
        [a, d],
      ]) {
        expect(
          first.x + first.width <= second.x ||
            second.x + second.width <= first.x ||
            first.y + first.height <= second.y ||
            second.y + second.height <= first.y,
        ).toBe(true);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.evaluate(() => document.documentElement.setAttribute("data-marker", "present"));
      for (const link of [brand, home]) {
        await link.click();
        await expect(page).toHaveURL(/\/$/);
        await expect(page.locator("html")).toHaveAttribute("data-marker", "present");
      }
      await dashboard.click();
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.locator("html")).toHaveAttribute("data-marker", "present");
      await expect(page.getByRole("banner")).toHaveCount(0);
      await page.goBack();
      await expect(page.getByRole("banner")).toHaveCount(1);
      await page.goto("/dashboard");
      for (let i = 0; i < 2; i++) {
        await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
        await expect(page.getByRole("banner")).toHaveCount(0);
        await expect(page.getByRole("navigation")).toHaveCount(0);
        if (i === 0) await page.reload();
      }
    });

    for (const target of [0, 1, 2, 3]) {
      test(`keyboard focus and Enter on link ${target + 1}`, async ({ page }) => {
        await page.goto("/");
        const links = [
          page.getByRole("link", { name: "Task Tracker", exact: true }),
          page.getByRole("link", { name: "Главная", exact: true }),
          page.getByRole("navigation").getByRole("link", { name: "Dashboard" }),
          page.getByRole("main").getByRole("link", { name: "Dashboard" }),
        ];
        for (let i = 0; i <= target; i++) {
          await page.keyboard.press("Tab");
          await expect(links[i]).toBeFocused();
          const focus = await links[i].evaluate((element) => {
            const style = getComputedStyle(element);
            return {
              visible: element.matches(":focus-visible"),
              style: style.outlineStyle,
              width: parseFloat(style.outlineWidth),
              color: style.outlineColor,
            };
          });
          expect(focus.visible).toBe(true);
          expect(focus.style).not.toBe("none");
          expect(focus.width).toBeGreaterThan(0);
          expect(focus.color).not.toBe("rgba(0, 0, 0, 0)");
        }
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(target < 2 ? /\/$/ : /\/dashboard$/);
      });
    }
  });
}
