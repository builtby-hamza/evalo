"use client";

import { useState } from "react";
import type { Move } from "chess.js";
import type { Evaluation } from "@/lib/chess/engine";
import { reviewAlternative } from "@/lib/chess/coach";
import { formatScore, type Quality } from "@/lib/chess/review";
import { reviewGuidance, type CoachGuidance } from "@/lib/chess/visual-coach";
import { QualityBadge } from "./quality-badge";
import { Icon } from "@/components/ui/icon";

export function ReviewCoach({ move, annotation, before, after, preview, onPreview, onNext, atEnd, enabled, error, ending, guidance }: {
  guidance: CoachGuidance;
  move?: Move;
  annotation?: { category: Quality; reason: string };
  before?: Evaluation;
  after?: Evaluation;
  preview: boolean;
  onPreview: () => void;
  onNext: () => void;
  atEnd: boolean;
  enabled: boolean;
  error?: string;
  ending?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const alternative = move ? reviewAlternative(move, before) : null;
  const poorMove = annotation && ["Inaccuracy", "Mistake", "Miss", "Blunder"].includes(annotation.category);
  const category = preview ? "Best" : annotation?.category;
  const description = !move ? "Select a move or press Next to start reviewing your game."
    : guidance.summary ? guidance.summary
    : error ? "The review was interrupted. Retry the review below to analyze this move."
    : enabled ? "Analyzing this move and comparing it with the best continuation…"
    : "Enable the engine to review this move.";
  return <section className="review-coach" aria-label="Selected move review">
    <div className="review-coach-body" aria-live="polite" aria-atomic="true">
      <div className="coach-avatar" aria-hidden="true"><Icon name="user" /><span>COACH</span></div>
      <div className="review-bubble" tabIndex={0}>
        <div className="review-verdict">
          {category && <QualityBadge category={category} decorative />}
          <strong>{preview && alternative ? `${alternative.move.san} is best` : move ? `${move.san}${annotation ? ` · ${annotation.category}` : " · Reviewing"}` : "Let’s review your game"}</strong>
          {(preview ? before : after) && <span className="review-score" title="Evaluation from White’s perspective">{formatScore((preview ? before : after)!)}</span>}
        </div>
        <p>{description}</p>
        {ending && !preview && <p className="coach-ending">{ending}</p>}
        {expanded && move && <div className="review-explanation" id="move-explanation">
          {!poorMove && annotation && <p>{annotation.reason}</p>}
          {alternative && <>
            <p>{alternative.same ? `This was already the strongest move the engine found.` : reviewGuidance(move, annotation, before, after, true).summary}</p>
            {before && after && <p className="review-comparison">Played: {formatScore(after)} · Best: {formatScore(before)} <span>(White’s perspective)</span></p>}
            <p><span className="continuation-label">Best continuation</span>{alternative.continuation}</p>
          </>}
        </div>}
        {preview && <span className="preview-note">Best move preview · your game is unchanged</span>}
      </div>
    </div>
    <div className="coach-visual-key" aria-label="Board guide">
      <span className="guide-threat">Red: threat</span><span className="guide-move">Green: move</span><span className="guide-target">Outline: target</span>
      <span className="sr-only">Red squares mark pieces threatened with capture or a king in check. A threat does not mean the piece is definitely lost.</span>
    </div>
    <div className="review-actions">
      <button disabled={!annotation} aria-expanded={expanded} aria-controls="move-explanation" onClick={() => setExpanded(!expanded)}><Icon name="spark" />Explain</button>
      <button disabled={!alternative || !enabled} aria-pressed={preview} onClick={onPreview}><span aria-hidden="true">★</span>{preview ? "Played" : "Best"}</button>
      <button disabled={atEnd} onClick={onNext}><Icon name="chevronRight" />Next</button>
    </div>
  </section>;
}
