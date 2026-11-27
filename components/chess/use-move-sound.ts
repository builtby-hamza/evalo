"use client";

import { Chess } from "chess.js";
import { useEffect, useRef, useState } from "react";

export function useMoveSound(initialFen: string, moves: string[], ply: number) {
  const [enabled, setEnabled] = useState(true);
  const allowed = useRef(true);
  const sounds = useRef<{ move: HTMLAudioElement; capture: HTMLAudioElement } | null>(null);
  const previous = useRef({ initialFen, moves, ply });

  useEffect(() => {
    try {
      allowed.current = localStorage.getItem("evalo-sound") !== "off";
      setEnabled(allowed.current);
    } catch {}
    const move = new Audio("/sounds/move-self.mp3");
    const capture = new Audio("/sounds/capture.mp3");
    move.preload = "auto";
    capture.preload = "auto";
    sounds.current = { move, capture };
    return () => {
      move.pause();
      capture.pause();
      sounds.current = null;
    };
  }, []);

  useEffect(() => {
    const before = previous.current;
    previous.current = { initialFen, moves, ply };
    if (!allowed.current || !sounds.current || before.initialFen !== initialFen || Math.abs(ply - before.ply) !== 1) return;

    const moveIndex = Math.min(ply, before.ply);
    if (!moves.slice(0, moveIndex).every((move, index) => before.moves[index] === move)) return;
    if (ply < before.ply && moves[moveIndex] !== before.moves[moveIndex]) return;
    const notation = moves[moveIndex];
    if (!notation) return;

    const game = new Chess(initialFen);
    for (const move of moves.slice(0, moveIndex)) game.move(move);
    const played = game.move(notation);
    const sound = played.captured ? sounds.current.capture : sounds.current.move;
    sound.currentTime = 0;
    void sound.play().catch(() => {});
  }, [initialFen, moves, ply]);

  const toggle = (value: boolean) => {
    allowed.current = value;
    setEnabled(value);
    try { localStorage.setItem("evalo-sound", value ? "on" : "off"); } catch {}
    if (!value && sounds.current) {
      sounds.current.move.pause();
      sounds.current.capture.pause();
    }
  };

  return { enabled, toggle };
}
