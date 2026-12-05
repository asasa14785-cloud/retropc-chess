import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MESHES, MODEL_URL, type MeshRecord } from "../chess/inventory";
import type { PieceKind, Side } from "../chess/coords";

export type ProtoMap = Record<Side, Partial<Record<PieceKind, THREE.Object3D>>>;

export interface ModelBundle {
  board: THREE.Object3D | null;
  prototypes: ProtoMap;
  /** true when the real GLB is in use, false when the procedural set is active */
  authentic: boolean;
  found: MeshRecord[];
  error?: string;
  bytes: number;
}

/**
 * Loads `retropc_chess.glb` exactly once, reports download progress and extracts
 * one reusable prototype per (side, piece-type) from the 33 addressed meshes.
 * Geometry and materials are shared across clones — no copies of the GLB are ever
 * created, and no mesh is destructively merged or re-authored.
 */
let cache: Promise<ModelBundle> | null = null;

/** Invalidates the single in-flight / completed load so a retry can re-fetch. */
export function resetModelCache() {
  cache = null;
}

export function loadRetroModel(
  onProgress: (ratio: number, label: string) => void,
): Promise<ModelBundle> {
  if (cache) return cache;
  cache = new Promise((resolve) => {
    const loader = new GLTFLoader();
    let settled = false;
    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      resolve({
        board: null,
        prototypes: { w: {}, b: {} },
        authentic: false,
        found: [],
        error: message,
        bytes: 0,
      });
    };

    const guard = setTimeout(() => fail("Timed out fetching the RetroPC model."), 90_000);

    try {
      loader.load(
        MODEL_URL,
        (gltf) => {
          if (settled) return;
          settled = true;
          clearTimeout(guard);

          const meshes = new Map<string, THREE.Mesh>();
          gltf.scene.traverse((o) => {
            const mesh = o as THREE.Mesh;
            if (mesh.isMesh) {
              mesh.castShadow = true;
              mesh.receiveShadow = true;
              mesh.frustumCulled = true;
              meshes.set(mesh.name, mesh);
            }
          });

          const prototypes: ProtoMap = { w: {}, b: {} };
          const found: MeshRecord[] = [];
          let board: THREE.Object3D | null = null;

          for (const record of MESHES) {
            const mesh = meshes.get(record.mesh);
            if (!mesh) continue;
            found.push(record);
            if (record.role === "board") {
              board = mesh;
              continue;
            }
            const side = record.side as Side;
            const kind = record.role === "pawn" ? "p" : record.role === "knight" ? "n" : record.role === "bishop" ? "b" : record.role === "rook" ? "r" : record.role === "queen" ? "q" : "k";
            if (!prototypes[side][kind]) prototypes[side][kind] = mesh;
          }

          resolve({ board, prototypes, authentic: true, found, bytes: 82_782_036 });
        },
        (e) => {
          if (settled) return;
          const total = e.total || 82_782_036;
          const ratio = Math.min(0.99, e.loaded / total);
          onProgress(ratio, `${(e.loaded / 1_048_576).toFixed(1)} / ${(total / 1_048_576).toFixed(1)} MB`);
        },
        (err) => {
          clearTimeout(guard);
          fail(err instanceof Error ? err.message : "The RetroPC model could not be loaded.");
        },
      );
    } catch (err) {
      clearTimeout(guard);
      fail(err instanceof Error ? err.message : "The RetroPC model could not be loaded.");
    }
  });
  return cache;
}

/** Soft studio environment built in-code — no network fetch at runtime. */
export function makeEnvironmentTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, "#2b3226");
  g.addColorStop(0.34, "#6f7660");
  g.addColorStop(0.52, "#9b9276");
  g.addColorStop(0.72, "#4a4433");
  g.addColorStop(1, "#14120c");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 8, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
