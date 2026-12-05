/**
 * RetroPC Chess — board coordinate system.
 *
 * Derived from a forensic read of `retropc_chess.glb` (Sketchfab "RetroPC Chess",
 * dark_igorek, CC-BY 4.0). The exported board mesh `Object_4` has a bounding box of
 *   X: -4.547 .. 4.547   Y: -0.182 .. 0.077   Z: -4.547 .. 4.547
 * and its vertex lattice exposes grooves at x = +-0.032, +-1.032, +-2.032, +-3.032,
 * +-4.032 (plus the frame bevels at +-4.513..4.547 and the +-0.968/+-1.008 groove
 * walls). That resolves unambiguously to:
 *
 *   playing area  : 8.064 units across, centred on the origin
 *   square size   : 1.008 units
 *   square centres: -3.528 + 1.008 * index
 *   top surface   : y = 0.077
 *   frame         : 4.032 .. 4.547 on every side
 *
 * The piece meshes are all authored around their own local origin with the base at
 * their bounding-box minimum Y, so each piece is lifted by `PIECE_BASE[type]` to sit
 * flush on the board.
 *
 * Knights are mirrored along X between colours (`knight_b` bbox X -0.525..0.530,
 * `knight_w` bbox X -0.530..0.525), which means the model's forward axis for a side
 * is +-X. We therefore rotate every object by -90 degrees about Y so that the model's
 * +X becomes the scene's +Z, giving the conventional layout: white on rank 1 at +Z,
 * black on rank 8 at -Z, a-file at -X.
 */

export const SQ = 1.008;
export const BOARD_HALF = 4.032;
export const BOARD_TOP = 0.077;
export const BOARD_FRAME = 4.547;
export const MODEL_ROTATION_Y = -Math.PI / 2;

/** Distance from the board surface to each piece type's local origin. */
export const PIECE_BASE: Record<PieceKind, number> = {
  p: 0.329,
  n: 0.789,
  b: 0.581,
  r: 0.898,
  q: 0.624,
  k: 0.614,
};

/** Approximate silhouette height of each piece, used for capture tray stacking. */
export const PIECE_HEIGHT: Record<PieceKind, number> = {
  p: 0.659,
  n: 1.357,
  b: 1.41,
  r: 1.327,
  q: 1.534,
  k: 1.522,
};

export type PieceKind = "p" | "n" | "b" | "r" | "q" | "k";
export type Side = "w" | "b";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export function fileIndex(square: string): number {
  return square.charCodeAt(0) - 97;
}

export function rankIndex(square: string): number {
  return square.charCodeAt(1) - 49;
}

export function squareName(file: number, rank: number): string {
  return String.fromCharCode(97 + file) + String(rank + 1);
}

/** Algebraic square -> world-space centre of that square, on the board surface. */
export function squareToWorld(square: string): Vec3 {
  return {
    x: -3.528 + SQ * fileIndex(square),
    y: BOARD_TOP,
    z: 3.528 - SQ * rankIndex(square),
  };
}

/** World-space point (y ignored) -> algebraic square, or null when off-board. */
export function worldToSquare(x: number, z: number): string | null {
  const f = Math.round((x + 3.528) / SQ);
  const r = Math.round((3.528 - z) / SQ);
  if (f < 0 || f > 7 || r < 0 || r > 7) return null;
  return squareName(f, r);
}

/** Position a piece should occupy: square centre, lifted onto the board. */
export function piecePosition(square: string, kind: PieceKind, baseY?: number): Vec3 {
  const w = squareToWorld(square);
  return { x: w.x, y: BOARD_TOP + (baseY ?? PIECE_BASE[kind]), z: w.z };
}

export const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
export const RANKS = ["1", "2", "3", "4", "5", "6", "7", "8"];
export const ALL_SQUARES: string[] = RANKS.flatMap((r) => FILES.map((f) => f + r));
