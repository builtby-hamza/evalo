import { Chess, type Move, type Square } from "chess.js";
import { formatScore } from "./review";
import type { Evaluation } from "./engine";

export function endingReason(game: Chess, termination?: string) {
  if (game.isCheckmate()) return "Checkmate. The king is in check and has no legal escape.";
  if (game.isStalemate()) return "Stalemate. The player to move has no legal move and is not in check.";
  if (game.isInsufficientMaterial()) {
    const pieces = game.board().flat().filter(piece => piece && piece.type !== "k");
    if (pieces.length === 1 && pieces[0]?.type === "n") return "Neither player wins. Only the kings and one knight remain. A king and knight cannot checkmate a lone king.";
    return "Neither player wins. The remaining material cannot produce checkmate.";
  }
  if (game.isThreefoldRepetition()) return "Draw by repetition. The same position occurred three times with the same player to move and the same legal options.";
  if (game.isDrawByFiftyMoves()) return "Draw by the fifty-move rule. Both players made fifty moves without a pawn move or capture.";
  return termination && !/^(normal|unknown|\?)$/i.test(termination) ? termination : "The game record gives the result without specifying how the game ended.";
}

const names: Record<string, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

const centers: Square[] = ["d4", "e4", "d5", "e5"];
const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

// A pinned piece may attack geometrically without being able to make the capture.
export function moveAttackTargets(move: Move) {
  const after = new Chess(move.after);
  const before = new Chess(move.before);
  const fields = after.fen().split(" ");
  fields[1] = move.color;
  fields[3] = "-";
  const legalTargets = new Set(new Chess(fields.join(" ")).moves({ verbose: true })
    .filter(candidate => candidate.from === move.to && candidate.captured).map(candidate => candidate.to));
  return after.board().flat().filter(piece => piece !== null && piece.color !== move.color && piece.type !== "p" && piece.type !== "k"
    && legalTargets.has(piece.square) && !before.attackers(piece.square, move.color).includes(move.from))
    .map(piece => piece!).sort((a, b) => value[b.type] - value[a.type]);
}

function moveReason(line: Move[], evaluation: Evaluation) {
  const [move, reply, followUp] = line;
  const before = new Chess(move.before);
  const after = new Chess(move.after);
  const enemy = after.turn();
  const piece = names[move.piece];
  const pieces = after.board().flat().filter(p => p !== null);
  const replies = after.moves({ verbose: true });
  const recapture = reply?.captured && reply.to === move.to;
  if (after.isCheckmate()) return `${move.san} ends the game. The king has no way out of check.`;
  if (before.isCheck()) {
    const checker = before.attackers(before.findPiece({type: "k", color: move.color})[0], enemy)[0];
    if (checker === move.to || move.isEnPassant()) return `${move.san} gets the king out of check while taking the ${names[move.captured!]}.`;
    if (move.piece !== "k") return `${move.san} blocks the check from ${checker}, keeping the king in place.`;
    if (before.moves().length === 1) return `${move.san} is the only legal escape from check.`;
  }
  if (move.promotion) return `${move.san} turns a pawn into a ${names[move.promotion]}${after.isCheck() ? " with check, so the opponent must answer immediately" : ", adding material for the endgame"}.`;
  if (move.captured) {
    if (recapture) {
      const gain = value[move.captured] - value[move.piece];
      if (gain > 0) return `${move.san} trades a ${piece} for a more valuable ${names[move.captured]}. Even after ${reply.san}, that exchange favors ${move.color === "w" ? "White" : "Black"}.`;
    } else if (!replies.some(r => r.captured && r.to === move.to)) {
      return `${move.san} takes the ${names[move.captured]} without allowing an immediate recapture on ${move.to}.`;
    }
  }
  const attacker = before.attackers(move.from, enemy)
    .sort((a, b) => value[before.get(a)!.type] - value[before.get(b)!.type])[0];
  if (attacker && !after.isAttacked(move.to, enemy)) {
    const openFile = move.piece === "r" && !pieces.some(p => p.type === "p" && p.square[0] === move.to[0]);
    const fileAction = move.from[0] === move.to[0] ? "keeps" : "puts";
    return `The ${names[before.get(attacker)!.type]} on ${attacker} attacks the ${piece} on ${move.from}. ${move.san} takes it out of danger${openFile ? ` and ${fileAction} it on the open ${move.to[0]}-file` : ""}.`;
  }
  const targets = moveAttackTargets(move);
  if (after.isCheck() && targets.length) return `${move.san} checks the king and attacks the ${names[targets[0].type]} on ${targets[0].square} at the same time.`;
  if (after.isCheck() && replies.length === 1) return `${move.san} forces ${replies[0].san}, the only legal reply to the check.`;
  if (targets.length) {
    const threats = targets.slice(0, 2).map(p => `the ${names[p.type]} on ${p.square}`);
    return `${move.san} creates pressure on ${threats.join(" and ")}.`;
  }
  const defended = pieces.filter(p => p.color === move.color && p.type !== "k" && after.isAttacked(p.square, enemy)
    && after.attackers(p.square, move.color).includes(move.to)
    && !before.attackers(p.square, move.color).includes(move.from))
    .sort((a, b) => value[b.type] - value[a.type])[0];
  if (defended) return `${move.san} adds a defender to the ${names[defended.type]} on ${defended.square}, which is under attack.`;
  if (move.isKingsideCastle() || move.isQueensideCastle()) return `${move.san} gets the king away from the center and brings the rook closer to the central files in one turn.`;
  if (move.piece === "r" && move.from[0] !== move.to[0] && !pieces.some(p => p.type === "p" && p.square[0] === move.to[0])) {
    return `${move.san} claims the open ${move.to[0]}-file. No pawn on that file can block the rook’s reach.`;
  }
  const gained = centers.filter(square => after.attackers(square, move.color).includes(move.to)
    && !before.attackers(square, move.color).includes(move.from));
  if (gained.length) {
    const develops = ["n", "b"].includes(move.piece) && move.from[1] === (move.color === "w" ? "1" : "8");
    if (develops) return `${move.san} develops the ${piece} so it controls ${gained.join(" and ")} in the center.`;
    return `${move.san} gives the ${piece} control over ${gained.join(" and ")} in the center.`;
  }
  if (followUp?.captured || followUp?.san.includes("+") || followUp?.san.endsWith("#")) {
    const idea = followUp.san.endsWith("#") ? "deliver mate" : followUp.captured ? `take the ${names[followUp.captured]} on ${followUp.to}` : "give check";
    return `One idea behind ${move.san} appears after ${reply.san}. Then ${followUp.san} can ${idea}.`;
  }
  const sequence = reply ? `After ${move.san} and the reply ${reply.san}` : `After ${move.san}`;
  if (evaluation.mate !== undefined) {
    return `${sequence}, Stockfish sees a way for ${evaluation.mate > 0 ? "White" : "Black"} to force checkmate.`;
  }
  const cp = evaluation.cp ?? 0;
  if (Math.abs(cp) < 35) return `${sequence}, neither player has a clear advantage.`;
  return `${sequence}, Stockfish thinks ${cp > 0 ? "White" : "Black"} has the better position.`;
}

export function explainLine(fen: string, evaluation?: Evaluation | null) {
  if (!evaluation?.pv?.length) return "";
  const board = new Chess(fen);
  const line = [];
  for (const uci of evaluation.pv.slice(0, 4)) {
    try { line.push(board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })); } catch { break; }
  }
  const first = line[0];
  if (!first) return "";
  const alternative = evaluation.lines?.[1];
  let comparison = "";
  if (alternative?.move) {
    const uci = alternative.move;
    try {
      const other = new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      comparison = ` Stockfish scores ${first.san} at ${formatScore(evaluation)} and ${other.san} at ${formatScore(alternative)} from White’s perspective.`;
    } catch { /* A partial engine line can omit a legal alternative. */ }
  }
  const cp = evaluation.cp ?? 0;
  let assessment = "even";
  if (evaluation.mate !== undefined) assessment = evaluation.mate > 0 ? "White can force checkmate" : "Black can force checkmate";
  else if (cp !== 0) {
    const side = cp > 0 ? "White" : "Black";
    assessment = Math.abs(cp) < 35 ? `very slight edge for ${side}` : `favors ${side}`;
  }
  return `${moveReason(line, evaluation)}${comparison} Engine line: ${line.map(move => move.san).join(" ")} (${formatScore(evaluation)}, ${assessment}).`;
}

// Explain the move that was actually played, using its own continuation.
export function explainPlayedMove(move: Move, after?: Evaluation) {
  const line = [move];
  const board = new Chess(move.after);
  for (const uci of after?.pv?.slice(0, 2) || []) {
    try { line.push(board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })); }
    catch { break; }
  }
  return moveReason(line, after || { cp: 0, depth: 0, done: false });
}

export function reviewReply(move: Move, after?: Evaluation) {
  const uci = after?.pv?.[0];
  if (!uci) return null;
  try { return new Chess(move.after).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); }
  catch { return null; }
}

export function explainConsequence(move: Move, after: Evaluation | undefined, fallback: string) {
  const response = reviewReply(move, after);
  if (!response) return fallback;
  if (new Chess(response.after).isCheckmate()) return `The opponent can move their ${names[response.piece]} to ${response.to} and checkmate your king.`;
  if (response.captured) return `The opponent can take your ${names[response.captured]} on ${captureSquare(response)} with their ${names[response.piece]}.`;
  if (after?.mate && after.mate * (move.color === "w" ? 1 : -1) < 0) return `The opponent can force checkmate, starting by moving their ${names[response.piece]} to ${response.to}.`;
  return fallback;
}

// En passant captures the pawn beside the moving pawn, not on its landing square.
export function captureSquare(move: Move): Square {
  return move.isEnPassant() ? `${move.to[0]}${move.from[1]}` as Square : move.to;
}

export function plainMove(move: Move) {
  if (move.isKingsideCastle()) return "castling on the king’s side";
  if (move.isQueensideCastle()) return "castling on the queen’s side";
  if (move.promotion) return `moving the pawn to ${move.to} and promoting to a ${names[move.promotion]}`;
  return move.captured ? `taking the ${names[move.captured]} on ${captureSquare(move)} with the ${names[move.piece]}` : `moving the ${names[move.piece]} to ${move.to}`;
}

export function plainMoveIdea(move: Move, after?: Evaluation) {
  let reason = explainPlayedMove(move, after);
  const line = [move];
  const board = new Chess(move.after);
  for (const uci of after?.pv?.slice(0, 2) || []) {
    try { line.push(board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })); }
    catch { break; }
  }
  // Replace whole SAN tokens, leaving square names and ordinary words alone.
  reason = reason.replace(/\S+/g, token => {
    const match = line.find(item => token === item.san || token === `${item.san},` || token === `${item.san}.`);
    return match ? plainMove(match) + token.slice(match.san.length) : token;
  });
  return reason.charAt(0).toUpperCase() + reason.slice(1);
}

export function reviewAlternative(move: Move, before?: Evaluation) {
  if (!before?.move) return null;
  const board = new Chess(move.before);
  try {
    const uci = before.move;
    const best = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return { move: best, fen: board.fen(), same: best.san === move.san,
      reason: explainLine(move.before, before).split(" Engine line: ")[0].split(" Stockfish scores ")[0],
      continuation: explainLine(move.before, before).split(" Engine line: ")[1] || best.san };
  } catch { return null; }
}
