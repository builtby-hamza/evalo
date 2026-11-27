import { Chess, type Move } from "chess.js";
import type { Evaluation } from "./engine";
import { openingForMove } from "./opening-book";

export const quality = {
  Brilliant: { symbol: "!!", color: "#1baaa1" },
  Great: { symbol: "!", color: "#6798bd" },
  Best: { symbol: "★", color: "#78a941" },
  Excellent: { symbol: "👍", color: "#78a941" },
  Good: { symbol: "✓", color: "#8bac69" },
  Book: { symbol: "📖", color: "#c79773" },
  Inaccuracy: { symbol: "?!", color: "#eeb92d" },
  Mistake: { symbol: "?", color: "#ed9445" },
  Miss: { symbol: "×", color: "#ed7065" },
  Blunder: { symbol: "??", color: "#e34c40" },
} as const;
export type Quality = keyof typeof quality;
export type ReviewedMove = { ply: number; san: string; color: "w" | "b"; category: Quality; loss: number; reason: string; best?: string };
export const score = (value: Evaluation) => value.mate !== undefined ? (value.mate === 0 ? value.cp || 0 : Math.sign(value.mate) * (10000 - Math.min(100, Math.abs(value.mate)))) : value.cp || 0;
export function formatScore(value: Evaluation) {
  if (value.mate !== undefined) return value.mate === 0 ? "Mate" : `${value.mate < 0 ? "−" : "+"}M${Math.abs(value.mate)}`;
  const cp = value.cp || 0;
  return `${cp > 0 ? "+" : cp < 0 ? "−" : ""}${(Math.abs(cp) / 100).toFixed(2)}`;
}
const values: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export function bookAnnotation(move: Move) {
  const opening = openingForMove(move);
  if (!opening) return undefined;
  return {
    category: "Book" as const,
    san: move.san,
    color: move.color,
    reason: `${move.san} is a known opening move in this position (${opening}).`,
  };
}

// Evaalo heuristics, not Chess.com's proprietary move classifications.
export function classifyMove(move: Move, before: Evaluation, after: Evaluation): ReviewedMove {
  const direction = move.color === "w" ? 1 : -1;
  const beforeScore = score(before) * direction, afterScore = score(after) * direction;
  const loss = Math.max(0, beforeScore - afterScore);
  const uci = move.from + move.to + (move.promotion || "");
  const best = before.move === uci;
  const book = bookAnnotation(move);
  if (book) return { ...book, ply: 0, loss, best: before.move };
  let category: Quality;
  let reason: string;
  const lostMate = before.mate !== undefined && before.mate * direction > 0 && !(after.mate !== undefined && after.mate * direction > 0);
  if ((lostMate || beforeScore >= 150 && afterScore <= 50) && loss >= 150 && afterScore > -150) {
    category = "Miss"; reason = "Missed a chance to win or to force checkmate.";
  } else if (loss >= 250) {
    category = "Blunder"; reason = "This gives your opponent a much better position than they could have had.";
  } else if (loss >= 100) {
    category = "Mistake"; reason = "This makes the position harder to play. There was a stronger move available.";
  } else if (loss >= 75) {
    category = "Inaccuracy"; reason = "This gives your opponent an extra chance. Another move would have made the position a little easier to play.";
  } else if (best && loss <= 40) {
    category = "Best"; reason = "This is the strongest move the engine found.";
    const second = before.lines?.find((line) => line.rank === 2);
    if (second && beforeScore - score(second) * direction >= 150) {
      category = "Great"; reason = "You found an important move. The other choices would have made things much harder.";
    }
    // Only flag a sacrifice when the opponent's principal reply actually
    // accepts a non-pawn piece, and the evaluation remains non-losing.
    const reply = after.pv?.[0];
    if (reply && values[move.piece] >= 3 && !move.promotion && afterScore >= 0) {
      const chess = new Chess(move.after);
      try {
        const capture = chess.move({ from: reply.slice(0, 2), to: reply.slice(2, 4), promotion: reply[4] });
        if (capture.to === move.to && capture.captured === move.piece && values[move.piece] - (values[move.captured || ""] || 0) >= 2) {
          category = "Brilliant"; reason = "You offer a valuable piece, but the engine sees enough in return to make it worthwhile.";
        }
      } catch { /* A shallow or outdated principal variation is not sacrifice evidence. */ }
    }
  } else if (loss <= 40) {
    category = "Excellent"; reason = "A strong move, almost as good as the best choice.";
  } else {
    category = "Good"; reason = "A solid move, though there was a stronger choice.";
  }
  return { ply: 0, san: move.san, color: move.color, category, loss, reason, best: before.move };
}
