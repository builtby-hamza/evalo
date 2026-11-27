import { Chess, type Move, type Square } from "chess.js";
import type { Evaluation } from "./engine";
import type { Quality } from "./review";
import { captureSquare, explainConsequence, moveAttackTargets, plainMove, plainMoveIdea, reviewAlternative, reviewReply } from "./coach";

export type CoachArrow = {
  startSquare: string;
  endSquare: string;
  kind: "threat" | "move" | "idea";
  knight: boolean;
};
export type CoachGuidance = { summary: string; arrows: CoachArrow[]; dangerSquares: Square[] };
export const coachColors = { threat: "#e65b50", move: "#86b94b", idea: "#45b4df" };
const names = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

function moveArrow(move: Move, kind: CoachArrow["kind"]): CoachArrow {
  return { startSquare: move.from, endSquare: move.to, knight: move.piece === "n", kind };
}

// Only mark the concrete idea being explained, rather than every attacked square.
function moveIdea(move: Move, evaluation?: Evaluation): CoachGuidance {
  const board = new Chess(move.after);
  const result: CoachGuidance = { summary: plainMoveIdea(move, evaluation), arrows: [moveArrow(move, "move")], dangerSquares: [] };
  if (board.isGameOver()) return result;
  // A safe capture already has a clear visual: the move arrow itself.
  if (move.captured && !board.moves({ verbose: true }).some(reply => reply.captured && reply.to === move.to)) {
    result.summary = `This takes the ${names[move.captured]} on ${captureSquare(move)}. The opponent cannot immediately capture your ${names[move.promotion || move.piece]} in return.`;
    // A capture can also create a new threat, shown below when present.
  }
  const targets = moveAttackTargets(move);
  if (targets.length) {
    const visible = targets.slice(0, 2);
    result.summary = `${plainMove(move)}${board.isCheck() ? " checks the king and" : ""} attacks ${visible.map(piece => `the ${names[piece.type]} on ${piece.square}`).join(" and ")}.`;
    result.summary = result.summary[0].toUpperCase() + result.summary.slice(1);
    result.arrows.push(...visible.map(piece => ({ startSquare: move.to, endSquare: piece.square, kind: "idea" as const, knight: move.piece === "n" })));
    result.dangerSquares = visible.map(piece => piece.square);
  }
  return result;
}

export function reviewGuidance(move: Move | undefined, annotation: { category: Quality; reason: string } | undefined,
  before?: Evaluation, after?: Evaluation, preview = false): CoachGuidance {
  const empty: CoachGuidance = { summary: "", arrows: [], dangerSquares: [] };
  if (!move) return empty;
  const alternative = reviewAlternative(move, before);
  if (preview && alternative) {
    // The first PV move has already been applied in the best-move preview.
    return moveIdea(alternative.move, before ? { ...before, pv: before.pv?.slice(1) } : undefined);
  }
  if (!annotation) return empty;
  if (annotation.category === "Book") return { ...empty, summary: annotation.reason.replace(`${move.san} is`, "This is") };
  if (!["Blunder", "Mistake", "Inaccuracy", "Miss"].includes(annotation.category)) return moveIdea(move, after);

  const reply = reviewReply(move, after);
  const replyBoard = reply ? new Chess(reply.after) : null;
  const tacticalReply = reply && (reply.captured || replyBoard?.isCheck() || (after?.mate && after.mate * (move.color === "w" ? 1 : -1) < 0));
  const result: CoachGuidance = { ...empty, summary: explainConsequence(move, after, annotation.reason) };
  if (tacticalReply) {
    result.arrows = [moveArrow(reply, "threat")];
    if (reply.captured) result.dangerSquares = [captureSquare(reply)];
    else if (replyBoard?.isCheck()) result.dangerSquares = replyBoard.findPiece({ type: "k", color: move.color });
    if (!reply.captured && !replyBoard?.isCheckmate() && after?.mate === undefined) {
      result.summary = `The opponent can move their ${names[reply.piece]} to ${reply.to} with check, forcing you to protect your king.`;
    }
  }
  if (alternative && !alternative.same) {
    if (!tacticalReply && alternative.move.captured) {
      result.summary = `You missed a chance to take the ${names[alternative.move.captured]} on ${captureSquare(alternative.move)} with your ${names[alternative.move.piece]}.`;
    } else {
      result.summary += ` A better idea was ${plainMove(alternative.move)}.`;
    }
    // Show a missed opportunity only if its pieces still occupy the same squares
    // on the displayed board. Otherwise Best previews the correct earlier position.
    if (!tacticalReply) {
      const board = new Chess(move.after);
      const piece = board.get(alternative.move.from);
      const oldTarget = new Chess(move.before).get(alternative.move.to);
      const target = board.get(alternative.move.to);
      const fields = board.fen().split(" ");
      fields[1] = move.color;
      fields[3] = "-";
      const stillLegal = new Chess(fields.join(" ")).moves({ verbose: true }).some(candidate => candidate.from === alternative.move.from && candidate.to === alternative.move.to && candidate.promotion === alternative.move.promotion);
      if (stillLegal && piece?.type === alternative.move.piece && piece.color === move.color && target?.type === oldTarget?.type && target?.color === oldTarget?.color && !alternative.move.isEnPassant()) {
        result.arrows = [moveArrow(alternative.move, "move")];
        if (alternative.move.captured) result.dangerSquares = [captureSquare(alternative.move)];
      }
    }
  }
  return result;
}
