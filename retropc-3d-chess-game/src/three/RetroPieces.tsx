import { useMemo } from "react";
import * as THREE from "three";
import type { PieceKind, Side } from "../chess/coords";

/**
 * Procedural RetroPC piece set.
 *
 * This is the graceful-degradation path: if `retropc_chess.glb` cannot be fetched
 * the game stays fully playable with computer-themed pieces built from the same
 * design language — beige ABS cases, dark phosphor screens, indicator LEDs — so the
 * board never turns into generic Staunton shapes.
 */

export interface RetroMaterials {
  case: THREE.Material;
  trim: THREE.Material;
  screen: THREE.Material;
  led: THREE.Material;
  vent: THREE.Material;
}

export function makeRetroMaterials(): RetroMaterials {
  const mk = (color: string, roughness: number, metalness = 0.04) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  return {
    case: mk("#d7cdb1", 0.66),
    trim: mk("#b3a888", 0.72),
    screen: new THREE.MeshStandardMaterial({
      color: "#0c110d",
      roughness: 0.22,
      metalness: 0.18,
      emissive: new THREE.Color("#16351f"),
      emissiveIntensity: 0.8,
    }),
    led: new THREE.MeshStandardMaterial({
      color: "#7dff9e",
      emissive: new THREE.Color("#4fe07a"),
      emissiveIntensity: 2.4,
      roughness: 0.35,
    }),
    vent: mk("#5d5644", 0.85),
  };
}

interface PieceProps {
  kind: PieceKind;
  side: Side;
  materials: RetroMaterials;
}

function Led({ y, x = 0, z = 0, r = 0.075, materials }: { y: number; x?: number; z?: number; r?: number; materials: RetroMaterials }) {
  return (
    <mesh position={[x, y, z]} material={materials.led} castShadow>
      <cylinderGeometry args={[r, r, 0.05, 12]} />
    </mesh>
  );
}

export function RetroPiece({ kind, side, materials }: PieceProps) {
  const led = useMemo(() => {
    if (side === "w") return materials.led;
    return new THREE.MeshStandardMaterial({
      color: "#ffc36b",
      emissive: new THREE.Color("#e8a33d"),
      emissiveIntensity: 2.4,
      roughness: 0.35,
    });
  }, [side, materials]);
  const m = { ...materials, led };

  switch (kind) {
    case "p":
      return (
        <group>
          <mesh position={[0, 0.05, 0]} material={m.case} castShadow receiveShadow>
            <cylinderGeometry args={[0.3, 0.32, 0.1, 20]} />
          </mesh>
          <mesh position={[0, 0.26, 0]} material={m.case} castShadow>
            <cylinderGeometry args={[0.21, 0.25, 0.32, 16]} />
          </mesh>
          <mesh position={[0, 0.46, 0]} material={m.trim} castShadow>
            <boxGeometry args={[0.36, 0.11, 0.36]} />
          </mesh>
          <Led y={0.58} materials={m} r={0.062} />
        </group>
      );

    case "r":
      return (
        <group>
          <mesh position={[0, 0.05, 0]} material={m.trim} castShadow receiveShadow>
            <boxGeometry args={[0.66, 0.1, 0.66]} />
          </mesh>
          <mesh position={[0, 0.62, 0]} material={m.case} castShadow>
            <boxGeometry args={[0.56, 1.05, 0.56]} />
          </mesh>
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} position={[0, 0.36 + i * 0.17, 0.286]} material={m.vent}>
              <boxGeometry args={[0.38, 0.075, 0.012]} />
            </mesh>
          ))}
          <mesh position={[0, 1.18, 0]} material={m.trim} castShadow>
            <boxGeometry args={[0.62, 0.12, 0.62]} />
          </mesh>
          <Led y={1.3} materials={m} />
        </group>
      );

    case "n":
      return (
        <group>
          <mesh position={[0, 0.06, 0]} material={m.trim} castShadow receiveShadow>
            <cylinderGeometry args={[0.33, 0.35, 0.12, 20]} />
          </mesh>
          <mesh position={[0, 0.24, 0]} material={m.case} castShadow>
            <boxGeometry args={[0.26, 0.28, 0.26]} />
          </mesh>
          <group position={[0, 0.78, 0.02]} rotation={[-0.16, 0.32, 0]}>
            <mesh material={m.case} castShadow>
              <boxGeometry args={[0.82, 0.66, 0.62]} />
            </mesh>
            <mesh position={[0, 0.015, 0.318]} material={m.screen}>
              <boxGeometry args={[0.64, 0.48, 0.02]} />
            </mesh>
            <mesh position={[0, 0.37, 0]} material={m.trim} castShadow>
              <boxGeometry args={[0.86, 0.1, 0.66]} />
            </mesh>
            {/* the "beak" that reads as a horse head in silhouette */}
            <mesh position={[0.42, -0.06, 0.12]} rotation={[0, 0, -0.22]} material={m.case} castShadow>
              <boxGeometry args={[0.3, 0.22, 0.3]} />
            </mesh>
            <mesh position={[0.28, 0.44, -0.06]} rotation={[0, 0, -0.34]} material={m.trim} castShadow>
              <boxGeometry args={[0.1, 0.3, 0.14]} />
            </mesh>
          </group>
        </group>
      );

    case "b":
      return (
        <group>
          <mesh position={[0, 0.05, 0]} material={m.trim} castShadow receiveShadow>
            <cylinderGeometry args={[0.31, 0.33, 0.1, 20]} />
          </mesh>
          <mesh position={[0, 0.58, 0]} material={m.case} castShadow>
            <boxGeometry args={[0.44, 0.98, 0.44]} />
          </mesh>
          <mesh position={[0, 0.78, 0.223]} material={m.vent}>
            <boxGeometry args={[0.3, 0.1, 0.012]} />
          </mesh>
          <mesh position={[0, 1.14, 0]} material={m.case} castShadow>
            <sphereGeometry args={[0.23, 18, 14]} />
          </mesh>
          <mesh position={[0, 1.2, 0]} rotation={[0, 0, 0.62]} material={m.vent}>
            <boxGeometry args={[0.5, 0.045, 0.12]} />
          </mesh>
          <Led y={1.36} materials={m} r={0.058} />
        </group>
      );

    case "q":
      return (
        <group>
          <mesh position={[0, 0.06, 0]} material={m.trim} castShadow receiveShadow>
            <boxGeometry args={[0.7, 0.12, 0.7]} />
          </mesh>
          <mesh position={[0, 0.64, 0]} material={m.case} castShadow>
            <boxGeometry args={[0.54, 1.05, 0.54]} />
          </mesh>
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} position={[0, 1.14 + i * 0.09, 0]} material={m.trim} castShadow>
              <boxGeometry args={[0.6 - i * 0.07, 0.055, 0.6 - i * 0.07]} />
            </mesh>
          ))}
          {Array.from({ length: 7 }).map((_, i) => {
            const a = (i / 7) * Math.PI * 2;
            return <mesh key={i} position={[Math.cos(a) * 0.21, 1.6, Math.sin(a) * 0.21]} material={m.led}>
              <sphereGeometry args={[0.052, 10, 8]} />
            </mesh>;
          })}
          <mesh position={[0, 1.58, 0]} material={m.case} castShadow>
            <cylinderGeometry args={[0.16, 0.2, 0.12, 16]} />
          </mesh>
        </group>
      );

    case "k":
    default:
      return (
        <group>
          <mesh position={[0, 0.06, 0]} material={m.trim} castShadow receiveShadow>
            <cylinderGeometry args={[0.37, 0.39, 0.12, 22]} />
          </mesh>
          <mesh position={[0, 0.62, 0]} material={m.case} castShadow>
            <boxGeometry args={[0.88, 0.92, 0.72]} />
          </mesh>
          <mesh position={[0, 0.64, 0.368]} material={m.screen}>
            <boxGeometry args={[0.68, 0.62, 0.02]} />
          </mesh>
          <mesh position={[0, 1.12, 0]} material={m.trim} castShadow>
            <boxGeometry args={[0.94, 0.11, 0.78]} />
          </mesh>
          <mesh position={[0, 1.32, 0]} material={m.case} castShadow>
            <boxGeometry args={[0.11, 0.36, 0.11]} />
          </mesh>
          <mesh position={[0, 1.36, 0]} material={m.case} castShadow>
            <boxGeometry args={[0.32, 0.11, 0.11]} />
          </mesh>
          <Led y={1.02} x={0.38} z={0.36} r={0.052} materials={m} />
        </group>
      );
  }
}

/**
 * Procedural board used only when the supplied GLB is unreachable. The geometry
 * matches the forensically derived lattice exactly: 1.008-unit squares centred on
 * the origin, top surface at y = 0.077, frame out to 4.547.
 */
export function RetroBoard({ materials }: { materials: RetroMaterials }) {
  const SQ = 1.008;
  const light = useMemo(() => new THREE.MeshStandardMaterial({ color: "#cfc4a6", roughness: 0.62, metalness: 0.03 }), []);
  const dark = useMemo(() => new THREE.MeshStandardMaterial({ color: "#4b4436", roughness: 0.6, metalness: 0.04 }), []);
  const geo = useMemo(() => new THREE.BoxGeometry(SQ * 0.985, 0.12, SQ * 0.985), []);
  const squares = useMemo(() => {
    const out: { pos: [number, number, number]; dark: boolean }[] = [];
    for (let f = 0; f < 8; f++) {
      for (let r = 0; r < 8; r++) {
        out.push({ pos: [-3.528 + SQ * f, 0.017, 3.528 - SQ * r], dark: (f + r) % 2 === 0 });
      }
    }
    return out;
  }, []);

  return (
    <group>
      <mesh position={[0, -0.12, 0]} material={materials.trim} receiveShadow castShadow>
        <boxGeometry args={[9.095, 0.22, 9.095]} />
      </mesh>
      <mesh position={[0, -0.03, 0]} material={materials.case} receiveShadow>
        <boxGeometry args={[8.4, 0.16, 8.4]} />
      </mesh>
      {squares.map((s, i) => (
        <mesh key={i} geometry={geo} position={s.pos} material={s.dark ? dark : light} receiveShadow />
      ))}
    </group>
  );
}
