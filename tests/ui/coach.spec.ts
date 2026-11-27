import { expect, test } from "@playwright/test";
import { Chess } from "chess.js";
import { endingReason, explainLine, reviewAlternative } from "../../lib/chess/coach";
import { parseGame } from "../../lib/chess/import-game";

test("explains a lone-knight draw and preserves recorded endings", () => {
  const board = new Chess("8/8/6n1/2K5/5k2/8/8/8 w - - 0 55");
  expect(endingReason(board)).toContain("A king and knight cannot checkmate");
  const imported = parseGame('[Termination "Black resigned"]\n\n1. e4 1-0');
  expect(endingReason(new Chess(), imported.termination)).toBe("Black resigned");
  expect(explainLine(new Chess().fen(), { cp: 32, depth: 14, done: true, pv: ["g1f3","g8f6"] })).toContain("develops the knight");
});

test("explains the attacked rook and the open file in the reviewed position", () => {
  const fen = "r1bq1rk1/pppp1ppp/3n1b2/4R3/3P4/8/PPP2PPP/RNBQ1BK1 w - - 0 10";
  const explanation = explainLine(fen, {
    cp: 10, depth: 25, done: true, pv: ["e5e1", "f8e8", "c2c3", "e8e1"],
  });
  expect(explanation).toContain("bishop on f6 attacks the rook on e5");
  expect(explanation).toContain("keeps it on the open e-file");
  expect(explanation).toContain("Re1 Re8 c3 Rxe1");
});

test("recorded ending appears before the completed graph and turning points navigate", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", {name:"Analyze a Game",exact:true}).click();
  await page.getByLabel("Game notation").fill('[White "Ada"]\n[Black "Sam"]\n[Result "1-0"]\n[Termination "Sam resigned"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 1-0');
  await page.getByRole("button",{name:"Analyze game",exact:true}).click();
  await expect(page.locator(".review-spinner")).toBeVisible();
  await expect(page.locator(".evaluation-graph")).toHaveCount(0);
  await page.getByRole("button",{name:"Last move",exact:true}).click();
  await expect(page.locator(".ending-reason")).toHaveText("Sam resigned");
  await expect(page.locator(".evaluation-graph")).toBeVisible({timeout:20000});
  await page.getByRole("button", { name: "Review details" }).click();
  const swing = page.locator(".turning-moves button").first();
  const notation = await swing.locator("strong").innerText();
  await swing.click();
  await expect(page.locator('.move-history [aria-current="step"]')).toContainText(notation.split(" ").at(-1)!);
});

test("best alternatives use the position before the selected move, including Black and promotion", () => {
  const board = new Chess();
  board.move("f3");
  const black = board.move("e5");
  const candidate = reviewAlternative(black, { move: "d7d5", pv: ["d7d5", "e2e4"], cp: -40, depth: 14, done: true });
  expect(candidate?.move.san).toBe("d5");
  expect(new Chess(candidate!.fen).get("e7")?.type).toBe("p");
  expect(new Chess(candidate!.fen).get("d5")?.color).toBe("b");
  const promotion = new Chess("7k/P7/8/8/8/8/8/7K w - - 0 1").move("a8=N");
  expect(reviewAlternative(promotion, { move: "a7a8q", pv: ["a7a8q"], cp: 900, depth: 14, done: true })?.move.san).toBe("a8=Q+");
});
