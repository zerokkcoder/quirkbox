import { expect, test } from "@playwright/test";

test("unit converter converts length and evaluates expressions", async ({ page }) => {
  await page.goto("/tools/unit-converter");

  await expect(page.getByTestId("uc-input")).toHaveValue("1");
  await expect(page.getByTestId("uc-value-cm")).toHaveText("100");

  await page.getByTestId("uc-input").fill("2*3");
  await expect(page.getByTestId("uc-value-cm")).toHaveText("600");

  await page.getByTestId("uc-cat-temperature").click();
  await expect(page.getByTestId("uc-value-f")).toHaveText("42.8");
});

test("percentage calculator covers the five modes", async ({ page }) => {
  await page.goto("/tools/percentage-calculator");

  // of: 25 is 12.5% of 200
  await expect(page.getByText("12.5%", { exact: true }).first()).toBeVisible();

  await page.getByTestId("pc-mode-change").click();
  await expect(page.getByTestId("pc-a")).toHaveValue("100");
  await expect(page.getByTestId("pc-b")).toHaveValue("125");
  await expect(page.getByText("25%", { exact: true }).first()).toBeVisible();

  await page.getByTestId("pc-mode-discount").click();
  // 100 with 20% then 10% = 72
  await expect(page.getByText("72", { exact: true }).first()).toBeVisible();

  await page.getByTestId("pc-mode-tip").click();
  await expect(page.getByText("115", { exact: true }).first()).toBeVisible();
});

test("landed cost calculator combines FX, discount, shipping and tax", async ({ page }) => {
  await page.goto("/tools/landed-cost-calculator");

  await expect(page.getByTestId("lc-price")).toHaveValue("100");
  // Rates load from the same-origin file; wait for the value to settle.
  await expect(page.getByTestId("lc-rate")).not.toHaveText("…");
  await expect(page.getByTestId("lc-total")).toBeVisible();

  await page.getByTestId("lc-manual-rate").fill("7");
  await expect(page.getByTestId("lc-goods")).toHaveText("¥700.00");

  // Invalid quantity must not render a wrong total.
  await page.getByTestId("lc-quantity").fill("0");
  await expect(page.getByTestId("lc-error")).toBeVisible();
});

test("resume ATS checker reports coverage and missing keywords locally", async ({ page }) => {
  await page.goto("/tools/resume-ats-checker");

  await expect(page.getByTestId("ats-empty")).toBeVisible();

  await page.getByTestId("ats-resume").fill("Built apps with React and Node.js at work.");
  await page.getByTestId("ats-jd").fill("We need React, Node.js and Docker. Python is a plus.");

  await expect(page.getByTestId("ats-coverage")).toBeVisible();
  await expect(page.getByTestId("ats-matched")).toContainText("react");
  await expect(page.getByTestId("ats-missing")).toContainText("docker");
});
