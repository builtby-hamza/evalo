import { useId } from "react";

export type BoardArrow = { startSquare: string; endSquare: string; scale?: number; rank?: number; color?: string; knight?: boolean; kind?: string };

export function BoardArrows({ arrows, preview, orientation, color = "#378331", engine = false, coach = false }: {
  color?: string;
  engine?: boolean;
  coach?: boolean;
  arrows: BoardArrow[];
  preview: BoardArrow | null;
  orientation: "white" | "black";
}) {
  const markerId = `board-arrow-${useId().replace(/:/g, "")}`;
  function center(square: string) {
    const file = square.charCodeAt(0) - 97;
    const rank = Number(square[1]) - 1;
    return orientation === "white"
      ? { x: file * 100 + 50, y: (7 - rank) * 100 + 50 }
      : { x: (7 - file) * 100 + 50, y: rank * 100 + 50 };
  }
  const visibleArrows = preview && preview.startSquare !== preview.endSquare
    ? [...arrows, preview]
    : arrows;

  return (
    <svg data-coach-arrows={coach || undefined} data-engine-arrow={engine || undefined} className="board-arrows" viewBox="0 0 800 800" aria-hidden="true">
      <defs>{visibleArrows.map((arrow, index) => { const scale = arrow.scale || 1; return <marker key={index} id={`${markerId}-${index}`} markerUnits="userSpaceOnUse" markerWidth={34 * scale} markerHeight={42 * scale} refX="0" refY={21 * scale} orient="auto" overflow="visible"><path d="M0 0 34 21 0 42Z" transform={`scale(${scale})`} fill={arrow.color || color} /></marker>; })}</defs>
      {visibleArrows.map((arrow, index) => {
        const start = center(arrow.startSquare);
        const end = center(arrow.endSquare);
        const knight = arrow.knight && [Math.abs(end.x - start.x), Math.abs(end.y - start.y)].sort((a, b) => a - b).join() === "100,200";
        const bend = knight ? (Math.abs(end.y - start.y) > Math.abs(end.x - start.x)
          ? { x: start.x, y: end.y } : { x: end.x, y: start.y }) : start;
        const distance = Math.hypot(end.x - bend.x, end.y - bend.y);
        if (!distance) return null;
        const shaftEnd = {
          x: end.x - (end.x - bend.x) / distance * 34 * (arrow.scale || 1),
          y: end.y - (end.y - bend.y) / distance * 34 * (arrow.scale || 1),
        };
        return <path key={`${arrow.startSquare}-${arrow.endSquare}-${index}`} data-kind={arrow.kind} data-rank={arrow.rank} data-arrow={`${arrow.startSquare}-${arrow.endSquare}`} d={`M${start.x} ${start.y}${knight ? ` L${bend.x} ${bend.y}` : ""} L${shaftEnd.x} ${shaftEnd.y}`} fill="none" stroke={arrow.color || color} strokeWidth={16 * (arrow.scale || 1)} strokeLinecap="round" strokeLinejoin="round" opacity={arrow === preview ? 0.5 : 0.7} markerEnd={`url(#${markerId}-${index})`} />;
      })}
    </svg>
  );
}
