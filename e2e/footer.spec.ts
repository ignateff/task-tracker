import { expect, test, type Page } from "@playwright/test";

// Mid-year dates keep the visual expectations stable across the new year boundary.
const mid2026 = new Date("2026-07-01T12:00:00Z");
const mid2027 = new Date("2027-07-01T12:00:00Z");

function copyright(year: number) {
  return `© ${year} Task Tracker`;
}

async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
}

async function expectWelcomeContent(page: Page) {
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(
    page.getByRole("heading", { level: 1, name: "Добро пожаловать в Task tracker", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("banner")).toHaveCount(1);
  await expect(
    page
      .getByRole("navigation", { name: "Основная навигация" })
      .getByRole("link", { name: "Dashboard", exact: true }),
  ).toHaveAttribute("href", "/dashboard");
  const button = page.getByRole("main").getByRole("link", { name: "Dashboard", exact: true });
  await expect(button).toHaveCount(1);
  await expect(button).toBeVisible();
  await expect(button).toHaveAttribute("href", "/dashboard");
}

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
  { width: 320, height: 720 },
]) {
  test.describe(`${viewport.width}px footer`, () => {
    test.use({ viewport });
    let errors: string[];
    test.beforeEach(async ({ page }) => {
      errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.clock.setFixedTime(mid2026);
    });
    test.afterEach(() => {
      expect(errors).toEqual([]);
    });

    test("home page renders a single copyright footer after main", async ({ page }) => {
      await page.goto("/");
      await expectWelcomeContent(page);

      const footer = page.getByRole("contentinfo");
      await expect(footer).toHaveCount(1);
      await expect(footer).toBeVisible();
      await expect(footer).toHaveText(copyright(2026));
      await expect(footer.getByText(copyright(2026), { exact: true })).toHaveCount(1);

      // The footer is a plain text region: no hidden links, buttons or extra tab stops.
      await expect(footer.getByRole("link")).toHaveCount(0);
      await expect(footer.getByRole("button")).toHaveCount(0);

      const [headerBox, mainBox, footerBox] = await Promise.all(
        [page.getByRole("banner"), page.getByRole("main"), footer].map((element) =>
          element.boundingBox(),
        ),
      );
      expect(headerBox).not.toBeNull();
      expect(mainBox).not.toBeNull();
      expect(footerBox).not.toBeNull();
      const h = headerBox!;
      const m = mainBox!;
      const f = footerBox!;

      expect(h.y + h.height).toBeLessThanOrEqual(m.y);
      expect(m.y + m.height).toBeLessThanOrEqual(f.y);
      for (const [first, second] of [
        [h, f],
        [m, f],
      ]) {
        expect(
          first.x + first.width <= second.x ||
            second.x + second.width <= first.x ||
            first.y + first.height <= second.y ||
            second.y + second.height <= first.y,
        ).toBe(true);
      }
      expect(f.x).toBeGreaterThanOrEqual(0);
      expect(f.x + f.width).toBeLessThanOrEqual(viewport.width);
      expect(f.height).toBeGreaterThan(0);

      await expectNoOverflow(page);
    });
  });
}

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
]) {
  test.describe(`${viewport.width}px footer route isolation`, () => {
    test.use({ viewport });
    let errors: string[];
    test.beforeEach(async ({ page }) => {
      errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.clock.setFixedTime(mid2026);
    });
    test.afterEach(() => {
      expect(errors).toEqual([]);
    });

    test("Dashboard renders no footer, including after a reload", async ({ page }) => {
      const response = await page.goto("/dashboard");
      expect(response?.ok()).toBe(true);
      for (let i = 0; i < 2; i++) {
        await expect(
          page.getByRole("heading", { level: 1, name: "Dashboard", exact: true }),
        ).toBeVisible();
        await expect(page.getByRole("contentinfo")).toHaveCount(0);
        await expect(page.getByText("Task Tracker", { exact: true })).toHaveCount(0);
        await expectNoOverflow(page);
        if (i === 0) await page.reload();
      }
    });

    test("footer disappears on Dashboard and returns exactly once on Back", async ({ page }) => {
      await page.goto("/");
      const footer = page.getByRole("contentinfo");
      await expect(footer).toHaveCount(1);
      await expect(footer).toHaveText(copyright(2026));
      // A full document navigation would drop this marker.
      await page.evaluate(() => document.documentElement.setAttribute("data-nav-marker", "set"));

      for (const link of [
        page
          .getByRole("navigation", { name: "Основная навигация" })
          .getByRole("link", { name: "Dashboard", exact: true }),
        page.getByRole("main").getByRole("link", { name: "Dashboard", exact: true }),
      ]) {
        await link.click();
        await expect(page).toHaveURL(/\/dashboard$/);
        await expect(page.locator("html")).toHaveAttribute("data-nav-marker", "set");
        await expect(page.getByRole("contentinfo")).toHaveCount(0);
        await page.goBack();
        await expect(page).toHaveURL(/\/$/);
        await expect(footer).toHaveCount(1);
        await expect(footer).toHaveText(copyright(2026));
        await expect(page.locator("html")).toHaveAttribute("data-nav-marker", "set");
        await expectNoOverflow(page);
      }

      await page.reload();
      await expect(footer).toHaveCount(1);
      await expect(footer).toHaveText(copyright(2026));
      expect(await page.evaluate(() => document.querySelectorAll("footer").length)).toBe(1);
      await expectNoOverflow(page);
    });
  });
}

for (const [label, time, year] of [
  ["2026", mid2026, 2026],
  ["2027", mid2027, 2027],
] as const) {
  test(`browser clock set to ${label} renders that year`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // The clock is fixed before the document loads, so the year comes from the browser date.
    await page.clock.setFixedTime(time);
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    await expect(footer).toHaveCount(1);
    await expect(footer).toHaveText(copyright(year));
    expect(errors).toEqual([]);
  });
}
