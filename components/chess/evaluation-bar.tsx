import type { Evaluation } from "@/lib/chess/engine";

export function EvaluationBar({ evaluation, orientation, enabled, ended = false }: { evaluation: Evaluation | null; orientation: "white" | "black"; enabled: boolean; ended?: boolean }) {
  const mate = evaluation?.mate;
  const cp = evaluation?.cp ?? 0;
  const favorsWhite = mate !== undefined && mate !== 0 ? mate > 0 : cp >= 0;
  const whiteShare = !evaluation ? 50 : mate !== undefined ? (mate === 0 ? (cp > 0 ? 100 : 0) : mate > 0 ? 100 : 0) : 100 / (1 + Math.exp(-cp / 250));
  const label = !enabled ? "Off" : !evaluation ? ended ? "End" : "…" : mate !== undefined ? (mate === 0 ? "Mate" : `${mate < 0 ? "−" : ""}M${Math.abs(mate)}`) : `${cp > 0 ? "+" : ""}${(cp / 100).toFixed(1)}`;
  return <div className="evaluation-bar" role="img" aria-label={`Evaluation from White's perspective: ${label}`} data-orientation={orientation} title="Positive scores favor White; negative scores favor Black.">
    <div className="evaluation-white" style={{ height: `${whiteShare}%`, [orientation === "white" ? "bottom" : "top"]: 0 }} />
    <div className="evaluation-midline" />
    <span className={`evaluation-label ${favorsWhite ? "favors-white" : "favors-black"}`} style={{ top: favorsWhite === (orientation === "white") ? "auto" : "5px", bottom: favorsWhite === (orientation === "white") ? "5px" : "auto" }}>{label}</span>
  </div>;
}
