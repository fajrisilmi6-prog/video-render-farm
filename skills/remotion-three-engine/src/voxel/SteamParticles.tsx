import React, {useMemo} from 'react';
import {useCurrentFrame} from 'remotion';
import * as THREE from 'three';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export const SteamParticles: React.FC<{
  position: [number, number, number];
  seed?: number;
  count?: number;
  loopFrames?: number;
  spreadX?: number;
  spreadZ?: number;
  rise?: number;
  size?: number;
  color?: string;
}> = ({
  position,
  seed = 7,
  count = 12,
  loopFrames = 50,
  spreadX = 0.22,
  spreadZ = 0.18,
  rise = 0.85,
  size = 0.08,
  color = '#dbe7ff',
}) => {
  const frame = useCurrentFrame();

  // Deterministic offsets (no Math.random)
  const offsets = useMemo(() => {
    const arr: {ox: number; oz: number; delay: number}[] = [];
    for (let i = 0; i < count; i += 1) {
      const a = i * 12.9898 + seed * 78.233;
      const ox = Math.sin(a) * spreadX;
      const oz = Math.cos(a * 0.73) * spreadZ;
      const delay = Math.floor(((Math.sin(a * 1.31) + 1) / 2) * loopFrames);
      arr.push({ox, oz, delay});
    }
    return arr;
  }, [count, seed, spreadX, spreadZ, loopFrames]);

  const mats = useMemo(() => {
    // Create once to avoid material allocations every frame
    return offsets.map(() => {
      const m = new THREE.MeshStandardMaterial({
        color,
        transparent: true,
        opacity: 1.0,
        roughness: 0.25,
        metalness: 0.0,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        emissive: color,
        emissiveIntensity: 3.2,
      });
      return m;
    });
  }, [offsets, color]);

  return (
    <group>
      {offsets.map((o, i) => {
        const local = (frame + o.delay + seed) % loopFrames;
        const t = local / loopFrames; // 0..1

        const y = position[1] + t * rise;
        const x = position[0] + o.ox * (0.25 + 0.75 * (1 - t));
        const z = position[2] + o.oz * (0.25 + 0.75 * (1 - t));

        // opacity: keep visible, don't fade to near-zero
        const opacity = 0.25 + 0.75 * (1 - t);
        const puff = 1 + (1 - t) * 0.55;

        const geoArgs: [number, number, number] = [
          size * puff,
          size * puff * 1.1,
          size * 0.9,
        ];

        const mat = mats[i];
        mat.opacity = clamp01(opacity);
        // avoid fog washing steam
        (mat as any).fog = false;

        return (
          <mesh key={i} position={[x, y, z]} material={mat}>
            <boxGeometry args={geoArgs} />
          </mesh>
        );
      })}
    </group>
  );
};
