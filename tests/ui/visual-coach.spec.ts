import { expect, test } from "@playwright/test";
import { Chess } from "chess.js";
import { reviewGuidance } from "../../lib/chess/visual-coach";
import { classifyMove } from "../../lib/chess/review";
import type { Evaluation } from "../../lib/chess/engine";

const position = "r1bqkb1r/ppppppp1/8/1B1n4/3P2nN/2P1P1B1/PP1N1PPP/R2Q1RK1 b kq - 0 11";
const evaluation = (move: string, cp: number, pv = [move]): Evaluation => ({ move, cp, pv, depth: 16, done: true });

test("the rook example explains and marks the knight capture, then the best move's rook threat", () => {
  const move = new Chess(position).move("Rh6");
  const before = evaluation("g4h2", 300, ["g4h2", "g3h2"]);
  const after = evaluation("d1g4", 787);
  const annotation = classifyMove(move, before, after);
  const played = reviewGuidance(move, annotation, before, after);
  expect(played.summary).toContain("take your knight on g4 with their queen");
  expect(played.summary).toContain("taking the pawn on h2 with the knight");
  expect(played.summary).not.toMatch(/Qxg4|Nxh2|pawns of engine/);
  expect(played.arrows).toEqual([{ startSquare: "d1", endSquare: "g4", kind: "threat", knight: false }]);
  expect(played.dangerSquares).toEqual(["g4"]);
  const best = reviewGuidance(move, annotation, before, after, true);
  expect(best.summary).toContain("attacks the rook on f1");
  expect(best.arrows).toEqual([
    { startSquare: "g4", endSquare: "h2", kind: "move", knight: true },
    { startSquare: "h2", endSquare: "f1", kind: "idea", knight: true },
  ]);
  expect(best.dangerSquares).toEqual(["f1"]);
});

test("a missed capture uses plain language and never draws from a piece's old square", () => {
  const board = new Chess(position);
  board.move("Rh6");
  const move = board.move("Ndf3");
  const before = evaluation("d1g4", 787);
  const after = evaluation("g4h2", 123);
  const annotation = classifyMove(move, before, after);
  // A quiet reply leaves the missed queen capture as the visual lesson.
  const quiet = evaluation("a7a6", 123);
  const guidance = reviewGuidance(move, annotation, before, quiet);
  expect(guidance.summary).toContain("missed a chance to take the knight on g4 with your queen");
  // The knight on f3 now blocks the queen's path: show this idea in Best instead.
  expect(guidance.arrows).toEqual([]);
  expect(reviewGuidance(move, annotation, before, quiet, true).arrows[0]).toMatchObject({ startSquare: "d1", endSquare: "g4" });
  board.undo();
  const pawnMove = board.move("a3");
  const openPath = reviewGuidance(pawnMove, annotation, before, quiet);
  expect(openPath.arrows[0]).toMatchObject({ startSquare: "d1", endSquare: "g4" });
  expect(openPath.dangerSquares).toEqual(["g4"]);
  // Flipping the turn to inspect a missed idea must clear en-passant rights.
  const doublePush = new Chess("4k3/8/8/8/3p4/8/4P3/R3K3 w - - 0 1").move("e4");
  expect(() => reviewGuidance(doublePush, annotation, evaluation("a1a8", 600), evaluation("e8f7", 100))).not.toThrow();
  const rook = new Chess("4k3/8/8/8/8/8/8/R3K3 w - - 0 1").move("Ra2");
  const other = reviewGuidance(rook, { category: "Mistake", reason: "There was a stronger move." }, evaluation("a1a8", 600), evaluation("e8f7", 300));
  expect(other.arrows).toEqual([]);
});

test("a pinned rook is not described or marked as able to capture sideways", () => {
  const move = new Chess("k3r3/8/8/8/8/7q/4R3/4K3 w - - 0 1").move("Re3");
  const guidance = reviewGuidance(move, { category: "Good", reason: "A solid move." }, undefined, evaluation("a8b8", -300));
  expect(guidance.dangerSquares).not.toContain("h3");
  expect(guidance.summary).not.toContain("queen on h3");
});

test("en passant highlights the captured pawn; stale engine lines and good sacrifices do not become danger warnings", () => {
  const board = new Chess();
  for (const san of ["e4", "a6", "e5"]) board.move(san);
  const move = board.move("d5");
  const annotation = { category: "Mistake" as const, reason: "There was a stronger choice." };
  const threat = reviewGuidance(move, annotation, undefined, evaluation("e5d6", 100));
  expect(threat.dangerSquares).toEqual(["d5"]);
  expect(threat.arrows[0]).toMatchObject({ startSquare: "e5", endSquare: "d6" });
  expect(threat.summary).toContain("pawn on d5");
  expect(reviewGuidance(move, annotation, undefined, evaluation("a1a8", 100)).dangerSquares).toEqual([]);
  const sacrifice = new Chess("5rk1/7p/8/8/8/3B4/8/6K1 w - - 0 1").move("Bxh7+");
  const good = reviewGuidance(sacrifice, { category: "Brilliant", reason: "A sound sacrifice." }, undefined, evaluation("g8h7", 100));
  expect(good.arrows.some(arrow => arrow.kind === "threat")).toBe(false);
  expect(good.dangerSquares).not.toContain("h7");
});

test("visual threats follow navigation, flip, Best preview and the engine switch", async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem("evalo-theme", "dark"));
  await page.goto("/");
  await page.getByRole("button", { name: "Analyze a Game", exact: true }).click();
  await page.getByLabel("Game notation").fill(`[SetUp "1"]\n[FEN "${position}"]\n\n11... Rh6 *`);
  await page.getByRole("button", { name: "Analyze game", exact: true }).click();
  await expect(page.locator(".review-progress")).toHaveText("Review complete", { timeout: 30000 });
  await page.getByRole("button", { name: "Last move", exact: true }).click();
  const coach = page.getByRole("region", { name: "Selected move review" });
  await expect(coach).toContainText("take your knight on g4 with their queen");
  await expect(coach).not.toContainText("pawns of engine evaluation");
  const danger = page.locator('[data-board-square="g4"]');
  await expect(danger).toHaveAttribute("data-coach-danger", "true");
  const arrow = page.locator('[data-coach-arrows] [data-arrow="d1-g4"]');
  await expect(arrow).toHaveAttribute("stroke", "#e65b50");
  const path = await arrow.getAttribute("d");
  const list = await page.locator(".move-history ol").boundingBox();
  await page.screenshot({ path: testInfo.outputPath("capture-threat.png"), fullPage: true, animations: "disabled" });
  await page.getByRole("button", { name: "Flip board", exact: true }).click();
  await expect(arrow).not.toHaveAttribute("d", path!);
  await expect(danger).toHaveAttribute("data-coach-danger", "true");
  await coach.getByRole("button", { name: "Best", exact: true }).click();
  await expect(arrow).toHaveCount(0);
  await expect(page.locator('[data-coach-arrows] [data-kind="move"]')).toHaveCount(1);
  expect((await page.locator(".move-history ol").boundingBox())!.y).toBe(list!.y);
  await page.screenshot({ path: testInfo.outputPath("best-move-idea.png"), fullPage: true, animations: "disabled" });
  await page.getByRole("checkbox", { name: "Engine", exact: true }).uncheck();
  await expect(page.locator('[data-coach-arrows]')).toHaveCount(0);
  await expect(page.locator('[data-coach-danger]')).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Engine", exact: true }).check();
  await page.getByRole("button", { name: "First move", exact: true }).click();
  await expect(page.locator('[data-coach-arrows]')).toHaveCount(0);
  await expect(page.locator('[data-coach-danger]')).toHaveCount(0);
});
