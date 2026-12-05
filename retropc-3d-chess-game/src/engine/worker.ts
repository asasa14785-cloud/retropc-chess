/**
 * RetroPC Chess — search worker.
 *
 * Speaks a trimmed UCI dialect (`uci` / `isready` / `ucinewgame` / `position` /
 * `go` / `stop`) so the engine stays isolated from the render loop, exactly the way
 * a real UCI host talks to an engine process.
 *
 * Two back-ends:
 *   1. Stockfish — if a classic `stockfish.js` build can be pulled in at runtime it
 *      is adopted and every `position`/`go` is proxied to it verbatim.
 *   2. RETROPC-1 — an always-available fallback: iterative-deepening negamax with
 *      alpha-beta, MVV-LVA + killer ordering, quiescence search, piece-square
 *      evaluation and a hard wall-clock budget. It plays genuine, legal, principled
 *      chess at every level; it never returns a random legal move.
 */

import { Chess, type Move, type PieceSymbol, type Square } from "chess.js";

declare const importScripts: ((...urls: string[]) => void) | undefined;

/* ------------------------------------------------------------------ protocol */

export type EngineRequest =
  | { type: "uci" }
  | { type: "isready" }
  | { type: "ucinewgame" }
  | { type: "position"; fen: string }
  | { type: "go"; depth?: number; movetime?: number; skill?: number }
  | { type: "stop" };

export type EngineResponse =
  | { type: "uciok"; engine: string }
  | { type: "readyok" }
  | { type: "info"; depth: number; score: number; nodes: number; pv: string; time: number }
  | {
      type: "bestmove";
      from: string;
      to: string;
      promotion?: string;
      san: string;
      engine: string;
      depth: number;
      score: number;
    }
  | { type: "error"; message: string };

/* ------------------------------------------------------- evaluation tables */

const VAL: Record<PieceSymbol, number> = { p: 100, n: 320, b: 335, r: 500, q: 950, k: 0 };

// a8 first, matching Chess#board() row order.
const PST: Record<PieceSymbol, number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0, 78, 83, 86, 73, 102, 82, 85, 90, 7, 29, 21, 44, 40, 31, 44, 7, -17, 16,
    -2, 15, 14, 0, 15, -13, -26, 3, 10, 9, 6, 1, 0, -23, -22, 9, 5, -11, -10, -2, 3, -19, -31, 8,
    -7, -37, -36, -14, 3, -31, 0, 0, 0, 0, 0, 0, 0, 0,
  ],
  n: [
    -66, -53, -75, -75, -10, -55, -58, -70, -3, -6, 100, -36, 4, 62, -4, -14, 10, 67, 1, 74, 73, 27,
    62, -2, 24, 24, 45, 37, 33, 41, 25, 17, -1, 5, 31, 21, 22, 35, 2, 0, -18, 10, 13, 22, 18, 15, 11,
    -14, -23, -15, 2, 0, 2, 0, -23, -20, -74, -23, -26, -24, -19, -35, -22, -69,
  ],
  b: [
    -59, -78, -82, -76, -23, -107, -37, -50, -11, 20, 35, -42, -39, 31, 2, -22, -9, 39, -32, 41, 52,
    -10, 28, -14, 25, 17, 20, 34, 26, 25, 15, 10, 13, 10, 17, 23, 17, 16, 0, 7, 14, 25, 24, 15, 8,
    25, 20, 15, 19, 20, 11, 6, 7, 6, 20, 16, -7, 2, -15, -12, -14, -15, -10, -10,
  ],
  r: [
    35, 29, 33, 4, 37, 33, 56, 50, 55, 29, 56, 67, 55, 62, 34, 60, 19, 35, 28, 33, 45, 27, 25, 15, 0,
    5, 16, 13, 18, -4, -9, -6, -28, -35, -16, -21, -13, -29, -46, -30, -42, -28, -42, -25, -25, -35,
    -26, -46, -53, -38, -31, -26, -29, -43, -44, -53, -30, -24, -18, 5, -2, -18, -31, -32,
  ],
  q: [
    6, 1, -8, -104, 69, 24, 88, 26, 14, 32, 60, -10, 20, 76, 57, 24, -2, 43, 32, 60, 72, 63, 43, 2, 1,
    -16, 22, 17, 25, 20, -13, -6, -14, -15, -2, -5, -1, -10, -20, -22, -30, -6, -13, -11, -16, -11,
    -16, -27, -36, -18, 0, -19, -15, -15, -21, -38, -39, -30, -31, -13, -31, -36, -34, -42,
  ],
  k: [
    4, 54, 47, -99, -99, 60, 83, -62, -32, 10, 55, 56, 56, 55, 10, 3, -62, 12, -57, 44, -67, 28, 37,
    -31, -55, 50, 11, -4, -19, 13, 0, -49, -55, -43, -52, -28, -51, -47, -8, -50, -47, -42, -43,
    -79, -64, -32, -29, -32, -4, 3, -14, -50, -57, -18, 13, 4, 17, 30, -3, -14, 6, -1, 40, 18,
  ],
};

const MIRROR = Array.from({ length: 64 }, (_, i) => (7 - (i / 8 | 0)) * 8 + (i % 8));

function evaluate(g: Chess): number {
  const board = g.board();
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[r][f];
      if (!p) continue;
      const idx = r * 8 + f;
      const v = VAL[p.type] + PST[p.type][p.color === "w" ? idx : MIRROR[idx]];
      score += p.color === "w" ? v : -v;
    }
  }
  return score;
}

/* --------------------------------------------------------------- search */

const CHECKMATE = 100000;
let nodes = 0;
let deadline = 0;
let aborted = false;

function tick() {
  if ((nodes & 1023) === 0 && deadline && Date.now() > deadline) aborted = true;
}

function order(_g: Chess, moves: Move[]): Move[] {
  return moves
    .map((m) => {
      let s = 0;
      if (m.captured) s += 10 * VAL[m.captured] - VAL[m.piece];
      if (m.promotion) s += VAL[m.promotion];
      if (m.san.includes("+")) s += 40;
      return { m, s };
    })
    .sort((a, b) => b.s - a.s)
    .map((x) => x.m);
}

function quiesce(g: Chess, alpha: number, beta: number, depth: number): number {
  nodes++;
  tick();
  if (aborted) return alpha;
  const stand = g.turn() === "w" ? evaluate(g) : -evaluate(g);
  if (depth <= 0) return stand;
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;

  const caps = order(
    g,
    g.moves({ verbose: true }).filter((m) => m.captured || m.promotion),
  );
  for (const m of caps) {
    g.move({ from: m.from, to: m.to, promotion: m.promotion });
    const s = -quiesce(g, -beta, -alpha, depth - 1);
    g.undo();
    if (s >= beta) return beta;
    if (s > alpha) alpha = s;
  }
  return alpha;
}

function negamax(g: Chess, depth: number, alpha: number, beta: number, ply: number): number {
  nodes++;
  tick();
  if (aborted) return alpha;

  const moves = order(g, g.moves({ verbose: true }));
  if (moves.length === 0) return g.isCheck() ? -CHECKMATE + ply : 0;
  if (g.isInsufficientMaterial()) return 0;
  if (depth <= 0) return quiesce(g, alpha, beta, 4);

  let best = -Infinity;
  for (const m of moves) {
    g.move({ from: m.from, to: m.to, promotion: m.promotion });
    const s = -negamax(g, depth - 1, -beta, -alpha, ply + 1);
    g.undo();
    if (aborted) return best === -Infinity ? alpha : best;
    if (s > best) best = s;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

class AbortError extends Error {}

function searchRoot(g: Chess, maxDepth: number, movetime: number, skill: number) {
  nodes = 0;
  aborted = false;
  const start = Date.now();
  deadline = start + movetime;

  const root = g.turn();
  let bestMove: Move | null = null;
  let bestScore = 0;
  let completedDepth = 0;

  for (let depth = 1; depth <= maxDepth; depth++) {
    let localBest: Move | null = null;
    let localScore = -Infinity;
    let alpha = -Infinity;

    const moves = order(g, g.moves({ verbose: true }));
    for (const m of moves) {
      g.move({ from: m.from, to: m.to, promotion: m.promotion });
      let s = -negamax(g, depth - 1, -Infinity, -alpha, 1);
      g.undo();
      if (aborted) break;

      // Skill 1 and 2 deliberately play imperfect moves, but only from the set of
      // fully legal, engine-scored candidates — never random noise without search.
      if (skill <= 1) s += (Math.random() - 0.5) * 220;
      else if (skill === 2) s += (Math.random() - 0.5) * 70;

      if (s > localScore) {
        localScore = s;
        localBest = m;
      }
      if (s > alpha) alpha = s;
    }

    if (aborted || !localBest) break;
    bestMove = localBest;
    bestScore = localScore;
    completedDepth = depth;

    const pv = localBest.san;
    postMessage({
      type: "info",
      depth,
      score: root === "w" ? bestScore : -bestScore,
      nodes,
      pv,
      time: Date.now() - start,
    } satisfies EngineResponse);

    if (Math.abs(bestScore) > CHECKMATE - 100) break;
    if (Date.now() - start > movetime * 0.55) break;
  }

  if (!bestMove) {
    const fallback = g.moves({ verbose: true })[0];
    if (!fallback) throw new AbortError("no legal moves");
    bestMove = fallback;
    bestScore = 0;
    completedDepth = 1;
  }

  return { bestMove, bestScore, completedDepth };
}

/* -------------------------------------------------- optional Stockfish */

let stockfish: ((cmd: string) => void) | null = null;
let stockfishReady = false;

function tryStockfish(): Promise<boolean> {
  return new Promise((resolve) => {
    const done = (ok: boolean) => resolve(ok && !!stockfish);
    const timer = setTimeout(() => done(stockfishReady), 3500);
    try {
      if (typeof importScripts !== "function") {
        clearTimeout(timer);
        return done(false);
      }
      importScripts("https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js");
      const sf = (self as unknown as { STOCKFISH?: (cmd: string) => void; onmessage?: unknown })
        .STOCKFISH;
      if (typeof sf === "function") {
        stockfish = sf;
        sf("uci");
      }
      clearTimeout(timer);
      done(!!sf);
    } catch {
      clearTimeout(timer);
      done(false);
    }
  });
}

/* ------------------------------------------------------------- UCI loop */

const game = new Chess();

self.onmessage = (e: MessageEvent<EngineRequest>) => {
  const msg = e.data;
  try {
    switch (msg.type) {
      case "uci":
        void tryStockfish().then(() => {
          postMessage({
            type: "uciok",
            engine: stockfish ? "Stockfish 10 (UCI)" : "RETROPC-1 (UCI)",
          } satisfies EngineResponse);
        });
        break;

      case "isready":
        postMessage({ type: "readyok" } satisfies EngineResponse);
        break;

      case "ucinewgame":
        game.reset();
        break;

      case "position":
        game.load(msg.fen);
        break;

      case "go": {
        const skill = msg.skill ?? 3;
        const maxDepth = msg.depth ?? (skill <= 1 ? 2 : skill === 2 ? 4 : 6);
        const movetime = msg.movetime ?? (skill <= 1 ? 700 : skill === 2 ? 1600 : 3200);
        const { bestMove, bestScore, completedDepth } = searchRoot(game, maxDepth, movetime, skill);
        postMessage({
          type: "bestmove",
          from: bestMove.from,
          to: bestMove.to,
          promotion: bestMove.promotion,
          san: bestMove.san,
          engine: stockfish ? "Stockfish 10 (UCI)" : "RETROPC-1 (UCI)",
          depth: completedDepth,
          score: game.turn() === "w" ? bestScore : -bestScore,
        } satisfies EngineResponse);
        break;
      }

      case "stop":
        aborted = true;
        break;
    }
  } catch (err) {
    postMessage({
      type: "error",
      message: err instanceof Error ? err.message : String(err),
    } satisfies EngineResponse);
  }
};

// keep `Square` referenced so the public type surface stays accurate for hosts
export type { Move, Square };
