import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { LEVELS, type EngineInfo, type EngineLevel } from "../game/useEngine";
import type { Outcome, PieceRecord } from "../game/useChessGame";
import type { Side } from "../chess/coords";

const PIECE_LETTER: Record<string, string> = {
  p: "P",
  n: "N",
  b: "B",
  r: "R",
  q: "Q",
  k: "K",
};
const PIECE_VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export function fmtClock(ms: number): string {
  const t = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(t / 60);
  const s = t % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function Screws({ className = "" }: { className?: string }) {
  return (
    <div className={`pointer-events-none absolute inset-0 ${className}`}>
      <div className="screw absolute left-2 top-2" />
      <div className="screw absolute right-2 top-2" />
      <div className="screw absolute bottom-2 left-2" />
      <div className="screw absolute bottom-2 right-2" />
    </div>
  );
}

/* ------------------------------------------------------------------ boot */

const BOOT_LINES = [
  "RETROPC BIOS v2.14  (C) 1988 MEGABYTE SYSTEMS",
  "CPU ......... ZILOG Z80A @ 4.00 MHz   OK",
  "RAM ......... 640K BASE / 3072K EXT   OK",
  "VIDEO ....... PHOSPHOR P1  640 x 400  OK",
  "STORAGE ..... 82.8 MB MODEL PARTITION",
  "LOADING ..... RETROPC_CHESS.GLB",
  "RULES ....... CHESS.JS 1.4  FULL FIDE",
];

export function BootScreen({ onDone }: { onDone: () => void }) {
  const [lines, setLines] = useState(0);

  useEffect(() => {
    const timers: number[] = [];
    BOOT_LINES.forEach((_, i) => {
      timers.push(window.setTimeout(() => setLines(i + 1), 130 + i * 155));
    });
    timers.push(window.setTimeout(onDone, 1750));
    return () => timers.forEach(clearTimeout);
  }, [onDone]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0d09]">
      <div className="scanlines vignette relative w-full max-w-2xl overflow-hidden px-6 py-8 sm:px-12">
        <div className="sweep absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-[#4fe07a]/25 to-transparent" />
        <div className="silk mb-6 text-[#4fe07a]/60">MEGABYTE SYSTEMS — POWER-ON SELF TEST</div>
        <div className="space-y-1.5 font-mono text-[11px] leading-relaxed text-[#4fe07a] sm:text-[13px]">
          {BOOT_LINES.slice(0, lines).map((l) => (
            <div key={l} className="tabular whitespace-pre-wrap">
              <span className="text-[#4fe07a]/45">&gt;</span> {l}
            </div>
          ))}
          <div className="text-[#4fe07a]">
            <span className="caret">█</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ menu */

export interface MatchConfig {
  mode: "cpu" | "local";
  side: Side;
  level: EngineLevel;
  clock: 0 | 300 | 600 | 900;
  increment: number;
}

const CLOCK_OPTIONS: { key: string; label: string; value: [number, number] }[] = [
  { key: "off", label: "NO CLOCK", value: [0, 0] },
  { key: "5", label: "5 MIN + 0", value: [300, 0] },
  { key: "10", label: "10 MIN + 0", value: [600, 0] },
  { key: "15", label: "15 MIN + 10", value: [900, 10] },
];

function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; hint?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div>
      <div className="silk mb-2 text-ink/70">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const active = o.value === value;
          return (
            <button
              key={String(o.value)}
              type="button"
              onClick={() => onChange(o.value)}
              className={`silk px-3 py-2.5 transition-colors duration-150 ${
                active
                  ? "bg-ink text-phos shadow-[inset_0_0_0_1px_rgba(79,224,122,0.35)]"
                  : "raised text-ink/70 hover:text-ink"
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Menu({
  config,
  setConfig,
  onStart,
  onSysInfo,
  loading,
  loadLabel,
  authentic,
}: {
  config: MatchConfig;
  setConfig: (c: MatchConfig) => void;
  onStart: () => void;
  onSysInfo: () => void;
  loading: number;
  loadLabel: string;
  authentic: boolean | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const tw = gsap.fromTo(
      ref.current,
      { opacity: 0, y: 18 },
      { opacity: 1, y: 0, duration: 0.55, ease: "power2.out" },
    );
    return () => {
      tw.kill();
    };
  }, [ref]);

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-gradient-to-t from-[#181a12]/92 via-[#181a12]/72 to-transparent lg:absolute">
      <div className="flex min-h-full flex-col lg:flex-row lg:items-end lg:justify-between">
      <div className="px-6 pb-6 pt-16 sm:px-10 lg:pb-12 lg:pl-12 lg:pt-24">
        <div className="silk mb-5 text-phos/70">MEGABYTE SYSTEMS · MODEL 1988 · 8 × 8</div>
        <h1
          className="font-display font-bold leading-[0.84] tracking-[-0.045em] text-abs-100"
          style={{ fontSize: "clamp(2.9rem, 9vw, 7.2rem)" }}
        >
          RETROPC
          <br />
          <span className="text-phos">CHESS</span>
        </h1>
        <p className="mt-6 max-w-md font-mono text-[12px] leading-relaxed text-abs-100/70 sm:text-[13px]">
          A complete chess terminal built on the computer-themed{" "}
          <span className="text-phos">RetroPC</span> piece set — every rule of the
          game, an engine that searches for real, and a workstation that hums like
          it is 1988.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onSysInfo}
            className="silk border border-abs-100/25 px-4 py-3 text-abs-100/80 transition-colors hover:border-phos/60 hover:text-phos"
          >
            SYSTEM INFO
          </button>
          <div className="silk text-abs-100/45">
            {authentic === null
              ? "MODEL · CONNECTING"
              : authentic
                ? "MODEL · RETROPC_CHESS.GLB ONLINE"
                : "MODEL · PROCEDURAL FALLBACK"}
          </div>
        </div>
      </div>

      <div
        ref={ref}
        className="relative mx-4 mb-6 mt-auto max-w-full border border-ink/25 bg-abs-200/95 p-6 shadow-[0_20px_60px_rgba(20,18,12,0.5)] sm:mx-8 lg:mx-12 lg:mb-12 lg:w-[420px]"
      >
        <Screws />
        <div className="silk-lg mb-5 border-b border-ink/20 pb-3 text-ink">NEW GAME SETUP</div>

        <div className="space-y-5">
          <Segmented
            label="OPPONENT"
            value={config.mode}
            options={[
              { value: "cpu" as const, label: "VS COMPUTER" },
              { value: "local" as const, label: "TWO PLAYERS" },
            ]}
            onChange={(v) => setConfig({ ...config, mode: v })}
          />

          {config.mode === "cpu" && (
            <>
              <Segmented
                label="YOUR SIDE"
                value={config.side}
                options={[
                  { value: "w" as Side, label: "WHITE" },
                  { value: "b" as Side, label: "BLACK" },
                ]}
                onChange={(v) => setConfig({ ...config, side: v })}
              />
              <Segmented
                label="ENGINE STRENGTH"
                value={config.level}
                options={[
                  { value: 1 as EngineLevel, label: "NOVICE" },
                  { value: 2 as EngineLevel, label: "CLUB" },
                  { value: 3 as EngineLevel, label: "MASTER" },
                ]}
                onChange={(v) => setConfig({ ...config, level: v })}
              />
              <div className="well px-3 py-2.5">
                <div className="silk text-ink/70">
                  {LEVELS[config.level].name} · {LEVELS[config.level].elo} ELO
                </div>
                <div className="mt-1.5 font-mono text-[11px] leading-snug text-ink/75">
                  {LEVELS[config.level].blurb}
                </div>
              </div>
            </>
          )}

          <Segmented
            label="CHESS CLOCK"
            value={config.clock}
            options={CLOCK_OPTIONS.map((c) => ({
              value: (c.value[0] === 0 ? 0 : c.value[0]) as 0 | 300 | 600 | 900,
              label: c.label,
            }))}
            onChange={(v) => {
              const opt = CLOCK_OPTIONS.find((c) => c.value[0] === v)!;
              setConfig({ ...config, clock: v, increment: opt.value[1] });
            }}
          />

          <button
            type="button"
            onClick={onStart}
            className="silk-lg w-full bg-ink py-4 text-phos transition-all duration-150 hover:bg-[#12160f] hover:shadow-[0_0_0_2px_rgba(79,224,122,0.45)]"
          >
            START GAME
          </button>

          {loading > 0 && loading < 1 && (
            <div>
              <div className="h-1.5 w-full bg-ink/15">
                <div
                  className="h-full bg-phos transition-[width] duration-200"
                  style={{ width: `${Math.round(loading * 100)}%` }}
                />
              </div>
              <div className="silk mt-2 text-ink/68">{loadLabel}</div>
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ rail */

interface RailProps {
  turn: Side;
  inCheck: boolean;
  outcome: Outcome;
  fen: string;
  pgn: string;
  registry: PieceRecord[];
  sanHistory: string[];
  clocks: { w: number; b: number };
  clockOn: boolean;
  engineName: string;
  thinking: boolean;
  engineInfo: EngineInfo | null;
  onUndo: () => void;
  onNew: () => void;
  onFlip: () => void;
  onCam: () => void;
  onResign: () => void;
  onMenu: () => void;
  canUndo: boolean;
  gameOver: boolean;
}

function ClockPanel({
  label,
  ms,
  active,
  checked,
  clockOn,
}: {
  label: string;
  ms: number;
  active: boolean;
  checked: boolean;
  clockOn: boolean;
}) {
  return (
    <div
      className={`relative flex-1 border px-3 py-2.5 transition-colors duration-200 ${
        active ? "border-phos/70 bg-[#0f1a12]" : "border-ink/20 bg-ink/[0.06]"
      }`}
    >
      <div className="flex items-center justify-between">
        <div className={`silk ${active ? "text-phos/80" : "text-ink/68"}`}>{label}</div>
        {checked && (
          <div className="silk text-warn lamp-pulse" style={{ color: "#d8452b" }}>
            CHECK
          </div>
        )}
      </div>
      <div
        className={`tabular mt-1.5 font-mono text-[26px] font-semibold leading-none tracking-tight ${
          active ? "text-phos" : "text-ink/70"
        }`}
      >
        {clockOn ? fmtClock(ms) : "--:--"}
      </div>
    </div>
  );
}

function CapturedRow({ pieces, side }: { pieces: PieceRecord[]; side: Side }) {
  const sorted = [...pieces].sort((a, b) => PIECE_VALUE[b.type] - PIECE_VALUE[a.type]);
  return (
    <div className="flex min-h-[22px] flex-wrap gap-1">
      {sorted.length === 0 && <div className="silk text-ink/48">— NONE —</div>}
      {sorted.map((p) => (
        <span
          key={p.id}
          title={p.type.toUpperCase()}
          className={`silk flex h-[22px] w-[22px] items-center justify-center border ${
            side === "w"
              ? "border-abs-100/40 bg-abs-100 text-ink"
              : "border-ink/60 bg-ink text-abs-100"
          }`}
        >
          {PIECE_LETTER[p.type]}
        </span>
      ))}
    </div>
  );
}

export function ControlRail(props: RailProps) {
  const [copied, setCopied] = useState(false);
  const {
    turn,
    inCheck,
    outcome,
    fen,
    pgn,
    registry,
    sanHistory,
    clocks,
    clockOn,
    engineName,
    thinking,
    engineInfo,
    onUndo,
    onNew,
    onFlip,
    onCam,
    onResign,
    onMenu,
    canUndo,
    gameOver,
  } = props;

  const capturedW = registry.filter((p) => !p.alive && p.color === "w");
  const capturedB = registry.filter((p) => !p.alive && p.color === "b");
  const balance =
    capturedW.reduce((s, p) => s + PIECE_VALUE[p.type], 0) -
    capturedB.reduce((s, p) => s + PIECE_VALUE[p.type], 0);

  const rows: { no: number; w?: string; b?: string }[] = [];
  for (let i = 0; i < sanHistory.length; i += 2) {
    rows.push({ no: i / 2 + 1, w: sanHistory[i], b: sanHistory[i + 1] });
  }

  return (
    <aside className="thin-scroll flex h-full min-h-0 w-full flex-col gap-3 overflow-y-auto border-l border-ink/15 bg-abs-200/60 px-4 py-4">
      <div className="flex items-center justify-between">
        <div className="silk-lg text-ink">CONTROL PANEL</div>
        <div className="flex items-center gap-1.5">
          <span
            className={`h-2 w-2 rounded-full ${thinking ? "lamp-pulse" : ""}`}
            style={{ background: thinking ? "#4fe07a" : "#7c735c" }}
          />
          <div className="silk text-ink/68">{engineName}</div>
        </div>
      </div>

      <div className="flex gap-2">
        <ClockPanel
          label="WHITE"
          ms={clocks.w}
          active={turn === "w" && !gameOver}
          checked={inCheck && turn === "w"}
          clockOn={clockOn}
        />
        <ClockPanel
          label="BLACK"
          ms={clocks.b}
          active={turn === "b" && !gameOver}
          checked={inCheck && turn === "b"}
          clockOn={clockOn}
        />
      </div>

      <div className="well px-3 py-2.5">
        <div className="flex items-baseline justify-between">
          <div className="silk text-ink/70">STATUS</div>
          <div className="silk text-ink/60">PLY {sanHistory.length}</div>
        </div>
        <div className="mt-1.5 font-display text-[19px] font-bold leading-tight tracking-tight text-ink">
          {gameOver
            ? "GAME OVER"
            : turn === "w"
              ? "WHITE TO MOVE"
              : "BLACK TO MOVE"}
        </div>
        <div className="mt-1 font-mono text-[11px] text-ink/60">
          {gameOver
            ? outcome.toUpperCase()
            : inCheck
              ? "KING IN CHECK — RESPOND"
              : thinking
                ? `SEARCHING · DEPTH ${engineInfo?.depth ?? 1} · ${engineInfo?.nodes ?? 0} NODES`
                : "AWAITING INPUT"}
        </div>
        {engineInfo && (
          <div className="tabular mt-2 border-t border-ink/15 pt-2 font-mono text-[10px] text-ink/68">
            EVAL {engineInfo.score > 0 ? "+" : ""}
            {(engineInfo.score / 100).toFixed(2)} · PV {engineInfo.pv} ·{" "}
            {engineInfo.time} MS
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="silk mb-1.5 text-ink/70">WHITE LOST</div>
          <CapturedRow pieces={capturedW} side="w" />
        </div>
        <div>
          <div className="silk mb-1.5 text-ink/70">
            BLACK LOST{" "}
            <span className="font-semibold text-phos-deep">
              {balance > 0 ? `+${balance}` : balance < 0 ? `-${-balance}` : ""}
            </span>
          </div>
          <CapturedRow pieces={capturedB} side="b" />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="silk mb-1.5 flex items-center justify-between text-ink/70">
          <span>MOVE LEDGER</span>
          <span className="text-ink/55">SAN</span>
        </div>
        <div className="thin-scroll h-[clamp(140px,24vh,320px)] overflow-y-auto border border-ink/15 bg-abs-100/50">
          {rows.length === 0 && (
            <div className="silk px-3 py-6 text-center text-ink/55">
              NO MOVES RECORDED
            </div>
          )}
          <table className="w-full border-collapse font-mono text-[11.5px]">
            <tbody>
              {rows.map((r) => (
                <tr key={r.no} className="border-b border-ink/10 last:border-0">
                  <td className="tabular w-9 border-r border-ink/10 px-2 py-1.5 text-right text-ink/60">
                    {r.no}.
                  </td>
                  <td className="px-2 py-1.5 text-ink">{r.w}</td>
                  <td className="px-2 py-1.5 text-ink/80">{r.b ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <div className="silk mb-1.5 flex items-center justify-between text-ink/70">
          <span>POSITION · FEN</span>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(pgn || fen).then(
                () => {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1600);
                },
                () => setCopied(false),
              );
            }}
            className="silk text-phos-dim transition-colors hover:text-ink"
          >
            {copied ? "PGN COPIED" : "COPY PGN"}
          </button>
        </div>
        <div className="break-all border border-ink/15 bg-abs-100/50 px-2 py-2 font-mono text-[9.5px] leading-[1.5] text-ink/75">
          {fen}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <RailButton label="UNDO" onClick={onUndo} disabled={!canUndo} />
        <RailButton label="FLIP VIEW" onClick={onFlip} />
        <RailButton label="RESET CAM" onClick={onCam} />
        <RailButton label="NEW GAME" onClick={onNew} />
        <RailButton label="RESIGN" onClick={onResign} disabled={gameOver} tone="warn" />
        <RailButton label="MAIN MENU" onClick={onMenu} />
      </div>
    </aside>
  );
}

function RailButton({
  label,
  onClick,
  disabled,
  tone = "default",
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: "default" | "warn";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`silk raised px-2 py-3 transition-colors duration-150 disabled:opacity-40 ${
        tone === "warn"
          ? "text-warn hover:bg-warn hover:text-abs-100"
          : "text-ink/75 hover:bg-ink hover:text-phos"
      }`}
    >
      {label}
    </button>
  );
}

/* --------------------------------------------------------------- dialogs */

export function ResultDialog({
  title,
  method,
  detail,
  onRematch,
  onMenu,
}: {
  title: string;
  method: string;
  detail: string;
  onRematch: () => void;
  onMenu: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-[#12140d]/72">
      <div className="flex min-h-full items-center justify-center px-4 py-8">
      <div className="relative w-full max-w-md border-2 border-ink/70 bg-abs-200 p-7 shadow-[0_30px_90px_rgba(10,9,6,0.6)]">
        <Screws />
        <div className="silk mb-4 flex items-center gap-2 text-ink/60">
          <span className="h-2 w-2 rounded-full bg-warn" />
          SYSTEM MESSAGE
        </div>
        <h2 className="font-display text-[38px] font-bold leading-[0.92] tracking-[-0.035em] text-ink">
          {title}
        </h2>
        <div className="silk-lg mt-3 text-phos-dim">{method}</div>
        <p className="mt-4 border-t border-ink/15 pt-4 font-mono text-[12px] leading-relaxed text-ink/75">
          {detail}
        </p>
        <div className="mt-6 flex gap-2">
          <button
            type="button"
            onClick={onRematch}
            className="silk flex-1 bg-ink py-3.5 text-phos transition-colors hover:bg-[#12160f]"
          >
            REMATCH
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="silk raised flex-1 py-3.5 text-ink/80 transition-colors hover:bg-ink hover:text-phos"
          >
            MAIN MENU
          </button>
        </div>
      </div>
      </div>
    </div>
  );
}

export function SysInfo({
  open,
  onClose,
  stats,
  authentic,
  loadLabel,
}: {
  open: boolean;
  onClose: () => void;
  stats: { label: string; value: string }[];
  authentic: boolean | null;
  loadLabel: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#0f110b]/82 px-4 py-8">
      <div className="mx-auto max-w-3xl border border-abs-100/20 bg-abs-200 p-6 shadow-[0_30px_90px_rgba(0,0,0,0.55)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="silk text-ink/70">DIAGNOSTIC · GLB FORENSIC INSPECTION</div>
            <h2 className="mt-2 font-display text-[32px] font-bold leading-none tracking-tight text-ink">
              RETROPC_CHESS.GLB
            </h2>
            <div className="silk mt-2 text-phos-dim">
              {authentic === null ? "LOADING" : authentic ? "AUTHENTIC MODEL IN USE" : "FALLBACK SET IN USE"} ·{" "}
              {loadLabel}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="silk raised px-4 py-3 text-ink/75 hover:bg-ink hover:text-phos"
          >
            CLOSE
          </button>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-2 border-y border-ink/15 py-4 sm:grid-cols-3">
          {stats.map((s) => (
            <div key={s.label} className="flex items-baseline justify-between gap-2">
              <div className="silk text-ink/68">{s.label}</div>
              <div className="tabular font-mono text-[11px] text-ink">{s.value}</div>
            </div>
          ))}
        </div>

        <div className="mt-5 space-y-3 font-mono text-[11.5px] leading-relaxed text-ink/75">
          <p>
            The container is a glTF 2.0 binary exported from Sketchfab
            (&quot;RetroPC Chess&quot; by dark_igorek, CC-BY 4.0). Its scene graph
            holds <strong>33 individually addressed meshes</strong> — one board and
            exactly 32 computer-themed pieces — so the set can be cloned per instance
            without ever merging or re-authoring geometry.
          </p>
          <p>
            Node transforms are identity: every placement is baked into vertex data.
            Reading the board&apos;s POSITION accessor reveals grooves at
            x = ±0.032, ±1.032, ±2.032, ±3.032, ±4.032, which fixes the lattice at{" "}
            <strong>1.008 units per square</strong> with a 0.515-unit frame. The
            board&apos;s UV atlas carries the algebraic labels — files A–H vary along
            the model&apos;s Z axis, ranks 1–8 along X — and the mirrored knights
            confirm the playing axis. Every square in the game maps to that lattice
            exactly.
          </p>
          <p>
            Performance: geometry and materials are shared across clones, one GLB is
            ever fetched, shadows use a single 2048² directional map, and the
            environment is generated in-code so nothing else is requested at runtime.
          </p>
        </div>
      </div>
    </div>
  );
}
