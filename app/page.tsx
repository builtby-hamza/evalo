"use client";

import dynamic from "next/dynamic";
import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { Chess, DEFAULT_POSITION, type Square } from "chess.js";
import type { PieceDropHandlerArgs } from "react-chessboard";
import { Icon, KnightMark } from "@/components/ui/icon";
import type { ImportedGame } from "@/lib/chess/import-game";
import { ImportPanel } from "@/components/analysis/import-panel";
import { evaloPieces } from "@/components/chess/pieces";
import { BoardArrows, type BoardArrow } from "@/components/chess/board-arrows";
import { useEngine } from "@/components/chess/use-engine";
import { useMoveSound } from "@/components/chess/use-move-sound";
import { endingReason, reviewAlternative } from "@/lib/chess/coach";
import { coachColors, reviewGuidance } from "@/lib/chess/visual-coach";
import { QualityBadge } from "@/components/chess/quality-badge";
import { quality } from "@/lib/chess/review";
import { ReviewCoach } from "@/components/chess/review-coach";
import { GameSummary, useGameReview } from "@/components/chess/game-summary";
import { EngineControls } from "@/components/chess/engine-controls";
import { EvaluationBar } from "@/components/chess/evaluation-bar";
import { ThemeToggle } from "@/components/ui/theme-toggle";

const Chessboard = dynamic(
  () => import("react-chessboard").then((module) => module.Chessboard),
  {
    ssr: false,
    loading: () => <div className="board-loading">Loading your board…</div>,
  },
);

type Mode = "home" | "import" | "puzzle";
type Variation = { forkPly: number; moves: string[] };
const emptyMoves: string[] = [];
const pieceNames: Record<string, string> = {
  P: "pawn",
  R: "rook",
  N: "knight",
  B: "bishop",
  Q: "queen",
  K: "king",
};

export default function Home() {
  const [mode, setMode] = useState<Mode>("home");
  const [imported, setImported] = useState<ImportedGame | null>(null);
  const [initialFen, setInitialFen] = useState(DEFAULT_POSITION);
  const [localMoves, setLocalMoves] = useState<string[]>([]);
  const [variations, setVariations] = useState<Variation[]>([]);
  const [activeVariation, setActiveVariation] = useState<number | null>(null);
  const variation = activeVariation === null ? null : variations[activeVariation];
  const mainMoves = imported?.moves ?? localMoves;
  const moves = variation?.moves ?? mainMoves;
  const [ply, setPly] = useState(0);
  const [orientation, setOrientation] = useState<"white" | "black">("white");
  const [selected, setSelected] = useState<Square | null>(null);
  const [focusedSquare, setFocusedSquare] = useState("e2");
  const [arrows, setArrows] = useState<BoardArrow[]>([]);
  const [markedSquares, setMarkedSquares] = useState<string[]>([]);
  const [drawingArrow, setDrawingArrow] = useState<BoardArrow | null>(null);
  const arrowGesture = useRef<BoardArrow | null>(null);
  const arrowPointerId = useRef<number | null>(null);
  const game = useMemo(() => {
    const chess = new Chess(initialFen);
    moves.slice(0, ply).forEach((move) => chess.move(move));
    return chess;
  }, [moves, ply, initialFen]);
  const matchupResult = !imported || imported.result === "*" ? ""
    : imported.result === "1-0" ? `${imported.white} defeated ${imported.black}`
    : imported.result === "0-1" ? `${imported.black} defeated ${imported.white}`
    : `${imported.white} and ${imported.black} drew`;
  const recordedEnd = !!imported && !variation && imported.result !== "*" && ply === mainMoves.length;
  const finished = game.isGameOver() || recordedEnd;
  const resultText = recordedEnd
    ? imported.result === "1-0" ? `${imported.white} wins · 1–0` : imported.result === "0-1" ? `${imported.black} wins · 0–1` : "Draw · ½–½"
    : game.isCheckmate() ? `${game.turn() === "w" ? "Black" : "White"} wins by checkmate` : "Draw";
  const engine = useEngine(game, finished);
  const sound = useMoveSound(initialFen, moves, ply);
  const [reviewedMoves, setReviewedMoves] = useState<string[] | null>(null);
  const mainReview = useGameReview({ initialFen, moves: mainMoves, kind: engine.kind, enabled: engine.enabled, active: !!imported || finished || reviewedMoves === mainMoves });
  const variationReview = useGameReview({ initialFen, moves: variation?.moves ?? emptyMoves, kind: engine.kind, enabled: engine.enabled, active: !!variation });
  const review = variation ? variationReview : mainReview;
  const moveReview = review.classifications[ply - 1];
  const reviewMode = !!imported || finished || reviewedMoves === moves;
  const selectionKey = `${review.key}:${ply}`;
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const playedMove = game.history({ verbose: true }).at(-1);
  const alternative = playedMove ? reviewAlternative(playedMove, review.points[ply - 1]) : null;
  const preview = previewKey === selectionKey && !!alternative && engine.enabled;
  const guidance = useMemo(() => reviewGuidance(playedMove, moveReview, review.points[ply - 1], review.points[ply], preview), [playedMove, moveReview, review.points, ply, preview]);
  const showCoachVisuals = reviewMode && engine.enabled && mode === "home" && !selected;
  const dangerSquares = new Set<string>(showCoachVisuals ? guidance.dangerSquares : []);
  const displayedGame = preview && alternative ? new Chess(alternative.fen) : game;
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setPreviewKey(null);
      setPly(current => Math.min(moves.length, current + 1));
    }, 1400);
    return () => clearInterval(timer);
  }, [playing, moves.length]);
  useEffect(() => { if (ply === moves.length) setPlaying(false); }, [ply, moves.length]);
  const notationList = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = notationList.current;
    const row = list?.querySelector('[aria-current="step"]')?.closest("li");
    if (!list || !row) return;
    const bounds = list.getBoundingClientRect();
    const selected = row.getBoundingClientRect();
    if (selected.bottom > bounds.bottom) list.scrollTop += selected.bottom - bounds.bottom;
    else if (selected.top < bounds.top) list.scrollTop += selected.top - bounds.top;
  }, [ply, moves]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      )
        return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest(
          'input, textarea, select, [contenteditable]:not([contenteditable="false"])',
        )
      )
        return;
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        return;
      }
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      setPreviewKey(null);
      setPlaying(false);
      setPly((current) =>
        Math.max(
          0,
          Math.min(
            moves.length,
            current + (event.key === "ArrowRight" ? 1 : -1),
          ),
        ),
      );
      setSelected(null);
      setArrows([]);
      setMarkedSquares([]);
      arrowGesture.current = null;
      arrowPointerId.current = null;
      setDrawingArrow(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [moves.length]);

  const turn = game.turn() === "w" ? "White" : "Black";
  const status = recordedEnd && !game.isGameOver() ? resultText : game.isCheckmate()
    ? `Checkmate · ${turn === "White" ? "Black" : "White"} wins`
    : game.isStalemate()
      ? "Draw by stalemate"
      : game.isDraw()
        ? "Game drawn"
        : `${turn} to move${game.isCheck() ? " · Check" : ""}`;
  const lastMove = preview && alternative ? alternative.move : playedMove;
  const squareStyles: Record<string, CSSProperties> = {};
  const legalTargets = new Set<string>();
  if (lastMove) {
    for (const square of [lastMove.from, lastMove.to])
      squareStyles[square] = { backgroundColor: "#c5d67a" };
  }
  for (const square of dangerSquares) {
    squareStyles[square] = { ...squareStyles[square], boxShadow: "inset 0 0 0 3px #b74339" };
  }
  if (selected) {
    squareStyles[selected] = { backgroundColor: "#d5dc80" };
    for (const move of game.moves({ square: selected, verbose: true })) {
      legalTargets.add(move.to);
      squareStyles[move.to] = {
        ...squareStyles[move.to],
        backgroundImage: game.get(move.to)
          ? "radial-gradient(circle, transparent 57%, #26332666 59%, #26332666 69%, transparent 71%)"
          : "radial-gradient(circle, #26332666 18%, transparent 20%)",
      };
    }
  }

  for (const square of markedSquares) {
    squareStyles[square] = {
      ...squareStyles[square],
      backgroundColor: "#e66b64",
    };
  }

  function navigate(nextPly: number) {
    setPreviewKey(null);
    setPlaying(false);
    setPly(nextPly);
    setSelected(null);
    clearArrows();
  }

  function navigateMain(nextPly: number) {
    setActiveVariation(null);
    navigate(nextPly);
  }

  function clearArrows() {
    setArrows([]);
    setMarkedSquares([]);
    cancelArrow();
  }

  function cancelArrow() {
    arrowGesture.current = null;
    arrowPointerId.current = null;
    setDrawingArrow(null);
  }

  function finishArrow(endSquare: string | null) {
    const gesture = arrowGesture.current;
    if (gesture && endSquare === gesture.startSquare) {
      setMarkedSquares((current) =>
        current.includes(endSquare)
          ? current.filter((square) => square !== endSquare)
          : [...current, endSquare],
      );
    } else if (gesture && endSquare) {
      const arrow = { startSquare: gesture.startSquare, endSquare };
      setArrows((current) =>
        current.some(
          (item) =>
            item.startSquare === arrow.startSquare &&
            item.endSquare === arrow.endSquare,
        )
          ? current.filter(
              (item) =>
                item.startSquare !== arrow.startSquare ||
                item.endSquare !== arrow.endSquare,
            )
          : [...current, arrow],
      );
    }
    cancelArrow();
  }

  function squareAtPointer(event: PointerEvent<HTMLDivElement>): Square | null {
    const frame = event.currentTarget;
    const bounds = frame.getBoundingClientRect();
    const x = event.clientX - bounds.left - frame.clientLeft;
    const y = event.clientY - bounds.top - frame.clientTop;
    if (x < 0 || y < 0 || x >= frame.clientWidth || y >= frame.clientHeight)
      return null;
    const column = Math.floor((x / frame.clientWidth) * 8);
    const row = Math.floor((y / frame.clientHeight) * 8);
    const file = orientation === "white" ? column : 7 - column;
    const rank = orientation === "white" ? 8 - row : row + 1;
    return `${String.fromCharCode(97 + file)}${rank}` as Square;
  }

  function startBoardPointer(event: PointerEvent<HTMLDivElement>) {
    const square = squareAtPointer(event);
    if (event.button === 2 && square) {
      // Capture the right button before the board's drag sensors see it.
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      arrowPointerId.current = event.pointerId;
      arrowGesture.current = { startSquare: square, endSquare: square };
      setDrawingArrow(arrowGesture.current);
      return;
    }
    if (event.button !== 0) return;
    clearArrows();
    const piece = square ? game.get(square) : undefined;
    if (piece && (piece.color !== game.turn() || game.isGameOver())) {
      // Stop the lift itself; move validation alone only rejects the later drop.
      event.preventDefault();
      event.stopPropagation();
    }
  }

  function moveBoardPointer(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerId !== arrowPointerId.current || !arrowGesture.current)
      return;
    event.preventDefault();
    event.stopPropagation();
    if (!(event.buttons & 2)) {
      cancelArrow();
      return;
    }
    const square = squareAtPointer(event);
    if (square && square !== arrowGesture.current.endSquare) {
      arrowGesture.current = { ...arrowGesture.current, endSquare: square };
      setDrawingArrow(arrowGesture.current);
    }
  }

  function endBoardPointer(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerId !== arrowPointerId.current || event.button !== 2)
      return;
    event.preventDefault();
    event.stopPropagation();
    finishArrow(squareAtPointer(event));
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function importGame(next: ImportedGame) {
    setImported(next);
    setInitialFen(next.initialFen);
    setVariations([]);
    setActiveVariation(null);
    navigate(0);
    setOrientation("white");
    setMode("home");
  }

  const moveOffset = (Number(initialFen.split(" ")[5]) - 1) * 2 + (initialFen.split(" ")[1] === "b" ? 1 : 0);
  const moveRows: { number: number; entries: { san: string; ply: number; black: boolean }[] }[] = [];
  mainMoves.forEach((san, index) => {
    const number = Math.floor((moveOffset + index) / 2) + 1;
    if (moveRows.at(-1)?.number !== number) moveRows.push({ number, entries: [] });
    moveRows.at(-1)!.entries.push({ san, ply: index + 1, black: (moveOffset + index) % 2 === 1 });
  });

  function player(color: "white" | "black") {
    const side = color === "white" ? "White" : "Black";
    return <>
      <span className={`player-avatar player-${color}`} aria-hidden="true">
        {imported ? Array.from(imported[color]).slice(0, 2).join("").toUpperCase() : <KnightMark />}
      </span>
      <div className="player-identity">
        <strong>{imported ? `${imported[color]}${imported[`${color}Elo`] ? ` (${imported[`${color}Elo`]})` : ""}` : side}</strong>
        {imported && <small className="player-color-label">{side}</small>}
      </div>
    </>;
  }

  function renderVariations(forkPly: number) {
    return variations.map((branch, index) => branch.forkPly === forkPly && (
      <li key={index} className="variation-row">
        <div className="variation-line" role="group" aria-label="Explored variation">
          {branch.moves.slice(forkPly).map((san, offset) => {
            const movePly = forkPly + offset + 1;
            const halfMove = moveOffset + movePly - 1;
            const number = Math.floor(halfMove / 2) + 1;
            const notation = `${number}${halfMove % 2 ? "…" : "."} ${san}`;
            return <button key={movePly}
              aria-label={notation}
              title={notation}
              aria-current={activeVariation === index && ply === movePly ? "step" : undefined}
              onClick={() => { setActiveVariation(index); navigate(movePly); }}>
              {san}
            </button>;
          })}
        </div>
      </li>
    ));
  }

  function makeMove(from: string, to: string) {
    if (finished || preview) return false;
    const nextGame = new Chess(initialFen);
    try {
      moves.slice(0, ply).forEach((san) => nextGame.move(san));
      const move = nextGame.move({ from, to, promotion: "q" });
      if (imported) {
        const onSharedPrefix = !variation || ply <= variation.forkPly;
        if (onSharedPrefix && move.san === mainMoves[ply]) {
          navigateMain(ply + 1);
          return true;
        }
        if (!variation || moves[ply] !== move.san) {
          const existing = variations.findIndex(branch =>
            branch.forkPly <= ply &&
            branch.moves[ply] === move.san &&
            moves.slice(0, ply).every((san, index) => branch.moves[index] === san)
          );
          if (existing >= 0) {
            setActiveVariation(existing);
          } else {
            const nextVariation = {
              forkPly: Math.min(variation?.forkPly ?? ply, ply),
              moves: [...moves.slice(0, ply), move.san],
            };
            if (variation && activeVariation !== null && ply === moves.length) {
              setVariations(current => current.map((branch, index) => index === activeVariation ? nextVariation : branch));
            } else {
              setVariations(current => [...current, nextVariation]);
              setActiveVariation(variations.length);
            }
          }
        }
      } else {
        const nextMoves = moves[ply] === move.san ? moves : [...moves.slice(0, ply), move.san];
        setLocalMoves(nextMoves);
        setReviewedMoves(nextGame.isGameOver() ? nextMoves : null);
      }
      navigate(ply + 1);
      return true;
    } catch {
      return false;
    }
  }

  function onPieceDrop({ sourceSquare, targetSquare }: PieceDropHandlerArgs) {
    return targetSquare ? makeMove(sourceSquare, targetSquare) : false;
  }

  function selectSquare(square: string) {
    if (finished || preview) return;
    if (selected === square) {
      setSelected(null);
      return;
    }
    if (selected && makeMove(selected, square)) return;
    const piece = game.get(square as Square);
    setSelected(piece?.color === game.turn() ? (square as Square) : null);
  }

  return (
    <>
      <a className="skip-link" href="#workspace">
        Skip to workspace
      </a>
      <header className="site-header">
        <div className="header-inner">
          <div className="brand">
            <KnightMark />
            <span>
              Evaalo<span className="brand-dot">.</span>
            </span>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main id="workspace" className="workspace" tabIndex={-1}>
        <h1 className="sr-only">Chess board</h1>
        <div className="workspace-grid">
          <section className="board-card" aria-label="Interactive chessboard">
            <div className="player-row">
              {player(orientation === "white" ? "black" : "white")}
            </div>
            <div className="board-with-eval">
              <EvaluationBar ended={finished && !preview} evaluation={preview ? review.points[ply - 1] : reviewMode ? review.points[ply] || engine.evaluation : engine.evaluation} orientation={orientation} enabled={engine.enabled} />
            <div
              className="board-frame"
              onContextMenu={(event) => event.preventDefault()}
              onDragStartCapture={(event) => event.preventDefault()}
              onPointerDownCapture={startBoardPointer}
              onPointerMoveCapture={moveBoardPointer}
              onPointerUpCapture={endBoardPointer}
              onPointerCancel={cancelArrow}
              onLostPointerCapture={(event) => {
                if (event.pointerId === arrowPointerId.current) cancelArrow();
              }}
            >
              <Chessboard
                options={{
                  id: "evalo-chessboard",
                  position: displayedGame.fen(),
                  pieces: evaloPieces,
                  boardOrientation: orientation,
                  onPieceDrop,
                  onSquareClick: ({ square }) => selectSquare(square),
                  onPieceDrag: ({ square }) => {
                    if (
                      square &&
                      game.get(square as Square)?.color === game.turn()
                    )
                      setSelected(square as Square);
                  },
                  allowDragging: !finished && !preview,
                  draggingPieceStyle: { transition: "none" },
                  canDragPiece: ({ piece }) =>
                    piece.pieceType[0] === game.turn(),
                  allowDrawingArrows: false,
                  darkSquareStyle: {
                    backgroundColor: "var(--board-dark, #769656)",
                  },
                  lightSquareStyle: {
                    backgroundColor: "var(--board-light, #eeeed2)",
                  },
                  darkSquareNotationStyle: {
                    color: "#f8faee",
                    fontSize: "12px",
                    fontWeight: 600,
                  },
                  lightSquareNotationStyle: {
                    color: "#42642c",
                    fontSize: "12px",
                    fontWeight: 600,
                  },
                  squareStyles,
                  squareRenderer: ({ square, piece, children }) => (
                    <div
                      className="keyboard-square"
                      style={squareStyles[square]}
                      data-board-square={square}
                      data-coach-danger={dangerSquares.has(square) || undefined}
                      data-legal-target={legalTargets.has(square) || undefined}
                      role="button"
                      tabIndex={focusedSquare === square ? 0 : -1}
                      aria-label={`${square}${piece ? `, ${piece.pieceType[0] === "w" ? "white" : "black"} ${pieceNames[piece.pieceType[1]]}` : ", empty"}${dangerSquares.has(square) ? ", threatened with capture or check" : ""}`}
                      aria-pressed={selected === square}
                      onFocus={() => setFocusedSquare(square)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          selectSquare(square);
                          return;
                        }
                        if (!event.shiftKey) return;
                        const offsets: Record<string, [number, number]> = {
                          ArrowUp: [0, 1],
                          ArrowDown: [0, -1],
                          ArrowLeft: [-1, 0],
                          ArrowRight: [1, 0],
                        };
                        const offset = offsets[event.key];
                        if (!offset) return;
                        event.preventDefault();
                        const direction = orientation === "white" ? 1 : -1;
                        const file =
                          square.charCodeAt(0) + offset[0] * direction;
                        const rank = Number(square[1]) + offset[1] * direction;
                        if (file < 97 || file > 104 || rank < 1 || rank > 8)
                          return;
                        const target = `${String.fromCharCode(file)}${rank}`;
                        event.currentTarget
                          .closest(".board-frame")
                          ?.querySelector<HTMLElement>(
                            `[data-board-square="${target}"]`,
                          )
                          ?.focus();
                      }}
                    >
                      {children}
                      {moveReview && lastMove?.to === square && <QualityBadge key={ply} className="board-quality-badge" category={preview ? "Best" : moveReview.category} decorative />}
                    </div>
                  ),
                }}
              />
              {!reviewMode && engine.suggestions.length > 0 && <BoardArrows arrows={engine.suggestions.map((line, index) => ({ startSquare: line.startSquare, endSquare: line.endSquare, rank: index + 1, scale: engine.lineCount === 1 ? 1 : 1.5 - index * 0.23 })).reverse()} preview={null} orientation={orientation} color="#318ce7" engine />}
              {showCoachVisuals && guidance.arrows.length > 0 && <BoardArrows arrows={guidance.arrows.slice(0, 1).map(arrow => ({ ...arrow, scale: 0.6, color: coachColors[arrow.kind] }))} preview={null} orientation={orientation} engine={preview} coach />}

              <BoardArrows
                arrows={arrows}
                preview={drawingArrow}
                orientation={orientation}
              />
            </div>
            </div>
            <div className="player-row bottom-player">
              {player(orientation)}
              <span className="turn-indicator" role="status">
                <span className="status-dot" />
                {preview ? `Best move · ${alternative?.move.san}` : status}
              </span>
            </div>
            <div className="board-toolbar">
              <button
                className="icon-button board-action"
                aria-label="Flip board"
                title="Flip board"
                onClick={() =>
                  setOrientation(orientation === "white" ? "black" : "white")
                }
              >
                <Icon name="flip" />
                <span>Flip board</span>
              </button>
              {(!reviewMode || mode !== "home") && <div className="move-navigation" aria-label="Move navigation">
                <button
                  className="icon-button"
                  aria-label="First move"
                  title="First move"
                  disabled={ply === 0}
                  onClick={() => navigate(0)}
                >
                  <Icon name="start" />
                </button>
                <button
                  className="icon-button"
                  aria-label="Previous move"
                  title="Previous move"
                  disabled={ply === 0}
                  onClick={() => navigate(ply - 1)}
                >
                  <Icon name="chevronLeft" />
                </button>
                <span className="move-count" aria-live="polite">
                  {ply}
                  <span> / {moves.length}</span>
                </span>
                <button
                  className="icon-button"
                  aria-label="Next move"
                  title="Next move"
                  disabled={ply === moves.length}
                  onClick={() => navigate(ply + 1)}
                >
                  <Icon name="chevronRight" />
                </button>
                <button
                  className="icon-button"
                  aria-label="Last move"
                  title="Last move"
                  disabled={ply === moves.length}
                  onClick={() => navigate(moves.length)}
                >
                  <Icon name="end" />
                </button>
              </div>}
              <button
                className="icon-button board-action"
                aria-label="Reset board"
                title="Reset board"
                disabled={moves.length === 0 && !imported}
                onClick={() => {
                  setImported(null);
                  setInitialFen(DEFAULT_POSITION);
                  setLocalMoves([]);
                  setVariations([]);
                  navigateMain(0);
                }}
              >
                <Icon name="reset" />
                <span>Reset</span>
              </button>
            </div>
          </section>

          <aside className={`context-card ${mode === "home" && reviewMode ? "review-workspace" : ""}`} aria-label="Game workspace">
            {mode === "home" && <div className="analysis-reader">
              <EngineControls engine={engine} sound={sound} reviewMode={reviewMode} />
              {reviewMode && <ReviewCoach key={selectionKey} move={playedMove} annotation={moveReview} guidance={guidance} before={review.points[ply - 1]} after={review.points[ply]} preview={preview}
                onPreview={() => { setPlaying(false); setSelected(null); clearArrows(); setPreviewKey(preview ? null : selectionKey); }}
                onNext={() => navigate(ply + 1)} atEnd={ply === moves.length} ending={finished ? `${resultText}. ${endingReason(game, recordedEnd ? imported?.termination : undefined)}` : undefined} enabled={engine.enabled} error={review.error} />}
            </div>}
            {mode === "home" && reviewMode ? null : mode === "home" ? (
              <div className="home-panel">
                <div className="home-actions">
                  <button
                    className="action-card action-primary"
                    onClick={() => setMode("import")}
                  >
                    <span className="action-icon">
                      <Icon name="chart" />
                    </span>
                    <span>
                      <strong>Analyze a Game</strong>
                    </span>
                    <Icon name="arrow" />
                  </button>
                  <button
                    className="action-card action-secondary puzzle-option"
                    aria-label="Solve a Puzzle"
                    aria-describedby="puzzle-availability"
                    onClick={() => setMode("puzzle")}
                  >
                    <span className="action-icon">
                      <Icon name="puzzle" />
                    </span>
                    <span>
                      <strong>Solve a Puzzle</strong>
                    </span>
                    <Icon name="arrow" />
                    <PuzzleAvailability />
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  className="text-button back-button"
                  onClick={() => setMode("home")}
                >
                  <Icon name="back" />
                  Back to workspace
                </button>
                <div className="mode-switch" aria-label="Workspace mode">
                  <button
                    aria-pressed={mode === "import"}
                    onClick={() => setMode("import")}
                  >
                    <Icon name="chart" />
                    Analyze a Game
                  </button>
                  <button
                    className="puzzle-option"
                    aria-label="Solve a Puzzle"
                    aria-describedby="puzzle-availability"
                    aria-pressed={mode === "puzzle"}
                    onClick={() => setMode("puzzle")}
                  >
                    <Icon name="puzzle" />
                    Solve a Puzzle
                    <PuzzleAvailability />
                  </button>
                </div>
                <div hidden={mode !== "import"}>
                  <ImportPanel onImport={importGame} />
                </div>
                {mode === "puzzle" && (
                  <section className="puzzle-panel">
                    <h2>Puzzles</h2>
                    <p className="panel-description">
                      Puzzles are not available yet.
                    </p>
                  </section>
                )}
              </>
            )}
            {mode === "home" && (mainMoves.length > 0 || variations.length > 0) && (
              <section className="move-history" aria-label="Move history">
                <div className="section-heading">
                  <h3>Moves</h3>
                  {variation && <button className="text-button" onClick={() => navigateMain(variation.forkPly)}>Return to original game</button>}
                  <span>{mainMoves.length} half-moves</span>
                </div>
                <p className="line-hint">
                  Select a move to revisit the position.
                </p>
                <ol ref={notationList}>
                  {renderVariations(0)}
                  {moveRows.map((row) => <Fragment key={row.entries[0].ply}><li>
                    <span className="move-number">{row.number}.</span>
                    {row.entries.map((move) => {
                      const annotation = mainReview.classifications[move.ply - 1];
                      return <button key={move.ply} style={{ gridColumn: move.black ? 3 : 2, color: annotation && annotation.category !== "Book" ? quality[annotation.category].color : undefined }} aria-current={ply === move.ply && (!variation || ply <= variation.forkPly) ? "step" : undefined} onClick={() => navigateMain(move.ply)}>
                        {move.san}{annotation && annotation.category !== "Book" && <QualityBadge className="move-quality-badge" category={annotation.category} />}
                      </button>;
                    })}
                  </li>{row.entries.map(move => renderVariations(move.ply))}</Fragment>)}
                </ol>
              </section>
            )}
            {mode === "home" && reviewMode && <>
              {variation && variationReview.error && <button className="text-button" onClick={variationReview.retry}>Retry variation review</button>}
              <GameSummary reason={!variation && finished ? endingReason(game, recordedEnd ? imported?.termination : undefined) : ""} initialFen={initialFen} review={mainReview} moves={mainMoves} enabled={engine.enabled} result={resultText} finished={!variation && finished} ply={variation ? Math.min(ply, variation.forkPly) : ply} white={imported?.white || "White"} black={imported?.black || "Black"} onNavigate={navigateMain} />
              <div className="review-navigation" aria-label="Move navigation">
                <button aria-label="First move" disabled={ply === 0} onClick={() => navigate(0)}><Icon name="start" /></button>
                <button aria-label="Previous move" disabled={ply === 0} onClick={() => navigate(ply - 1)}><Icon name="chevronLeft" /></button>
                <button aria-label={playing ? "Pause review" : "Play review"} disabled={moves.length === 0} onClick={() => { setPreviewKey(null); if (ply === moves.length) setPly(0); setPlaying(!playing); }}><span aria-hidden="true">{playing ? "Ⅱ" : "▶"}</span></button>
                <button aria-label="Next move" disabled={ply === moves.length} onClick={() => navigate(ply + 1)}><Icon name="chevronRight" /></button>
                <button aria-label="Last move" disabled={ply === moves.length} onClick={() => navigate(moves.length)}><Icon name="end" /></button>
              </div>
              <button className="text-button import-another" onClick={() => { setPlaying(false); setMode("import"); }}><Icon name="upload" />Import another game</button>
              <div className="review-footer"><span className="move-count">{ply} / {moves.length}</span>{imported && <span title={[imported.event, imported.date, imported.timeControl, matchupResult].filter(Boolean).join(" · ")}>{imported.white} vs {imported.black}</span>}</div>
            </>}
          </aside>
        </div>
      </main>
    </>
  );
}

function PuzzleAvailability() {
  return <>
    <span className="soon-bookmark" aria-hidden="true">Coming soon</span>
    <span className="soon-tooltip" id="puzzle-availability" role="tooltip">This feature is coming soon.</span>
  </>;
}
