import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Scene, type CameraCommand } from "./three/Scene";
import { loadRetroModel, resetModelCache, type ModelBundle } from "./three/assets";
import { MESHES, MODEL_STATS, TOTALS } from "./chess/inventory";
import type { PieceKind, Side } from "./chess/coords";
import { useChessGame } from "./game/useChessGame";
import { LEVELS, useEngine, type EngineLevel } from "./game/useEngine";
import {
  BootScreen,
  ControlRail,
  Menu,
  ResultDialog,
  Screws,
  SysInfo,
  type MatchConfig,
} from "./ui/Interface";

type Phase = "boot" | "menu" | "game";

const EMPTY_MODEL: ModelBundle = {
  board: null,
  prototypes: { w: {}, b: {} },
  authentic: false,
  found: [],
  bytes: 0,
};

const PROMOTION_PIECES: { kind: PieceKind; label: string; glyph: string }[] = [
  { kind: "q", label: "QUEEN", glyph: "Q" },
  { kind: "r", label: "ROOK", glyph: "R" },
  { kind: "b", label: "BISHOP", glyph: "B" },
  { kind: "n", label: "KNIGHT", glyph: "N" },
];

export default function App() {
  const [phase, setPhase] = useState<Phase>("boot");
  const [model, setModel] = useState<ModelBundle>(EMPTY_MODEL);
  const [loading, setLoading] = useState(0);
  const [loadLabel, setLoadLabel] = useState("CONNECTING TO MODEL PARTITION");
  const [authentic, setAuthentic] = useState<boolean | null>(null);

  const [config, setConfig] = useState<MatchConfig>({
    mode: "cpu",
    side: "w",
    level: 2,
    clock: 0,
    increment: 0,
  });
  const [cameraCmd, setCameraCmd] = useState<CameraCommand | null>(null);
  const [sysInfo, setSysInfo] = useState(false);
  const [promotion, setPromotion] = useState<{ from: string; to: string } | null>(null);
  const [resigned, setResigned] = useState<Side | null>(null);
  const [flagged, setFlagged] = useState<Side | null>(null);
  const [clocks, setClocks] = useState({ w: 0, b: 0 });

  const game = useChessGame();
  const engine = useEngine();
  const { analyse, cancel } = engine;
  const gameRef = useRef(game);
  gameRef.current = game;

  /* ---------------------------------------------------------- model load */
  const [reloadToken, setReloadToken] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoading(0);
    setAuthentic(null);
    setLoadLabel("CONNECTING TO MODEL PARTITION");
    loadRetroModel((ratio, label) => {
      if (!alive) return;
      setLoading(ratio);
      setLoadLabel(label);
    }).then((bundle) => {
      if (!alive) return;
      setModel(bundle);
      setLoading(1);
      setAuthentic(bundle.authentic);
      setLoadLabel(
        bundle.authentic
          ? "RETROPC_CHESS.GLB · 82.8 MB · 213,562 TRIS · 33 MESHES"
          : "PROCEDURAL RETROPC FALLBACK SET ACTIVE",
      );
    });
    return () => {
      alive = false;
    };
  }, [reloadToken]);

  /* ------------------------------------------------------------- clocks */
  const gameOver = game.outcome !== "playing" || resigned !== null || flagged !== null;

  useEffect(() => {
    if (phase !== "game" || config.clock === 0 || gameOver) return;
    const id = window.setInterval(() => {
      const t = gameRef.current.turn;
      setClocks((c) => ({ ...c, [t]: Math.max(0, c[t] - 250) }));
    }, 250);
    return () => window.clearInterval(id);
  }, [phase, config.clock, gameOver, game.turn]);

  useEffect(() => {
    if (phase !== "game" || config.clock === 0 || gameOver) return;
    if (clocks.w === 0) setFlagged("w");
    else if (clocks.b === 0) setFlagged("b");
  }, [clocks, phase, config.clock, gameOver]);

  /* --------------------------------------------------------- move logic */
  const humanTurn =
    phase === "game" && (config.mode === "local" || game.turn === config.side);

  const commitMove = useCallback(
    (from: string, to: string, promo?: string) => {
      const before = gameRef.current.turn;
      const ok = gameRef.current.makeMove(from, to, promo as never);
      if (!ok) return;
      if (config.increment > 0) {
        setClocks((c) => ({ ...c, [before]: c[before] + config.increment * 1000 }));
      }
      setPromotion(null);
    },
    [config.increment],
  );

  const attemptMove = useCallback(
    (from: string, to: string) => {
      const candidates = gameRef.current.movesFrom(from).filter((m) => m.to === to);
      if (candidates.length === 0) {
        gameRef.current.setSelected(null);
        return;
      }
      if (candidates.some((m) => m.promotion)) {
        setPromotion({ from, to });
        return;
      }
      commitMove(from, to);
    },
    [commitMove],
  );

  const handleSquarePress = useCallback(
    (square: string | null) => {
      if (!square) {
        gameRef.current.setSelected(null);
        return;
      }
      const g = gameRef.current;
      if (g.selected && g.legalTargets.has(square)) {
        attemptMove(g.selected, square);
        return;
      }
      const piece = g.registry.find((p) => p.alive && p.square === square);
      if (piece && piece.color === g.turn && humanTurn && !gameOver && !promotion) {
        g.setSelected(square === g.selected ? null : square);
        return;
      }
      g.setSelected(null);
    },
    [attemptMove, humanTurn, gameOver, promotion],
  );

  /* ------------------------------------------------------------- engine */
  useEffect(() => {
    if (phase !== "game" || config.mode !== "cpu") return;
    if (gameOver || promotion) return;
    if (game.turn === config.side) return;
    let cancelled = false;
    const fen = game.fen;
    void analyse(fen, config.level).then((move) => {
      if (cancelled || !move) return;
      gameRef.current.makeMove(move.from, move.to, move.promotion as never);
    });
    return () => {
      cancelled = true;
    };
  }, [phase, config.mode, config.side, config.level, gameOver, promotion, game.ply, analyse]);

  /* -------------------------------------------------------------- start */
  const startGame = useCallback(() => {
    game.reset();
    setResigned(null);
    setFlagged(null);
    setPromotion(null);
    setClocks({ w: config.clock * 1000, b: config.clock * 1000 });
    setPhase("game");
    setCameraCmd({ kind: "reset", n: Date.now() });
  }, [game, config.clock]);

  const undo = useCallback(() => {
    cancel();
    const g = gameRef.current;
    const back = config.mode === "cpu" ? 2 : 1;
    g.undoTo(Math.max(0, g.ply - back));
    setResigned(null);
    setFlagged(null);
    setPromotion(null);
  }, [config.mode, cancel]);

  /* ------------------------------------------------------------- result */
  const result = useMemo(() => {
    if (!gameOver) return null;
    let winner: Side | null = null;
    let method = "";
    let detail = "";
    const moveNo = Math.floor(game.sanHistory.length / 2) + 1;

    if (resigned) {
      winner = resigned === "w" ? "b" : "w";
      method = "RESIGNATION";
      detail = `${resigned === "w" ? "White" : "Black"} resigned on move ${moveNo}. ${
        winner === "w" ? "White" : "Black"
      } takes the point.`;
    } else if (flagged) {
      winner = flagged === "w" ? "b" : "w";
      method = "FLAG FALL";
      detail = `${flagged === "w" ? "White" : "Black"} ran out of clock time on move ${moveNo}. The position is decided on time, not on the board.`;
    } else if (game.outcome === "checkmate") {
      winner = game.winner;
      method = "CHECKMATE";
      detail = `${
        game.winner === "w" ? "White" : "Black"
      } delivered mate on move ${moveNo} — the king is attacked and has no legal escape, no interposition and no capture available.`;
    } else if (game.outcome === "stalemate") {
      method = "STALEMATE";
      detail = `Move ${moveNo}: the side to move has no legal move and the king is not in check. The game is drawn.`;
    } else if (game.outcome === "repetition") {
      method = "THREEFOLD REPETITION";
      detail = `The same position has appeared three times with the same side to move and the same castling and en passant rights. Drawn by repetition.`;
    } else if (game.outcome === "insufficient") {
      method = "INSUFFICIENT MATERIAL";
      detail = `Neither side has enough material left to force mate. Drawn automatically.`;
    } else if (game.outcome === "fifty") {
      method = "FIFTY-MOVE RULE";
      detail = `Fifty moves have passed for each side without a pawn move or a capture. Drawn by rule.`;
    } else {
      method = "DRAW";
      detail = "The game is drawn.";
    }

    const title = winner ? `${winner === "w" ? "WHITE" : "BLACK"} WINS` : "DRAW";
    return { title, method, detail, winner };
  }, [gameOver, resigned, flagged, game.outcome, game.winner, game.sanHistory.length]);

  /* --------------------------------------------------------------- view */
  const stats = useMemo(
    () => [
      { label: "SOURCE", value: "Sketchfab · dark_igorek" },
      { label: "LICENCE", value: "CC-BY 4.0" },
      { label: "CONTAINER", value: "glTF 2.0 binary" },
      { label: "GENERATOR", value: MODEL_STATS.generator },
      { label: "FILE SIZE", value: "82,782,036 B" },
      { label: "BIN CHUNK", value: "82,714,896 B" },
      { label: "JSON CHUNK", value: "67,112 B" },
      { label: "NODES", value: String(MODEL_STATS.nodes) },
      { label: "MESHES", value: String(MODEL_STATS.meshes) },
      { label: "MATERIALS", value: String(MODEL_STATS.materials) },
      { label: "TEXTURES", value: String(MODEL_STATS.textures) },
      { label: "ACCESSORS", value: String(MODEL_STATS.accessors) },
      { label: "VERTICES", value: TOTALS.verts.toLocaleString() },
      { label: "TRIANGLES", value: TOTALS.tris.toLocaleString() },
      { label: "SQUARE SIZE", value: "1.008 units" },
      { label: "BOARD TOP", value: "y = 0.077" },
      { label: "PIECES FOUND", value: `${model.found.filter((m) => m.side).length} / 32` },
      { label: "AUTHENTIC", value: authentic ? "YES" : "NO — FALLBACK" },
    ],
    [model.found, authentic],
  );

  const capturedCount = game.registry.filter((p) => !p.alive).length;

  return (
    <div className="case-surface flex h-full w-full flex-col overflow-hidden">
      {phase === "boot" && <BootScreen onDone={() => setPhase("menu")} />}

      <header className="relative z-20 flex shrink-0 items-center justify-between border-b border-ink/15 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="screw" />
          <div className="silk-lg text-ink">RETROPC CHESS</div>
          <div className="silk hidden text-ink/62 sm:block">
            TERMINAL 8×8 · CHESS.JS RULES · GSAP MOTION
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="silk hidden text-ink/62 md:block">
            {loadLabel}
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ background: authentic ? "#4fe07a" : "#e8a33d" }}
            />
            <div className="silk text-ink/68">{authentic ? "MODEL OK" : "FALLBACK"}</div>
          </div>
          <div className="screw" />
        </div>
      </header>

      <main className="thin-scroll flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 lg:flex-row lg:overflow-hidden">
        <section className="crt scanlines vignette relative h-[54vh] shrink-0 overflow-hidden lg:h-auto lg:min-h-0 lg:flex-1">
          <Scene
            model={model}
            registry={game.registry}
            selected={game.selected}
            legalTargets={game.legalTargets}
            lastMove={game.lastMove}
            checkSquare={game.checkSquare}
            onSquarePress={handleSquarePress}
            onDragMove={attemptMove}
            interactive={
              phase === "game" && humanTurn && !gameOver && !promotion && !engine.thinking
            }
            cameraCmd={cameraCmd}
          />

          {phase === "game" && loading < 1 && (
            <div className="pointer-events-none absolute left-4 top-4 z-20 border border-phos/25 bg-[#0a100b]/82 px-3 py-2.5 backdrop-blur-[1px]">
              <div className="silk text-phos/70">
                {authentic ? "STREAMING RETROPC MODEL" : "CONTACTING MODEL PARTITION"}
              </div>
              <div className="mt-2 h-[3px] w-44 bg-phos/15">
                <div
                  className="h-full bg-phos transition-[width] duration-200"
                  style={{ width: `${Math.round(loading * 100)}%` }}
                />
              </div>
              <div className="tabular silk mt-2 text-phos/55">
                {loadLabel}
              </div>
            </div>
          )}

          {phase === "game" && loading >= 1 && !authentic && (
            <button
              type="button"
              onClick={() => {
                resetModelCache();
                setReloadToken((t) => t + 1);
              }}
              className="silk absolute left-4 top-4 z-20 border border-amber/50 bg-[#0a100b]/82 px-3 py-2.5 text-amber transition-colors hover:border-phos hover:text-phos"
            >
              MODEL OFFLINE — RETRY DOWNLOAD
            </button>
          )}

          {phase === "menu" && (
            <Menu
              config={config}
              setConfig={setConfig}
              onStart={startGame}
              onSysInfo={() => setSysInfo(true)}
              loading={loading}
              loadLabel={loadLabel}
              authentic={authentic}
            />
          )}

          {promotion && (
            <div className="fixed inset-0 z-40 overflow-y-auto bg-[#12140d]/70">
              <div className="flex min-h-full items-center justify-center px-4 py-6">
              <div className="relative w-full max-w-sm border-2 border-ink/70 bg-abs-200 p-6">
                <Screws />
                <div className="silk text-ink/70">PAWN REACHES THE EIGHTH RANK</div>
                <h3 className="mt-2 font-display text-[30px] font-bold leading-none tracking-tight text-ink">
                  PROMOTE PIECE
                </h3>
                <p className="mt-3 font-mono text-[11.5px] leading-relaxed text-ink/70">
                  Choose the computer that replaces the pawn on{" "}
                  <span className="text-phos-dim">{promotion.to.toUpperCase()}</span>.
                </p>
                <div className="mt-5 grid grid-cols-4 gap-2">
                  {PROMOTION_PIECES.map((p) => (
                    <button
                      key={p.kind}
                      type="button"
                      onClick={() => commitMove(promotion.from, promotion.to, p.kind)}
                      className="raised group flex flex-col items-center gap-2 py-4 text-ink/80 transition-colors hover:bg-ink hover:text-phos"
                    >
                      <span className="font-display text-[26px] font-bold leading-none">
                        {p.glyph}
                      </span>
                      <span className="silk">{p.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              </div>
            </div>
          )}

          {result && (
            <ResultDialog
              title={result.title}
              method={result.method}
              detail={result.detail}
              onRematch={startGame}
              onMenu={() => {
                setPhase("menu");
                setResigned(null);
                setFlagged(null);
              }}
            />
          )}
        </section>

        <div className="flex min-h-0 shrink-0 lg:w-[368px]">
          <ControlRail
            turn={game.turn}
            inCheck={game.inCheck}
            outcome={game.outcome}
            fen={game.fen}
            pgn={game.pgn}
            registry={game.registry}
            sanHistory={game.sanHistory}
            clocks={clocks}
            clockOn={config.clock > 0}
            engineName={engine.engineName}
            thinking={engine.thinking}
            engineInfo={engine.info}
            canUndo={game.ply > 0}
            gameOver={gameOver}
            onUndo={undo}
            onNew={startGame}
            onFlip={() => setCameraCmd({ kind: "flip", n: Date.now() })}
            onCam={() => setCameraCmd({ kind: "reset", n: Date.now() })}
            onResign={() => setResigned(game.turn)}
            onMenu={() => setPhase("menu")}
          />
        </div>
      </main>

      <footer className="relative hidden shrink-0 items-center justify-between border-t border-ink/15 px-6 py-2 sm:flex">
        <div className="silk text-ink/60">
          CAPTURED {capturedCount} / 32 · LEVEL {config.level}{" "}
          {LEVELS[config.level as EngineLevel].name}
        </div>
        <div className="silk text-ink/60">
          MESH INVENTORY {MESHES.length} · ORIGINAL MODEL RETAINED UNTOUCHED
        </div>
      </footer>

      <SysInfo
        open={sysInfo}
        onClose={() => setSysInfo(false)}
        stats={stats}
        authentic={authentic}
        loadLabel={loadLabel}
      />
    </div>
  );
}
