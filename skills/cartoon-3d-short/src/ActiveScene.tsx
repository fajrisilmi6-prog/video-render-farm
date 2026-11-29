import React, {useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {useCurrentFrame} from "remotion";
import * as THREE from "three";
import {Pen, KID, bodyFront, townsfolk, type Outfit} from "./_bridge/toon";
import type {JobSegment, SceneTiming} from "./types";

type Props = {sceneTimings: SceneTiming[]; segments: JobSegment[]};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {const u = clamp01(v); return u * u * (3 - 2 * u);};

/** 2D ink-outlined billboard from the copied claude-animated-shorts toon.ts Pen API. */
const makeCharacter = (outfit: Outfit, seed: number): THREE.CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = 600;
  canvas.height = 1000;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("Canvas 2D tidak tersedia untuk karakter kartun");
  g.clearRect(0, 0, 600, 1000);
  const pen = new Pen(g);
  pen.ol = 12;
  bodyFront(pen, outfit, {mode: "stroll", phase: 0, expr: "smile", seed, light: (-120 * Math.PI) / 180});
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
};

const InkBox: React.FC<{
  position: [number, number, number];
  size: [number, number, number];
  color: string;
}> = ({position, size, color}) => (
  <group position={position}>
    <mesh scale={[1.025, 1.025, 1.025]}>
      <boxGeometry args={size} />
      <meshBasicMaterial color="#150f1c" side={THREE.BackSide} />
    </mesh>
    <mesh castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshLambertMaterial color={color} flatShading />
    </mesh>
  </group>
);

/**
 * Deterministic low-poly world + ink billboards. Every transform is computed from
 * useCurrentFrame() only. No useFrame, no Date.now(), no Math.random().
 * A job may override this file with its own Scene.tsx (same props contract).
 */
const ActiveScene: React.FC<Props> = ({sceneTimings, segments}) => {
  const frame = useCurrentFrame();
  const {camera} = useThree();
  const timings = sceneTimings.length ? sceneTimings : [{id: "scene", start_frame: 0, end_frame: 100000, duration_frames: 100000}];
  let index = timings.findIndex((t) => frame >= t.start_frame && frame < t.end_frame);
  if (index < 0) index = timings.length - 1;
  const shot = timings[index];
  const local = smooth((frame - shot.start_frame) / Math.max(1, shot.end_frame - shot.start_frame));

  const rigs: {pos: [number, number, number]; look: [number, number, number]; fov: number}[] = [
    {pos: [0, 3.6, 9.2], look: [0, 1.65, 0], fov: 42},
    {pos: [1.1, 2.8, 6.6], look: [0, 1.55, 0], fov: 38},
    {pos: [-0.8, 2.25, 4.9], look: [0, 1.45, 0], fov: 35},
  ];
  const rig = rigs[index % rigs.length];
  const push = 1 - 0.045 * local;
  camera.position.set(rig.pos[0] * push, rig.pos[1] * push, rig.pos[2] * push);
  camera.lookAt(rig.look[0], rig.look[1], rig.look[2]);
  camera.rotation.z = 0.014 * Math.sin(frame * 0.031 + index) * (index % 2 ? -1 : 1);
  if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
    (camera as THREE.PerspectiveCamera).fov = rig.fov - 1.5 * local;
    (camera as THREE.PerspectiveCamera).updateProjectionMatrix();
  }

  const cast = (segments.length ? segments : [{id: "hero", text: "", character: "kid" as const}]).slice(0, 3);
  const textures = useMemo(
    () => cast.map((segment, i) => {
      const outfit: Outfit = segment.character === "townsfolk" ? townsfolk(i + 1) : segment.character === "adult" ? townsfolk(i + 3) : KID;
      return makeCharacter(outfit, i + 7);
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(cast.map((s) => s.character))],
  );

  return (
    <>
      <color attach="background" args={["#8fc9f2"]} />
      <fog attach="fog" args={["#bcd8ec", 18, 55]} />
      <hemisphereLight args={["#d9eeff", "#6d8a55", 1.35]} />
      <directionalLight position={[-4, 8, 5]} intensity={2.2} color="#fff0d4" />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[90, 90]} />
        <meshLambertMaterial color="#93c96f" flatShading />
      </mesh>
      <InkBox position={[-4.6, 1.7, -4]} size={[2.3, 3.4, 2.2]} color="#e9c98f" />
      <InkBox position={[4.7, 2.1, -5.2]} size={[2.6, 4.2, 2.4]} color="#d98f70" />
      <InkBox position={[7.5, 1.3, -8]} size={[2.0, 2.6, 2.0]} color="#e7d9b8" />
      <InkBox position={[-8, 1.1, -9]} size={[2.4, 2.2, 2.0]} color="#b7cf8e" />

      {textures.map((texture, i) => (
        <sprite key={i} position={[(i - (textures.length - 1) / 2) * 1.55, 1.25, 0]} scale={[1.55, 2.58, 1]}>
          <spriteMaterial map={texture} transparent depthWrite={false} />
        </sprite>
      ))}
    </>
  );
};

export default ActiveScene;
