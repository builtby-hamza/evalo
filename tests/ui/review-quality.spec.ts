import { expect, test } from "@playwright/test";
import { Chess } from "chess.js";
import { classifyMove, formatScore } from "../../lib/chess/review";
import type { Evaluation } from "../../lib/chess/engine";

const evaluation = (cp: number, move = "e2e4"): Evaluation => ({ cp, move, depth: 16, done: true });
test("quality rules use mover-relative loss, alternatives and sacrifice evidence", () => {
  const chess = new Chess("4k3/3pp3/8/8/8/8/3PP3/4K3 w - - 0 1");
  const move = chess.move("e4");
  expect(classifyMove(move, evaluation(30), evaluation(25)).category).toBe("Best");
  expect(classifyMove(move, evaluation(30, "d2d4"), evaluation(20)).category).toBe("Excellent");
  expect(classifyMove(move, evaluation(30, "d2d4"), evaluation(-30)).category).toBe("Good");
  expect(classifyMove(move, evaluation(30, "d2d4"), evaluation(-50)).category).toBe("Inaccuracy");
  expect(classifyMove(move, evaluation(0), evaluation(-150)).category).toBe("Mistake");
  expect(classifyMove(move, evaluation(200), evaluation(0)).category).toBe("Miss");
  expect(classifyMove(move, evaluation(0), evaluation(-300)).category).toBe("Blunder");
  expect(classifyMove(move, { ...evaluation(80), lines: [{ ...evaluation(-100, "d2d4"), rank: 2 }] }, evaluation(80)).category).toBe("Great");
  const sacrifice = new Chess("5rk1/7p/8/8/8/3B4/8/6K1 w - - 0 1").move("Bxh7+");
  expect(classifyMove(sacrifice, evaluation(100, "d3h7"), { ...evaluation(100), pv: ["g8h7"] }).category).toBe("Brilliant");
  expect(classifyMove(sacrifice, evaluation(100, "d3h7"), { ...evaluation(-300), pv: ["g8h7"] }).category).toBe("Blunder");
  const blackMove = chess.move("e5");
  expect(classifyMove(blackMove, evaluation(-100, "e7e5"), evaluation(200)).category).toBe("Blunder");
  expect(formatScore(evaluation(48))).toBe("+0.48");
  expect(formatScore(evaluation(-48))).toBe("−0.48");
});

test("sound can be muted, persists across reload and only plays on position changes", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function () {
      document.documentElement.dataset.soundCount = String(Number(document.documentElement.dataset.soundCount || 0) + 1);
      document.documentElement.dataset.soundFile = new URL((this as HTMLAudioElement).src).pathname;
      return Promise.resolve();
    };
  });
  await page.goto("/");
  await page.locator('[data-square="e2"]').click();
  await page.locator('[data-square="e4"]').click();
  await expect(page.locator("html")).toHaveAttribute("data-sound-count", "1");
  await expect(page.locator("html")).toHaveAttribute("data-sound-file", "/sounds/move-self.mp3");
  await page.getByRole("button", { name: "Engine settings" }).click();
  await page.getByLabel("Move sounds").uncheck();
  await page.getByRole("button", { name: "Close engine settings" }).click();
  await page.locator('[data-square="e7"]').click();
  await page.locator('[data-square="e5"]').click();
  await expect(page.locator("html")).toHaveAttribute("data-sound-count", "1");
  await page.reload();
  await page.getByRole("button", { name: "Engine settings" }).click();
  await expect(page.getByLabel("Move sounds")).not.toBeChecked();
  await page.getByLabel("Move sounds").check();
  await page.getByRole("button", { name: "Close engine settings" }).click();
  await page.locator('[data-square="e2"]').click();
  await page.locator('[data-square="e4"]').click();
  await expect(page.locator("html")).toHaveAttribute("data-sound-count", "1");
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("html")).toHaveAttribute("data-sound-count", "2");
});

test("capture sound follows en passant while reviewing forward and backward", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function () {
      document.documentElement.dataset.soundFile = new URL((this as HTMLAudioElement).src).pathname;
      return Promise.resolve();
    };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Analyze a Game", exact: true }).click();
  await page.getByLabel("Game notation").fill("1. e4 a6 2. e5 d5 3. exd6 *");
  await page.getByRole("button", { name: "Analyze game", exact: true }).click();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight");
  await expect(page.locator("html")).toHaveAttribute("data-sound-file", "/sounds/move-self.mp3");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("html")).toHaveAttribute("data-sound-file", "/sounds/capture.mp3");
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("html")).toHaveAttribute("data-sound-file", "/sounds/capture.mp3");
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("html")).toHaveAttribute("data-sound-file", "/sounds/move-self.mp3");
});

test("review graph shows hover scores and quality counts remain available during navigation", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Analyze a Game", exact: true }).click();
  await page.getByLabel("Game notation").fill('[White "Alice"]\n[Black "Bob"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 1-0');
  await page.getByRole("button", { name: "Analyze game", exact: true }).click();
  await expect(page.locator(".review-progress")).toHaveText("Review complete", { timeout: 30000 });
  if (testInfo.project.name === "desktop") {
    for (const viewport of [{ width: 1920, height: 960 }, { width: 1366, height: 768 }]) {
      await page.setViewportSize(viewport);
      const board = await page.locator(".board-frame").boundingBox();
      expect(board!.width).toBeGreaterThan(viewport.height * 0.75);
      expect(Math.abs(board!.height - board!.width)).toBeLessThan(2);
      const panel = await page.locator(".context-card").boundingBox();
      const list = await page.locator(".move-history ol").boundingBox();
      expect(list!.y + list!.height).toBeLessThanOrEqual(panel!.y + panel!.height);
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(viewport.height + 1);
    }
  }
  await page.getByRole("button", { name: "Review position 2", exact: true }).hover();
  await expect(page.getByRole("tooltip")).toContainText(/[+−]?\d+\.\d{2}/);
  await page.getByRole("button", { name: "Review position 2", exact: true }).click();
  await expect(page.getByRole("region", { name: "Selected move review" })).toContainText("e5 · Book");
  await expect(page.locator('[data-board-square="e5"] .board-quality-badge')).toHaveAttribute("data-quality", "Book");
  await page.getByRole("button", { name: "Review details" }).click();
  await expect(page.locator(".quality-table tbody tr")).toHaveCount(10);
  const bookCounts = page.locator(".quality-table tbody tr").filter({ has: page.getByRole("rowheader", { name: "Book", exact: true }) });
  await expect(bookCounts.locator("td")).toHaveText(["3", "3"]);
  const count = await page.locator(".quality-table td").allTextContents();
  expect(count.reduce((total, value) => total + Number(value), 0)).toBe(6);
  await expect(page.locator(".move-quality-badge")).toHaveCount(0);
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Review position 3", exact: true }).focus();
  await expect(page.getByRole("tooltip")).toContainText("Nf3");
  await page.screenshot({ path: testInfo.outputPath("review-quality.png"), fullPage: true });
});
