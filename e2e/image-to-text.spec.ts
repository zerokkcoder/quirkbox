import { expect, test } from "@playwright/test";

const path = "/tools/image-to-text";

// First recognition loads ~17 MB of local WASM/language assets and boots 3 models.
test.setTimeout(180_000);

async function renderedImage(page: import("@playwright/test").Page, text: string) {
  const dataUrl = await page.evaluate((value) => {
    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 220;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas unavailable");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#000000";
    context.font = "bold 90px sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(value, canvas.width / 2, canvas.height / 2);
    return canvas.toDataURL("image/png");
  }, text);
  return Buffer.from(dataUrl.split(",")[1] ?? "", "base64");
}

test("exposes localized what/how copy and the local-only promise", async ({ page }) => {
  await page.goto(path);

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Image to Text");
  await expect(page.getByRole("heading", { level: 2, name: "How to use" })).toBeVisible();
  await expect(page.getByTestId("itt-dropzone")).toBeVisible();
  await expect(page.getByTestId("itt-privacy")).toContainText("stays on this device");
  await expect(page.getByRole("button", { name: "Share to X" })).toBeVisible();

  const description = await page.locator('meta[name="description"]').getAttribute("content");
  expect(description?.length ?? 0).toBeGreaterThan(70);
});

test("rejects oversized and unsupported files with a friendly message", async ({ page }) => {
  await page.goto(path);

  await page.getByTestId("itt-file").setInputFiles({
    name: "huge.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(11 * 1024 * 1024),
  });
  await expect(page.getByTestId("itt-error")).toContainText("over 10 MB");

  await page.getByTestId("itt-file").setInputFiles({
    name: "notes.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4"),
  });
  await expect(page.getByTestId("itt-error")).toContainText("PNG, JPG or WebP");
});

test("recognizes an English screenshot, then edits, copies, downloads and clears", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(path);

  await page.getByTestId("itt-file").setInputFiles({
    name: "hello.png",
    mimeType: "image/png",
    buffer: await renderedImage(page, "HELLO"),
  });

  await expect(page.getByTestId("itt-preview")).toBeVisible();
  await expect(page.getByTestId("itt-progress-wrap")).toBeVisible();
  await expect(page.getByTestId("itt-text")).toContainText("HELLO", { timeout: 150_000 });

  await page.getByTestId("itt-text").fill("edited by hand");
  await expect(page.getByTestId("itt-count")).toContainText("14");

  await page.getByTestId("itt-copy").click();
  await expect(page.getByTestId("itt-feedback")).toContainText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("edited by hand");

  const downloadPromise = page.waitForEvent("download");
  await page.getByTestId("itt-download").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^starrudder-ocr-.*\.txt$/);

  await page.getByTestId("itt-clear").click();
  await expect(page.getByTestId("itt-text")).toHaveValue("");
  await expect(page.getByTestId("itt-preview")).toHaveCount(0);
});

test("reads small English screenshots without squashing long lines", async ({ page }) => {
  await page.goto(path);
  const sentence =
    "StarRudder is a collection of free tools that run entirely in your browser, built with Next.js 16, TypeScript, Tailwind CSS v4, and shadcn/ui.";
  const dataUrl = await page.evaluate((value: string) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 60;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas unavailable");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#222222";
    context.font = "11px sans-serif";
    context.fillText(value, 10, 36);
    return canvas.toDataURL("image/png");
  }, sentence);

  await page.getByTestId("itt-file").setInputFiles({
    name: "small-english.png",
    mimeType: "image/png",
    buffer: Buffer.from(dataUrl.split(",")[1] ?? "", "base64"),
  });

  const result = page.getByTestId("itt-text");
  await expect(result).toContainText("StarRudder is a collection of free tools", { timeout: 150_000 });
  await expect(result).toContainText("Tailwind CSS v4");
});

test("keeps the correct glyph variant for simplified Chinese", async ({ page }) => {
  await page.goto(path);
  await page.getByTestId("itt-file").setInputFiles({
    name: "simplified.png",
    mimeType: "image/png",
    buffer: await renderedImage(page, "这是什么？"),
  });

  await expect(page.getByTestId("itt-text")).not.toHaveValue("", { timeout: 150_000 });
  const recognized = await page.getByTestId("itt-text").inputValue();
  expect(recognized).toContain("什么");
  expect(recognized).not.toContain("什麽");
  expect(recognized).not.toContain("什麼");
});

test("reads visually similar Chinese characters correctly", async ({ page }) => {
  await page.goto(path);
  await page.getByTestId("itt-file").setInputFiles({
    name: "similar.png",
    mimeType: "image/png",
    buffer: await renderedImage(page, "分析一替系统日志"),
  });

  await expect(page.getByTestId("itt-text")).not.toHaveValue("", { timeout: 150_000 });
  const recognized = await page.getByTestId("itt-text").inputValue();
  expect(recognized).toContain("替");
  expect(recognized).not.toContain("背");
});

test("recognizes Chinese text using only same-origin assets", async ({ page }) => {
  // The support CTA makes one deferred, non-OCR country lookup; keep the
  // assertion focused on recognition traffic.
  await page.route("https://ipwho.is/", (route) => route.abort());

  const external: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (!/^https?:\/\//.test(url)) return;
    if (url.startsWith("https://ipwho.is/")) return;
    if (!url.startsWith("http://127.0.0.1:4000/")) external.push(url);
  });

  await page.goto(path);
  await page.getByTestId("itt-file").setInputFiles({
    name: "chinese.png",
    mimeType: "image/png",
    buffer: await renderedImage(page, "測試中文"),
  });

  await expect(page.getByTestId("itt-text")).not.toHaveValue("", { timeout: 150_000 });
  const recognized = await page.getByTestId("itt-text").inputValue();
  expect(recognized).not.toMatch(/[\u3400-\u9fff][ \t\u3000]+[\u3400-\u9fff]/);
  expect(external).toEqual([]);

  await page.goto("/zh-Hant/tools/image-to-text");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("圖片轉文字");
  await expect(page.getByTestId("itt-drop-title")).toHaveText("把圖片拖到這裡");
});
