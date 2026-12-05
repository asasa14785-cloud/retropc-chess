import { useCallback, useMemo, useRef, useState } from "react";
import { Chess, type Move, type PieceSymbol, type Square } from "chess.js";
import type { PieceKind, Side } from "../chess/coords";

export interface PieceRecord {
  id: string;
  type: PieceKind;
  color: Side;
  square: string;
  alive: boolean;
}

export interface LastMove {
  from: string;
  to: string;
  san: string;
  flags: string;
  captured: boolean;
}

export type Outcome =
  | "playing"
  | "checkmate"
  | "stalemate"
  | "repetition"
  | "insufficient"
  | "fifty"
  | "resign"
  | "timeout";

interface Snapshot {
  registry: PieceRecord[];
  lastMove: LastMove | null;
}

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

function initialRegistry(): PieceRecord[] {
  const back: PieceKind[] = ["r", "n", "b", "q", "k", "b", "n", "r"];
  const out: PieceRecord[] = [];
  let i = 0;
  for (const color of ["w", "b"] as Side[]) {
    const backRank = color === "w" ? "1" : "8";
    const pawnRank = color === "w" ? "2" : "7";
    for (let f = 0; f < 8; f++) {
      out.push({
        id: `${color}-${i++}`,
        type: back[f],
        color,
        square: String.fromCharCode(97 + f) + backRank,
        alive: true,
      });
    }
    for (let f = 0; f < 8; f++) {
      out.push({
        id: `${color}-${i++}`,
        type: "p",
        color,
        square: String.fromCharCode(97 + f) + pawnRank,
        alive: true,
      });
    }
  }
  return out;
}

function applyMoveToRegistry(registry: PieceRecord[], mv: Move): PieceRecord[] {
  const next = registry.map((p) => ({ ...p }));
  const mover = next.find((p) => p.alive && p.square === mv.from);
  if (!mover) return next;

  if (mv.isEnPassant()) {
    const victim = next.find((p) => p.alive && p.square === mv.to[0] + mv.from[1]);
    if (victim) victim.alive = false;
  } else if (mv.captured) {
    const victim = next.find((p) => p.alive && p.square === mv.to);
    if (victim) victim.alive = false;
  }

  mover.square = mv.to;
  if (mv.promotion) mover.type = mv.promotion as PieceKind;

  const rank = mv.to[1];
  if (mv.isKingsideCastle()) {
    const rook = next.find((p) => p.alive && p.type === "r" && p.square === `h${rank}`);
    if (rook) rook.square = `f${rank}`;
  } else if (mv.isQueensideCastle()) {
    const rook = next.find((p) => p.alive && p.type === "r" && p.square === `a${rank}`);
    if (rook) rook.square = `d${rank}`;
  }
  return next;
}

export function useChessGame() {
  const gameRef = useRef(new Chess());
  const [snapshots, setSnapshots] = useState<Snapshot[]>([
    { registry: initialRegistry(), lastMove: null },
  ]);
  const [ply, setPly] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);

  const game = gameRef.current;
  const snapshot = snapshots[ply] ?? snapshots[snapshots.length - 1];

  const turn: Side = game.turn() as Side;
  const inCheck = game.isCheck();
  const checkSquare = useMemo(() => {
    if (!inCheck) return null;
    const board = game.board();
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const p = board[r][f];
        if (p && p.type === "k" && p.color === turn) {
          return String.fromCharCode(97 + f) + String(8 - r);
        }
      }
    }
    return null;
  }, [inCheck, turn, ply]); // eslint-disable-line react-hooks/exhaustive-deps

  const legalMoves = useMemo(() => {
    if (!selected) return [] as Move[];
    try {
      return game.moves({ square: selected as Square, verbose: true });
    } catch {
      return [] as Move[];
    }
  }, [selected, ply]); // eslint-disable-line react-hooks/exhaustive-deps

  const legalTargets = useMemo(() => {
    const map = new Map<string, Move[]>();
    for (const m of legalMoves) {
      const list = map.get(m.to) ?? [];
      list.push(m);
      map.set(m.to, list);
    }
    return map;
  }, [legalMoves]);

  const outcome: Outcome = useMemo(() => {
    if (game.isCheckmate()) return "checkmate";
    if (game.isStalemate()) return "stalemate";
    if (game.isThreefoldRepetition()) return "repetition";
    if (game.isInsufficientMaterial()) return "insufficient";
    if (game.isDrawByFiftyMoves()) return "fifty";
    return "playing";
  }, [ply]); // eslint-disable-line react-hooks/exhaustive-deps

  const winner: Side | null =
    outcome === "checkmate" ? ((turn === "w" ? "b" : "w") as Side) : null;

  const reset = useCallback(() => {
    gameRef.current = new Chess();
    setSnapshots([{ registry: initialRegistry(), lastMove: null }]);
    setPly(0);
    setSelected(null);
  }, []);

  const makeMove = useCallback(
    (from: string, to: string, promotion?: PieceSymbol): boolean => {
      const g = gameRef.current;
      let mv: Move | null = null;
      try {
        mv = g.move({ from: from as Square, to: to as Square, promotion });
      } catch {
        mv = null;
      }
      if (!mv) return false;

      setSnapshots((prev) => {
        const base = prev.slice(0, ply + 1);
        const registry = applyMoveToRegistry(base[base.length - 1].registry, mv!);
        return [
          ...base,
          {
            registry,
            lastMove: {
              from: mv!.from,
              to: mv!.to,
              san: mv!.san,
              flags: mv!.flags,
              captured: Boolean(mv!.captured) || mv!.isEnPassant(),
            },
          },
        ];
      });
      setPly((p) => p + 1);
      setSelected(null);
      return true;
    },
    [ply],
  );

  /** Walk the authoritative history back to `targetPly`, rebuilding identity. */
  const undoTo = useCallback(
    (targetPly: number) => {
      const g = gameRef.current;
      const steps = Math.max(0, ply - targetPly);
      for (let i = 0; i < steps; i++) g.undo();
      setPly(Math.max(0, targetPly));
      setSnapshots((prev) => prev.slice(0, Math.max(1, targetPly + 1)));
      setSelected(null);
    },
    [ply],
  );

  const movesFrom = useCallback((square: string): Move[] => {
    try {
      return gameRef.current.moves({ square: square as Square, verbose: true });
    } catch {
      return [] as Move[];
    }
  }, []);

  const history = useMemo(() => game.history({ verbose: true }), [ply]); // eslint-disable-line react-hooks/exhaustive-deps
  const sanHistory = useMemo(() => game.history(), [ply]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    fen: game.fen(),
    startFen: START_FEN,
    turn,
    inCheck,
    checkSquare,
    selected,
    setSelected,
    legalTargets,
    legalMoves,
    registry: snapshot.registry,
    lastMove: snapshot.lastMove,
    outcome,
    winner,
    ply,
    history,
    sanHistory,
    reset,
    makeMove,
    undoTo,
    movesFrom,
    pgn: game.pgn(),
  };
}

export type ChessGame = ReturnType<typeof useChessGame>;
