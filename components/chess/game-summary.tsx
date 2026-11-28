"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Chess, type Move } from "chess.js";
import { QualityBadge } from "./quality-badge";
import { bookAnnotation, classifyMove, formatScore, quality, score } from "@/lib/chess/review";
import { downloadEngine, LocalEngine, type EngineKind, type Evaluation } from "@/lib/chess/engine";

const emptyPoints: Evaluation[] = [];
const reviews = new Map<string, Evaluation[]>();

export function useGameReview({ initialFen, moves, kind, enabled, active }: {
  initialFen: string; moves: string[]; kind: EngineKind; enabled: boolean; active: boolean;
}) {
  const key = JSON.stringify(["review-v2", initialFen, moves, kind]);
  const [snapshot, setSnapshot] = useState<{ key: string; points: Evaluation[]; completed: number }>({ key: "", points: [], completed: 0 });
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const points = snapshot.key === key ? snapshot.points : emptyPoints;
  const positions = useMemo(() => {
    const chess = new Chess(initialFen);
    const uci: string[] = [];
    const position = (played?: Move) => ({ played, moves: uci.join(" "), white: chess.turn() === "w", mate: chess.isCheckmate(), draw: chess.isDraw(), legal: chess.moves().length });
    const list = [position()];
    for (const san of moves) {
      const move = chess.move(san);
      uci.push(move.from + move.to + (move.promotion || ""));
      list.push(position(move));
    }
    return list;
  }, [initialFen, moves]);

  useEffect(() => {
    const abort = new AbortController();
    let worker: LocalEngine | undefined;
    async function review() {
      setError("");
      const saved = [...(reviews.get(key) || [])];
      setSnapshot({ key, completed: saved.length, points: saved.length === positions.length ? [...saved] : [] });
      if (!active || !enabled || saved.length === positions.length) return;
      try {
        const asset = await downloadEngine(kind, abort.signal, () => {});
        if (abort.signal.aborted) return;
        function next() {
          if (abort.signal.aborted) return;
          const index = saved.length;
          if (index >= positions.length) { worker?.dispose(); return; }
          const position = positions[index];
          function record(value: Evaluation) {
            if (abort.signal.aborted || !value.done) return;
            saved.push(value);
            if (reviews.size >= 8 && !reviews.has(key)) reviews.delete(reviews.keys().next().value!);
            reviews.set(key, saved);
            setSnapshot({ key, completed: saved.length, points: saved.length === positions.length ? [...saved] : emptyPoints });
            next();
          }
          if (position.mate || position.draw) {
            record({ cp: position.mate ? (position.white ? -10000 : 10000) : 0, ...(position.mate ? { mate: 0 } : {}), depth: 0, done: true });
          } else worker?.analyze({ key: `${key}:${index}`, initialFen, moves: position.moves, white: position.white, movetime: 250, multiPV: Math.min(2, position.legal), report: record });
        }
        worker = new LocalEngine(asset.script, asset.binary, next, (message) => { if (!abort.signal.aborted) setError(message); });
      } catch (cause) { if (!abort.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not build the graph."); }
    }
    void review();
    return () => { abort.abort(); worker?.dispose(); };
  }, [key, positions, kind, initialFen, enabled, active, retry]);

  const classifications = useMemo(() => {
    return positions.slice(1).map((position, index) => {
      const move = position.played;
      if (!move) return undefined;
      if (!points[index + 1]) return bookAnnotation(move);
      return { ...classifyMove(move, points[index], points[index + 1]), ply: index + 1 };
    });
  }, [positions, points]);
  return { key, completed: snapshot.key === key ? snapshot.completed : 0, points, classifications, total: positions.length, error, retry: () => setRetry((value) => value + 1) };
}

export function GameSummary({ review, moves, enabled, result, reason, initialFen, finished, ply, white, black, onNavigate }: {
  reason: string; initialFen: string; review: ReturnType<typeof useGameReview>; moves: string[]; enabled: boolean; result: string; finished: boolean; ply: number; white: string; black: string; onNavigate: (ply: number) => void;
}) {
  const details = useRef<HTMLDialogElement>(null);
  const { points, classifications, error, total } = review;
  const [hover, setHover] = useState<{ key: string; index: number } | null>(null);
  const hovered = hover?.key === review.key ? hover.index : null;
  const offset = (Number(initialFen.split(" ")[5]) - 1) * 2 + Number(initialFen.split(" ")[1] === "b");
  const notation = (i: number) => i ? `${Math.floor((offset + i - 1) / 2) + 1}${(offset + i - 1) % 2 ? "..." : "."} ${moves[i - 1]}` : "Start";
  const swings = points.slice(1).map((point, index) => ({ i: index + 1, change: score(point) - score(points[index]) }));
  const turns = [swings.filter(s => s.change > 0).sort((a,b) => b.change-a.change)[0], swings.filter(s => s.change < 0).sort((a,b) => a.change-b.change)[0]].filter(Boolean);
  // Keep one forced mate from flattening every earlier change in advantage.
  const magnitudes = points.map(point => Math.abs(score(point))).sort((a, b) => a - b);
  const scale = Math.max(100, Math.min(500, magnitudes[Math.floor(magnitudes.length * 0.85)] || 100));
  const y = (value: Evaluation) => 70 - Math.tanh(score(value) / scale) * 65;
  const x = (index: number) => 12 + index / Math.max(1, moves.length) * 336;
  const selected = hovered !== null ? hovered : Math.min(ply, points.length - 1);
  const nearest = (event: React.PointerEvent<SVGSVGElement> | React.MouseEvent<SVGSVGElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(points.length - 1, Math.round(((event.clientX - bounds.left) / bounds.width * 360 - 12) / 336 * moves.length)));
  };
  const path = points.map((point, index) => `${x(index)},${y(point)}`).join(" ");
  return <section className="game-summary" aria-label={finished ? "Game result" : "Game review"}>
    <h2 className={finished ? "result-title" : "sr-only"}>{finished ? result : "Game review"}</h2>
    {reason && <p className="ending-reason">{reason}</p>}

    <p className={points.length === total ? "review-progress sr-only" : "review-progress"} role="status">{enabled && !error && points.length !== total && <svg className="review-spinner" viewBox="0 0 24 24" aria-hidden="true">
      <g fill="none" strokeWidth="3">
        <circle cx="12" cy="12" r="9" stroke="var(--border)" />
        <path d="M12 3a9 9 0 0 1 9 9" stroke="currentColor" strokeLinecap="round">
          <animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="0.9s" repeatCount="indefinite" />
        </path>
      </g>
    </svg>}{error ? "Review interrupted" : points.length === total ? "Review complete" : !enabled ? "Enable the engine to build the graph" : `Building evaluation graph… ${review.completed}/${total}`}</p>
    {points.length === total && <>
    <div className="graph-container">
    <svg preserveAspectRatio="none" viewBox="0 0 360 150" className="evaluation-graph" role="img" aria-label="Game evaluation graph. Above the center favors White; below favors Black."
      onPointerMove={(event) => { if (points.length) setHover({ key: review.key, index: nearest(event) }); }} onPointerLeave={() => setHover(null)}
      onClick={(event) => { if (points.length) onNavigate(nearest(event)); }}>
      <rect width="360" height="150" fill="#484d48" />
      {points.length > 0 && <polygon points={`12,150 ${path} ${x(points.length - 1)},150`} fill="#fafaf5" />}
      <path d="M0 70H360" stroke="#929992" strokeWidth="1" />
      <polyline points={path} fill="none" stroke="#87957e" strokeWidth="1.5" />
      {selected >= 0 && points[selected] && <path d={`M${x(selected)} 0V150`} stroke="#cda754" strokeWidth="1.5" strokeDasharray="3 2" />}
      {points.map((point, index) => <circle key={index} cx={x(index)} cy={y(point)} r={index === selected ? 4.5 : Math.min(3, Math.max(1, 140 / points.length))} fill={index ? quality[classifications[index - 1]?.category || "Good"].color : "#a4aaa0"} role="button" tabIndex={0} aria-label={`Review position ${index}`} onFocus={() => setHover({ key: review.key, index })} onBlur={() => setHover(null)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onNavigate(index); } }}><title>{`Position ${index}: ${formatScore(point)}`}</title></circle>)}
    </svg>
    {hovered !== null && points[hovered] && <div className="graph-tooltip" role="tooltip" style={{ left: `${Math.max(18, Math.min(82, x(hovered) / 360 * 100))}%` }}><strong>{formatScore(points[hovered])}</strong><span>{hovered ? `${notation(hovered)} · ${classifications[hovered - 1]?.category || "Evaluating"}` : "Starting position"}</span></div>}
    </div>
    <p className="graph-caption sr-only">↑ White ahead · ↓ Black ahead · Select a move to review.</p>
    <button type="button" className="text-button mt-2" aria-haspopup="dialog" onClick={() => details.current?.showModal()}>Review details</button>
    <dialog ref={details} className="engine-dialog" aria-label="Review details" onKeyDown={(event) => event.stopPropagation()}>
    <div className="flex items-center justify-between"><h2>Review details</h2><button type="button" className="text-button" onClick={() => details.current?.close()}>Close</button></div>
    {turns.length > 0 && <h3>Largest evaluation swings</h3>}
    <div className="turning-moves my-1! [&_button]:py-1!">{turns.map(({i, change}) => <button key={i} onClick={() => { details.current?.close(); onNavigate(i); }}><strong>{notation(i)}</strong> {change > 0 ? "↑ White" : "↓ Black"} · {formatScore(points[i-1])} → {formatScore(points[i])}</button>)}</div>
    <table className="quality-table"><caption>Move quality · {classifications.length}/{moves.length} reviewed</caption><thead><tr><th>Move</th><th title={white}>{white}</th><th title={black}>{black}</th></tr></thead><tbody>{(Object.keys(quality) as (keyof typeof quality)[]).map((category) => <tr key={category}><th><QualityBadge category={category} decorative /> {category}</th>{(["w", "b"] as const).map((color) => <td key={color}>{classifications.filter((move) => move?.category === category && move.color === color).length}</td>)}</tr>)}</tbody></table>
    <p className="graph-caption">Evaalo estimates from local Stockfish analysis. Labels may change with deeper analysis and differ from Chess.com.</p>
    </dialog>
    </>}
    {error && <p className="engine-error">{error} <button className="text-button" onClick={review.retry}>Retry review</button></p>}
  </section>;
}
