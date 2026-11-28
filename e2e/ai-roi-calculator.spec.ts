import { expect, test } from "@playwright/test";

const path = "/tools/ai-roi-calculator";

// A cold dev server compiles each tool route on first navigation.
test.setTimeout(120_000);

async function setRange(
  page: import("@playwright/test").Page,
  testId: string,
  edge: "min" | "max"
) {
  const slider = page.getByTestId(testId);
  await slider.focus();
  await slider.press(edge === "min" ? "Home" : "End");
}

test("exposes localized what/how copy and finance-ready results", async ({ page }) => {
  await page.goto(path);

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("AI ROI Calculator");
  await expect(page.getByRole("heading", { level: 2, name: "How to use" })).toBeVisible();
  await expect(page.getByTestId("roi-results-title")).toBeVisible();

  const description = await page.locator('meta[name="description"]').getAttribute("content");
  expect(description?.length ?? 0).toBeGreaterThan(70);

  await expect(page.getByTestId("roi-npv")).toContainText("$");
  await expect(page.getByTestId("roi-roi")).toContainText("%");
  await expect(page.getByTestId("roi-payback")).toBeVisible();
  await expect(page.getByTestId("roi-years").locator("tbody tr")).toHaveCount(3);
});

test("presets and step guidance reduce setup to a few inputs", async ({ page }) => {
  await page.goto(path);
  await expect(page.getByTestId("roi-users")).toHaveValue("20");

  await page.getByTestId("roi-preset-solo").click();
  await expect(page.getByTestId("roi-users")).toHaveValue("1");
  await expect(page).toHaveURL(/p=solo/);

  await page.getByTestId("roi-step-benefit").click();
  await expect(page.getByTestId("roi-step-benefit")).toHaveAttribute("aria-current", "step");
  await expect(page.getByTestId("roi-hours")).toBeVisible();
});

test("the three sensitivity sliders update results live", async ({ page }) => {
  await page.goto(path);
  const before = await page.getByTestId("roi-npv").textContent();

  await setRange(page, "roi-hours", "min");
  await expect(page.getByTestId("roi-hours-value")).toHaveText("0h");
  await expect(page.getByTestId("roi-npv")).not.toHaveText(before ?? "");

  await setRange(page, "roi-subscription", "max");
  await expect(page.getByTestId("roi-subscription-value")).toContainText("20,000");
  await setRange(page, "roi-adoption", "max");
  await expect(page.getByTestId("roi-adoption-value")).toHaveText("100%");
});

test("advanced assumptions are hidden until needed and survive in the URL", async ({ page }) => {
  await page.goto(path);
  await expect(page.getByTestId("roi-discount")).toHaveCount(0);

  await page.getByTestId("roi-advanced-toggle").click();
  await expect(page.getByTestId("roi-discount")).toBeVisible();
  await page.getByTestId("roi-discount").fill("0");
  await expect(page).toHaveURL(/dr=0/);
});

test("a share link restores assumptions", async ({ page }) => {
  await page.goto(`${path}?p=enterprise&u=30&h=6&ad=80`);
  await expect(page.getByTestId("roi-users")).toHaveValue("30");
  await expect(page.getByTestId("roi-hours")).toHaveValue("6");
  await expect(page.getByTestId("roi-adoption")).toHaveValue("80");

  await page.getByTestId("roi-reset").click();
  await expect(page.getByTestId("roi-users")).toHaveValue("200");
});

test("zero savings and zero cost never crash", async ({ page }) => {
  await page.goto(`${path}?h=0&ic=0&pf=0&mc=0`);
  await expect(page.getByTestId("roi-npv")).toBeVisible();
  await expect(page.getByTestId("roi-payback")).toBeVisible();
  await expect(page.getByTestId("roi-years").locator("tbody tr")).toHaveCount(3);
});

test("copies a report containing the key assumptions", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(`${path}?p=team&u=7&h=4`);

  await page.getByTestId("roi-copy").click();
  await expect(page.getByTestId("roi-feedback")).toContainText("Report copied");

  const report = await page.evaluate(() => navigator.clipboard.readText());
  expect(report).toContain("NPV");
  expect(report).toContain("ROI");
  expect(report).toContain("people: 7");
});

test("Traditional Chinese route stays fully localized", async ({ page }) => {
  await page.goto(`/zh-Hant${path}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("AI 投資報酬率計算器");
  await expect(page.getByRole("heading", { level: 2, name: "怎麼用" })).toBeVisible();
  await expect(page.getByTestId("roi-npv")).toContainText("淨現值");
});
