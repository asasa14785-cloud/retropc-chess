/**
 * Forensic inventory of `retropc_chess.glb`, produced by parsing the GLB container
 * directly (JSON chunk + accessor min/max over the BIN chunk).
 *
 * Container : glTF 2.0, generator "Sketchfab-16.72.0"
 * Author    : dark_igorek (https://sketchfab.com/dark_igorek), CC-BY 4.0
 * Source    : sketchfab.com/3d-models/retropc-chess-31e657b251b546e69e6ae312fc0bf66a
 * Extensions: KHR_materials_emissive_strength
 * Chunks    : JSON 67,112 bytes | BIN 82,714,896 bytes | total 82,782,036 bytes
 *
 * Scene graph: Sketchfab_model > root > GLTF_SceneRootNode > 33 leaf pairs.
 * Every piece is a separately addressable node carrying its own mesh, so no
 * destructive splitting is required — the objects are simply cloned at runtime and
 * re-positioned. Node transforms are identity: all placement is baked into the
 * vertex data, which is why the board lattice could be read straight out of the
 * POSITION accessor.
 */

export interface MeshRecord {
  node: string;
  mesh: string;
  material: string;
  verts: number;
  tris: number;
  size: [number, number, number];
  /** Local bounding-box minimum Y — the piece's resting base. */
  minY: number;
  role: "board" | "king" | "queen" | "rook" | "bishop" | "knight" | "pawn";
  side: "w" | "b" | null;
}

export const MODEL_URL =
  "https://raw.githubusercontent.com/asasa14785-cloud/retropc-chess/main/retropc_chess.glb";

export const MODEL_STATS = {
  fileBytes: 82_782_036,
  binBytes: 82_714_896,
  jsonBytes: 67_112,
  nodes: 69,
  meshes: 33,
  materials: 13,
  textures: 41,
  images: 41,
  accessors: 266,
  vertices: 152_515,
  triangles: 213_562,
  animations: 0,
  generator: "Sketchfab-16.72.0",
  license: "CC-BY 4.0 — dark_igorek (Sketchfab)",
  source:
    "sketchfab.com/3d-models/retropc-chess-31e657b251b546e69e6ae312fc0bf66a",
};

const rec = (
  node: string,
  mesh: string,
  material: string,
  verts: number,
  tris: number,
  size: [number, number, number],
  minY: number,
  role: MeshRecord["role"],
  side: MeshRecord["side"],
): MeshRecord => ({ node, mesh, material, verts, tris, size, minY, role, side });

export const MESHES: MeshRecord[] = [
  rec("board_4", "Object_4", "board_mat", 2585, 2110, [9.095, 0.259, 9.095], -0.182, "board", null),
  rec("king_b_5", "Object_5", "king_b_mat", 7324, 9556, [0.898, 1.522, 0.898], -0.614, "king", "b"),
  rec("king_w_6", "Object_6", "king_w_mat", 7324, 9556, [0.898, 1.522, 0.898], -0.614, "king", "w"),
  rec("queen_b_30", "Object_27", "queen_b_mat", 24187, 34102, [0.908, 1.534, 0.877], -0.624, "queen", "b"),
  rec("queen_w_31", "Object_28", "queen_w_mat", 24187, 34102, [0.908, 1.534, 0.877], -0.624, "queen", "w"),
  rec("rook_b_32", "Object_29", "rook_b_mat", 7466, 11308, [0.898, 1.327, 0.898], -0.898, "rook", "b"),
  rec("rook_b.001_33", "Object_30", "rook_b_mat", 7466, 11308, [0.898, 1.327, 0.898], -0.898, "rook", "b"),
  rec("rook_w_34", "Object_31", "rook_w_mat", 7466, 11308, [0.898, 1.327, 0.898], -0.898, "rook", "w"),
  rec("rook_w.001_35", "Object_32", "rook_w_mat", 7466, 11308, [0.898, 1.327, 0.898], -0.898, "rook", "w"),
  rec("bishop_b_0", "Object_0", "bishop_b_mat", 3900, 6262, [0.898, 1.41, 0.898], -0.581, "bishop", "b"),
  rec("bishop_b.001_1", "Object_1", "bishop_b_mat", 3900, 6262, [0.898, 1.41, 0.898], -0.581, "bishop", "b"),
  rec("bishop_w_2", "Object_2", "bishop_w_mat", 3900, 6262, [0.898, 1.41, 0.898], -0.581, "bishop", "w"),
  rec("bishop_w.001_3", "Object_3", "bishop_w_mat", 3900, 6262, [0.898, 1.41, 0.898], -0.581, "bishop", "w"),
  rec("knight_b_7", "Object_7", "knight_b_mat", 6721, 8336, [1.054, 1.357, 0.898], -0.789, "knight", "b"),
  rec("knight_b.001_8", "Object_8", "knight_b_mat", 6721, 8336, [1.054, 1.357, 0.898], -0.789, "knight", "b"),
  rec("knight_w_9", "Object_9", "knight_w_mat", 6721, 8336, [1.054, 1.357, 0.898], -0.789, "knight", "w"),
  rec("knight_w.001_10", "Object_10", "knight_w_mat", 6721, 8336, [1.054, 1.357, 0.898], -0.789, "knight", "w"),
  rec("pawn_b_15", "Object_12", "pawb_b_mat", 910, 1282, [0.624, 0.659, 0.624], -0.329, "pawn", "b"),
  rec("pawn_b.001_16", "Object_13", "pawb_b_mat", 910, 1282, [0.624, 0.659, 0.624], -0.329, "pawn", "b"),
  rec("pawn_b.002_17", "Object_14", "pawb_b_mat", 910, 1282, [0.624, 0.659, 0.624], -0.329, "pawn", "b"),
  rec("pawn_b.003_18", "Object_15", "pawb_b_mat", 910, 1282, [0.624, 0.659, 0.624], -0.329, "pawn", "b"),
  rec("pawn_b.004_19", "Object_16", "pawb_b_mat", 910, 1282, [0.624, 0.659, 0.624], -0.329, "pawn", "b"),
  rec("pawn_b.005_20", "Object_17", "pawb_b_mat", 910, 1282, [0.624, 0.659, 0.624], -0.329, "pawn", "b"),
  rec("pawn_b.006_14", "Object_11", "pawb_b_mat", 910, 1282, [0.624, 0.659, 0.624], -0.329, "pawn", "b"),
  rec("pawn_b.007_21", "Object_18", "pawb_b_mat", 910, 1282, [0.624, 0.659, 0.624], -0.329, "pawn", "b"),
  rec("pawn_w_22", "Object_19", "pawb_w_mat", 910, 1282, [0.624, 0.659, 0.624], -0.329, "pawn", "w"),
  rec("pawn_w.001_23", "Object_20", "pawb_w_mat", 910, 1282, [0.624, 0.659, 0.624], -0.329, "pawn", "w"),
  rec("pawn_w.002_24", "Object_21", "pawb_w_mat", 910, 1282, [0.624, 0.659, 0.624], -0.329, "pawn", "w"),
  rec("pawn_w.003_25", "Object_22", "pawb_w_mat", 910, 1282, [0.624, 0.659, 0.624], -0.329, "pawn", "w"),
  rec("pawn_w.004_26", "Object_23", "pawb_w_mat", 910, 1282, [0.624, 0.659, 0.624], -0.329, "pawn", "w"),
  rec("pawn_w.005_27", "Object_24", "pawb_w_mat", 910, 1282, [0.624, 0.659, 0.624], -0.329, "pawn", "w"),
  rec("pawn_w.006_28", "Object_25", "pawb_w_mat", 910, 1282, [0.624, 0.659, 0.624], -0.329, "pawn", "w"),
  rec("pawn_w.007_29", "Object_26", "pawb_w_mat", 910, 1282, [0.624, 0.659, 0.624], -0.329, "pawn", "w"),
];

export const MESH_BY_ROLE: Record<string, string> = MESHES.reduce(
  (acc, m) => {
    if (m.side) acc[`${m.side}-${m.role}`] = m.mesh;
    return acc;
  },
  {} as Record<string, string>,
);

export const TOTALS = MESHES.reduce(
  (a, m) => ({ verts: a.verts + m.verts, tris: a.tris + m.tris }),
  { verts: 0, tris: 0 },
);
