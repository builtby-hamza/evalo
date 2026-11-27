import { expect, test } from "@playwright/test";
import { parseInfo } from "../../lib/chess/engine";

const resignation = '[White "Alice"]\n[Black "Bob"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 1-0';

test("MultiPV retains rank, score and continuation", () => {
  expect(parseInfo("info depth 10 multipv 3 score cp -32 pv g8f6 b1c3", false)).toMatchObject({ rank: 3, cp: 32, pv: ["g8f6", "b1c3"] });
});

test("imported games have review controls and end at the recorded result", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Analyze a Game", exact: true }).click();
  await page.getByLabel("Game notation").fill(resignation);
  await page.getByRole("button", { name: "Analyze game", exact: true }).click();
  await expect(page.getByRole("button", { name: "Analyze a Game", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Solve a Puzzle", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Import another game" })).toBeVisible();
  await page.getByRole("button", { name: "Last move", exact: true }).click();
  await expect(page.locator(".engine-status")).toHaveText("Game over");
  await expect(page.locator('[data-engine-arrow]')).toHaveCount(0);
  await expect(page.locator(".turn-indicator")).toContainText("Alice wins");
  await expect(page.getByRole("region", { name: "Game result" })).toContainText("Alice wins · 1–0");
  await expect(page.locator(".review-progress")).toHaveText("Review complete", { timeout: 15000 });
  await expect(page.locator(".evaluation-graph circle")).toHaveCount(4);
  await page.screenshot({ path: testInfo.outputPath("completed-review.png"), fullPage: true });
  await page.getByRole("button", { name: "Review position 1", exact: true }).click();
  await expect(page.locator(".move-count")).toHaveText("1 / 3");
  await expect(page.getByRole("region", { name: "Game result" })).toHaveCount(0);
  await expect(page.locator(".engine-status")).toContainText("Ready · Depth", { timeout: 15000 });
  await expect(page.locator('[data-engine-arrow]')).toHaveCount(0);
  await page.getByRole("button", { name: "Last move", exact: true }).click();
  await expect(page.locator(".review-progress")).toHaveText("Review complete");
});

test("review stays fixed and Best previews the selected move without changing history", async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem("evalo-theme", "dark"));
  await page.goto("/");
  await page.getByRole("button", { name: "Analyze a Game", exact: true }).click();
  await page.getByLabel("Game notation").fill('1. f3 e5 2. g4 Qh4# 0-1');
  await page.getByRole("button", { name: "Analyze game", exact: true }).click();
  await expect(page.locator(".review-progress")).toHaveText("Review complete", { timeout: 30000 });
  await page.getByRole("button", { name: "Review position 3", exact: true }).click();
  const coach = page.getByRole("region", { name: "Selected move review" });
  await expect(coach).toContainText("g4");
  await expect(coach).toContainText("A better idea was");
  await expect(page.getByLabel("Suggested moves", { exact: true })).toHaveCount(0);
  await expect(page.locator('[data-engine-arrow]')).toHaveCount(0);
  const history = await page.locator(".move-history").textContent();
  const listBefore = await page.locator(".move-history ol").boundingBox();
  const graphBefore = await page.locator(".evaluation-graph").boundingBox();
  await coach.getByRole("button", { name: "Best", exact: true }).click();
  await expect(coach).toContainText("is best");
  await expect(page.locator('[data-engine-arrow]')).toHaveCount(1);
  await expect(page.locator('[data-board-square="g4"] [data-piece="wP"]')).toHaveCount(0);
  await expect(page.locator(".move-history")).toHaveText(history!);
  await coach.getByRole("button", { name: "Explain", exact: true }).click();
  await expect(coach).toContainText("Best continuation");
  expect((await page.locator(".move-history ol").boundingBox())!.y).toBe(listBefore!.y);
  expect((await page.locator(".evaluation-graph").boundingBox())!.y).toBe(graphBefore!.y);
  await coach.getByRole("button", { name: "Played", exact: true }).click();
  await expect(page.locator('[data-board-square="g4"] [data-piece="wP"]')).toBeVisible();
  await expect(page.locator('[data-engine-arrow]')).toHaveCount(0);
  await coach.getByRole("button", { name: "Best", exact: true }).click();
  await page.keyboard.press("ArrowLeft");
  await expect(coach.getByRole("button", { name: "Best", exact: true })).toHaveAttribute("aria-pressed", "false");
  await expect(coach).toContainText("e5");
  await expect(page.locator('[data-engine-arrow]')).toHaveCount(0);
  if (testInfo.project.name === "desktop") {
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(1051);
  }
  await page.screenshot({ path: testInfo.outputPath("stable-review.png"), fullPage: true });
  await page.getByRole("button", { name: "Play review", exact: true }).click();
  await expect(page.getByRole("button", { name: "Play review", exact: true })).toBeVisible({ timeout: 10000 });
  await expect(page.locator(".move-count")).toHaveText("4 / 4");
});

test("unfinished imported games retain suggestions at the end", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Analyze a Game", exact: true }).click();
  await page.getByLabel("Game notation").fill('1. e4 e5 *');
  await page.getByRole("button", { name: "Analyze game", exact: true }).click();
  await page.getByRole("button", { name: "Last move", exact: true }).click();
  await expect(page.locator(".engine-status")).toContainText("Ready · Depth", { timeout: 15000 });
  await expect(page.getByRole("region", { name: "Game result" })).toHaveCount(0);
});
