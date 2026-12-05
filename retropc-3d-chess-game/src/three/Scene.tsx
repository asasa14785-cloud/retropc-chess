import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useLoader, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import gsap from "gsap";
import labRoom from "../assets/lab-room.jpg";
import {
  BOARD_TOP,
  MODEL_ROTATION_Y,
  PIECE_BASE,
  type PieceKind,
  type Side,
  piecePosition,
  squareToWorld,
  worldToSquare,
} from "../chess/coords";
import type { PieceRecord } from "../game/useChessGame";
import { makeEnvironmentTexture, type ModelBundle } from "./assets";
import { RetroBoard, RetroPiece, makeRetroMaterials } from "./RetroPieces";

export const REDUCED =
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export interface CameraCommand {
  kind: "reset" | "flip";
  n: number;
}

export interface SceneProps {
  model: ModelBundle;
  registry: PieceRecord[];
  selected: string | null;
  legalTargets: ReadonlyMap<string, unknown>;
  lastMove: { from: string; to: string } | null;
  checkSquare: string | null;
  onSquarePress: (square: string | null) => void;
  onDragMove: (from: string, to: string) => void;
  interactive: boolean;
  cameraCmd: CameraCommand | null;
}

/* --------------------------------------------------------------- lighting */

function Studio() {
  const { scene } = useThree();
  const backdrop = useLoader(THREE.TextureLoader, labRoom);

  useEffect(() => {
    const env = makeEnvironmentTexture();
    scene.environment = env;
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [scene]);

  const backdropTexture = useMemo(() => {
    backdrop.colorSpace = THREE.SRGBColorSpace;
    backdrop.wrapS = THREE.RepeatWrapping;
    backdrop.repeat.set(3, 1);
    return backdrop;
  }, [backdrop]);

  return (
    <>
      <fog attach="fog" args={["#141710", 22, 62]} />
      <hemisphereLight args={["#c3cdb2", "#2b2519", 0.85]} />
      <ambientLight intensity={0.22} />
      <directionalLight
        position={[7.5, 13, 9]}
        intensity={2.5}
        color="#fff3dd"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={44}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={11}
        shadow-camera-bottom={-11}
        shadow-bias={-0.0006}
        shadow-normalBias={0.02}
      />
      <directionalLight position={[-10, 7, -7]} intensity={0.9} color="#8fb6ff" />
      <directionalLight position={[0, 5, -13]} intensity={1.15} color="#7dff9e" />

      <mesh position={[0, 7, 0]} rotation={[0, 0, 0]} receiveShadow={false}>
        <cylinderGeometry args={[30, 30, 26, 40, 1, true]} />
        <meshStandardMaterial
          map={backdropTexture}
          side={THREE.BackSide}
          color="#3a3d31"
          roughness={1}
          metalness={0}
          toneMapped
        />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.28, 0]} receiveShadow>
        <circleGeometry args={[30, 56]} />
        <meshStandardMaterial color="#15170f" roughness={0.96} metalness={0} />
      </mesh>
    </>
  );
}

/* ---------------------------------------------------------------- markers */

function Marker({
  square,
  color,
  size,
  opacity,
  y = 0.012,
  pulse = false,
}: {
  square: string;
  color: string;
  size: number;
  opacity: number;
  y?: number;
  pulse?: boolean;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const w = squareToWorld(square);
  useEffect(() => {
    if (!pulse || REDUCED || !ref.current) return;
    const tw = gsap.to(ref.current.scale, {
      x: 1.35,
      y: 1.35,
      z: 1.35,
      duration: 0.62,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
    });
    return () => {
      tw.kill();
    };
  }, [pulse]);
  return (
    <mesh ref={ref} position={[w.x, BOARD_TOP + y, w.z]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[size, 28]} />
      <meshBasicMaterial
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

/* --------------------------------------------------------------- piece 3D */

function PieceView({
  record,
  prototype,
  authentic,
  selected,
  onSelect,
  onDragStart,
  interactive,
  materials,
}: {
  record: PieceRecord;
  prototype?: THREE.Object3D;
  authentic: boolean;
  selected: boolean;
  onSelect: (square: string) => void;
  onDragStart: (id: string, square: string, group: THREE.Group, x: number, y: number) => void;
  interactive: boolean;
  materials: ReturnType<typeof makeRetroMaterials>;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const innerRef = useRef<THREE.Group>(null);
  const [gone, setGone] = useState(false);

  const clone = useMemo(() => {
    if (!prototype) return null;
    const c = prototype.clone(true);
    c.rotation.y = MODEL_ROTATION_Y;
    return c;
  }, [prototype]);

  const baseY = authentic ? PIECE_BASE[record.type as PieceKind] : 0;
  const target = piecePosition(record.square, record.type, baseY);

  useEffect(() => {
    const g = groupRef.current;
    if (!g || gone) return;
    if (REDUCED) {
      g.position.set(target.x, target.y, target.z);
      return;
    }
    gsap.to(g.position, {
      x: target.x,
      y: target.y,
      z: target.z,
      duration: 0.3,
      ease: "power2.out",
      overwrite: "auto",
    });
  }, [target.x, target.y, target.z, gone]);

  useEffect(() => {
    if (record.alive) {
      setGone(false);
      return;
    }
    const g = groupRef.current;
    if (!g) return;
    if (REDUCED) {
      setGone(true);
      return;
    }
    const tl = gsap.timeline({ onComplete: () => setGone(true) });
    tl.to(g.scale, { x: 0.02, y: 0.02, z: 0.02, duration: 0.3, ease: "back.in(1.8)" }, 0)
      .to(g.position, { y: g.position.y + 0.75, duration: 0.16, ease: "power2.out" }, 0)
      .to(g.position, { y: g.position.y - 1.4, duration: 0.22, ease: "power2.in" }, 0.14)
      .to(innerRef.current!.rotation, { y: Math.PI * 1.4, duration: 0.36 }, 0);
    return () => {
      tl.kill();
    };
  }, [record.alive]);

  useEffect(() => {
    const g = innerRef.current;
    if (!g || gone) return;
    gsap.to(g.position, { y: selected ? 0.36 : 0, duration: 0.22, ease: "power2.out" });
  }, [selected, gone]);

  // Restoring a piece after undo / restart must fully undo the capture animation.
  useEffect(() => {
    if (gone) return;
    const g = groupRef.current;
    if (!g) return;
    gsap.killTweensOf([g.scale, g.position]);
    gsap.set(g.scale, { x: 1, y: 1, z: 1 });
    gsap.set(g.position, { x: target.x, y: target.y, z: target.z });
    if (innerRef.current) {
      gsap.killTweensOf(innerRef.current.position);
      gsap.set(innerRef.current.position, { y: selected ? 0.36 : 0 });
      gsap.set(innerRef.current.rotation, { y: 0 });
    }
  }, [gone]);

  if (gone) return null;

  return (
    <group
      ref={groupRef}
      position={[target.x, target.y, target.z]}
      onPointerDown={(e: ThreeEvent<PointerEvent>) => {
        if (!interactive) return;
        e.stopPropagation();
        onSelect(record.square);
        onDragStart(
          record.id,
          record.square,
          groupRef.current!,
          e.nativeEvent.clientX,
          e.nativeEvent.clientY,
        );
      }}
      onPointerOver={(e) => {
        if (!interactive) return;
        e.stopPropagation();
        document.body.style.cursor = "grab";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "auto";
      }}
    >
      <group ref={innerRef}>
        {authentic && clone ? (
          <primitive object={clone} />
        ) : (
          <RetroPiece kind={record.type as PieceKind} side={record.color as Side} materials={materials} />
        )}
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ board */

function BoardSurface({
  model,
  materials,
  onSquarePress,
  interactive,
}: {
  model: ModelBundle;
  materials: ReturnType<typeof makeRetroMaterials>;
  onSquarePress: (square: string | null) => void;
  interactive: boolean;
}) {
  return (
    <group>
      {model.authentic && model.board ? (
        <primitive object={model.board} rotation-y={MODEL_ROTATION_Y} />
      ) : (
        <RetroBoard materials={materials} />
      )}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, BOARD_TOP + 0.004, 0]}
        onPointerDown={(e: ThreeEvent<PointerEvent>) => {
          if (!interactive) return;
          e.stopPropagation();
          onSquarePress(worldToSquare(e.point.x, e.point.z));
        }}
      >
        <planeGeometry args={[9.6, 9.6]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------ camera rig */

function CameraRig({ command }: { command: CameraCommand | null }) {
  const { camera, controls } = useThree();
  const flipped = useRef(false);

  useEffect(() => {
    if (!command) return;
    const cam = camera as THREE.PerspectiveCamera;
    if (command.kind === "flip") flipped.current = !flipped.current;
    else flipped.current = false;

    const sign = flipped.current ? -1 : 1;
    const dist = Math.hypot(cam.position.x, cam.position.z) || 16;
    const angle = Math.atan2(cam.position.x, cam.position.z);
    const nx = Math.sin(angle) * dist * sign;
    const nz = Math.cos(angle) * dist * sign;
    const ny = command.kind === "flip" ? cam.position.y : 11.4;

    if (REDUCED) {
      cam.position.set(nx, ny, nz);
      (controls as { update?: () => void } | null)?.update?.();
      return;
    }
    const proxy = { t: 0 };
    const from = cam.position.clone();
    const to = new THREE.Vector3(nx, ny, nz);
    const tw = gsap.to(proxy, {
      t: 1,
      duration: 0.75,
      ease: "power2.inOut",
      onUpdate: () => {
        cam.position.lerpVectors(from, to, proxy.t);
        (controls as { update?: () => void } | null)?.update?.();
      },
    });
    return () => {
      tw.kill();
    };
  }, [command, camera, controls]);

  return null;
}

/* ------------------------------------------------------------------ scene */

function SceneContents({
  model,
  registry,
  selected,
  legalTargets,
  lastMove,
  checkSquare,
  onSquarePress,
  onDragMove,
  interactive,
  cameraCmd,
}: SceneProps) {
  const materials = useMemo(() => makeRetroMaterials(), []);
  const { gl, camera, controls } = useThree();
  const drag = useRef<{
    id: string;
    from: string;
    group: THREE.Group;
    moved: boolean;
    x: number;
    y: number;
    y0: number;
  } | null>(null);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), -BOARD_TOP), []);
  const hit = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const el = gl.domElement;
    const ndc = new THREE.Vector2();

    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const rect = el.getBoundingClientRect();
      ndc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      const ray = new THREE.Raycaster();
      ray.setFromCamera(ndc, camera);
      if (ray.ray.intersectPlane(plane, hit)) {
        if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) d.moved = true;
        if (d.moved) {
          gsap.killTweensOf(d.group.position);
          d.group.position.x = hit.x;
          d.group.position.z = hit.z;
          d.group.position.y = BOARD_TOP + 0.55;
        }
      }
    };

    const up = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      drag.current = null;
      const rect = el.getBoundingClientRect();
      ndc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      const ray = new THREE.Raycaster();
      ray.setFromCamera(ndc, camera);
      if (d.moved) {
        const target = ray.ray.intersectPlane(plane, hit) ? worldToSquare(hit.x, hit.z) : null;
        if (target && target !== d.from) onDragMove(d.from, target);
        // Always settle back toward the origin square; a successful move re-tweens
        // the same transform from the state update that follows.
        const w = squareToWorld(d.from);
        gsap.to(d.group.position, {
          x: w.x,
          z: w.z,
          y: d.y0,
          duration: 0.26,
          ease: "power2.out",
          overwrite: "auto",
        });
      }
    };

    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [gl, camera, plane, hit, onDragMove]);

  const targetSquares = useMemo(() => [...legalTargets.keys()], [legalTargets]);

  return (
    <>
      <Studio />
      <CameraRig command={cameraCmd} />

      <BoardSurface model={model} materials={materials} onSquarePress={onSquarePress} interactive={interactive} />

      {lastMove && (
        <>
          <Marker square={lastMove.from} color="#e8a33d" size={0.42} opacity={0.28} y={0.008} />
          <Marker square={lastMove.to} color="#e8a33d" size={0.42} opacity={0.36} y={0.008} />
        </>
      )}

      {targetSquares.map((sq) => {
        const occupied = registry.some((r) => r.alive && r.square === sq);
        return occupied ? (
          <Marker key={sq} square={sq} color="#4fe07a" size={0.46} opacity={0.5} y={0.016} />
        ) : (
          <Marker key={sq} square={sq} color="#4fe07a" size={0.17} opacity={0.9} y={0.016} />
        );
      })}

      {checkSquare && (
        <Marker square={checkSquare} color="#d8452b" size={0.5} opacity={0.55} y={0.02} pulse />
      )}

      {registry.map((record) => (
        <PieceView
          key={record.id}
          record={record}
          prototype={model.prototypes[record.color]?.[record.type as PieceKind]}
          authentic={model.authentic}
          selected={selected === record.square && record.alive}
          onSelect={onSquarePress}
          onDragStart={(id, square, group, px, py) => {
            drag.current = {
              id,
              from: square,
              group,
              moved: false,
              x: px,
              y: py,
              y0: group.position.y,
            };
            if (controls) (controls as unknown as { enabled: boolean }).enabled = false;
            const onUp = () => {
              if (controls) (controls as unknown as { enabled: boolean }).enabled = true;
              window.removeEventListener("pointerup", onUp);
            };
            window.addEventListener("pointerup", onUp);
          }}
          interactive={interactive}
          materials={materials}
        />
      ))}
    </>
  );
}

export function Scene(props: SceneProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ fov: 36, position: [0, 11.4, 13.2], near: 0.4, far: 140 }}
      onCreated={({ gl, camera }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.06;
        camera.lookAt(0, 0.6, 0);
      }}
    >
      <Suspense fallback={null}>
        <SceneContents {...props} />
      </Suspense>
      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.075}
        rotateSpeed={0.62}
        zoomSpeed={0.75}
        minDistance={8.5}
        maxDistance={28}
        minPolarAngle={0.16}
        maxPolarAngle={1.43}
        target={[0, 0.6, 0]}
      />
    </Canvas>
  );
}
