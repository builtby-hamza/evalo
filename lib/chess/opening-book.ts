import { Chess, type Move } from "chess.js";

// Only the continuation earns this name. For example, 1.e4 is a King's Pawn
// Opening until Black's reply identifies a more specific opening.
const lines: [name: string, setup: string, continuation: string][] = [
  ["King's Pawn Opening", "", "e4"],
  ["Queen's Pawn Opening", "", "d4"],
  ["English Opening", "", "c4"],
  ["Zukertort Opening", "", "Nf3"],
  ["Bird's Opening", "", "f4"],
  ["Larsen's Opening", "", "b3"],
  ["Open Game", "e4", "e5 Nf3 Nc6"],
  ["Italian Game", "e4 e5 Nf3 Nc6", "Bc4 Bc5 c3 Nf6 d4 exd4 cxd4"],
  ["Two Knights Defense", "e4 e5 Nf3 Nc6 Bc4", "Nf6 Ng5 d5 exd5 Na5"],
  ["Ruy Lopez", "e4 e5 Nf3 Nc6", "Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3"],
  ["Berlin Defense", "e4 e5 Nf3 Nc6 Bb5", "Nf6 O-O Nxe4 d4 Nd6 Bxc6"],
  ["Scotch Game", "e4 e5 Nf3 Nc6", "d4 exd4 Nxd4"],
  ["Three Knights Opening", "e4 e5 Nf3 Nc6", "Nc3"],
  ["Four Knights Game", "e4 e5 Nf3 Nc6 Nc3", "Nf6 Bb5"],
  ["Petrov's Defense", "e4 e5 Nf3", "Nf6 Nxe5 d6 Nf3 Nxe4"],
  ["Philidor Defense", "e4 e5 Nf3", "d6 d4"],
  ["Vienna Game", "e4 e5", "Nc3 Nf6"],
  ["Bishop's Opening", "e4 e5", "Bc4 Nf6"],
  ["King's Gambit", "e4 e5", "f4 exf4 Nf3"],
  ["Sicilian Defense", "e4", "c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3"],
  ["Sicilian Defense", "e4 c5 Nf3", "Nc6 d4 cxd4 Nxd4"],
  ["Sicilian Defense", "e4 c5 Nf3", "e6 d4 cxd4 Nxd4"],
  ["Najdorf Variation", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3", "a6"],
  ["Dragon Variation", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3", "g6"],
  ["French Defense", "e4", "e6 d4 d5"],
  ["French Defense", "e4 e6 d4 d5", "e5 c5 c3 Nc6"],
  ["French Defense", "e4 e6 d4 d5", "Nc3 Bb4"],
  ["Caro-Kann Defense", "e4", "c6 d4 d5"],
  ["Caro-Kann Defense", "e4 c6 d4 d5", "e5 Bf5"],
  ["Caro-Kann Defense", "e4 c6 d4 d5", "Nc3 dxe4 Nxe4"],
  ["Scandinavian Defense", "e4", "d5 exd5 Qxd5 Nc3 Qa5"],
  ["King's Pawn Opening", "e4", "d6 d4 Nf6 Nc3"],
  ["Pirc Defense", "e4 d6 d4 Nf6 Nc3", "g6"],
  ["Modern Defense", "e4", "g6 d4 Bg7"],
  ["Alekhine's Defense", "e4", "Nf6 e5 Nd5"],
  ["Queen's Pawn Game", "d4", "d5 Nf3 Nf6"],
  ["Queen's Gambit", "d4 d5", "c4"],
  ["Queen's Gambit Declined", "d4 d5 c4", "e6 Nc3 Nf6 Bg5 Be7"],
  ["Queen's Gambit Accepted", "d4 d5 c4", "dxc4 Nf3 Nf6"],
  ["Slav Defense", "d4 d5 c4", "c6 Nf3 Nf6 Nc3"],
  ["London System", "d4 d5", "Bf4 Nf6 e3"],
  ["London System", "d4 d5 Nf3 Nf6", "Bf4 e6 e3"],
  ["Indian Game", "d4", "Nf6 c4 e6 Nc3"],
  ["Nimzo-Indian Defense", "d4 Nf6 c4 e6 Nc3", "Bb4 e3 O-O"],
  ["Indian Game", "d4 Nf6 c4", "g6 Nc3"],
  ["King's Indian Defense", "d4 Nf6 c4 g6 Nc3", "Bg7 e4 d6 Nf3 O-O"],
  ["Grünfeld Defense", "d4 Nf6 c4 g6 Nc3", "d5 cxd5 Nxd5"],
  ["Dutch Defense", "d4", "f5"],
  ["English Opening", "c4", "e5 Nc3 Nf6"],
  ["English Opening", "c4", "c5 Nc3 Nc6"],
  ["Zukertort Opening", "Nf3", "d5"],
  ["Réti Opening", "Nf3 d5", "c4"],
];

function lookupKey(move: Move) {
  // Placement, side to move, castling rights and en-passant rights define
  // the legal position. Move counters may differ after a transposition.
  return move.before.split(" ", 4).join(" ") + " " + move.lan;
}

function buildOpeningBook() {
  const book = new Map<string, string>();
  for (const [name, setup, continuation] of lines) {
    const game = new Chess();
    if (setup) {
      for (const san of setup.split(" ")) game.move(san);
    }
    for (const san of continuation.split(" ")) {
      const move = game.move(san);
      book.set(lookupKey(move), name);
    }
  }
  return book;
}

let book: Map<string, string> | undefined;

export function openingForMove(move: Move): string | undefined {
  book ??= buildOpeningBook();
  return book.get(lookupKey(move));
}
