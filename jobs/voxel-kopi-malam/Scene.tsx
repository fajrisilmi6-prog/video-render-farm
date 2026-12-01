import React, {useMemo} from 'react';
import {useCurrentFrame} from 'remotion';
import type {SceneTiming} from './types';

import {VoxelAtmosphere, WarmLamp} from './voxel/VoxelAtmosphere';
import {createSignTexture, createWoodPlankTexture} from './voxel/VoxelTextures';
import {VoxelCharacter, type VoxelPose} from './voxel/VoxelCharacter';
import {SteamParticles} from './voxel/SteamParticles';
import {ShotCamera, type ShotDef} from './voxel/ShotCamera';

// NOTE: File ini dicopy otomatis oleh workflow ke:
// skills/remotion-three-engine/src/ActiveScene.tsx
// Jadi relative import seharusnya pakai path berbasis itu.

type SceneProps = {
  sceneTimings: SceneTiming[];
};

const activeIndex = (timings: SceneTiming[], frame: number) => {
  for (let i = 0; i < timings.length; i += 1) {
    if (frame < timings[i].end_frame) return i;
  }
  return Math.max(0, timings.length - 1);
};

export default function Scene({sceneTimings}: SceneProps) {
  const frame = useCurrentFrame();
  const index = activeIndex(sceneTimings, frame);
  const activeScene = sceneTimings[index];
  const sceneId = activeScene?.id ?? 'hook';

  const woodTex = useMemo(() => {
    return createWoodPlankTexture('#7a5136', '#5c3a28');
  }, []);

  const signTex = useMemo(() => {
    return createSignTexture('WARUNG KOPI PAK TARNO', '#151a24', '#ffe8a3');
  }, []);

  const ctaTex = useMemo(() => {
    return createSignTexture('@mhfajri_silmi', '#151a24', '#ffe8a3');
  }, []);

  const isSit = sceneId === 'hook' || sceneId === 'papan_nama' || sceneId === 'tarno_menuang' || sceneId === 'uap_menyebar' || sceneId === 'jawaban_sabar' || sceneId === 'cta';

  const customerPosY = isSit ? -2.02 : -1.9;

  const customerPose: VoxelPose = (() => {
    if (sceneId === 'hook') return 'sit';
    if (sceneId === 'papan_nama') return 'talk';
    if (sceneId === 'tarno_menuang') return 'sit';
    if (sceneId === 'uap_menyebar') return 'idle';
    if (sceneId === 'tanya') return 'talk';
    if (sceneId === 'jawaban_sabar') return 'sit';
    return 'talk';
  })();

  const tarnoPose: VoxelPose = (() => {
    if (sceneId === 'hook') return 'talk';
    if (sceneId === 'papan_nama') return 'idle';
    if (sceneId === 'tarno_menuang') return 'pour';
    if (sceneId === 'uap_menyebar') return 'idle';
    if (sceneId === 'tanya') return 'talk';
    if (sceneId === 'jawaban_sabar') return 'talk';
    return 'idle';
  })();

  const showSteam = sceneId === 'tarno_menuang' || sceneId === 'uap_menyebar';

  const ctaOpacity = (() => {
    if (sceneId !== 'cta') return 0;
    const t = (frame % 120) / 120; // 0..1 loop
    const pulse = 0.85 + 0.15 * Math.sin(t * Math.PI * 2);
    return pulse;
  })();

  const customerPos: [number, number, number] = [0.7, customerPosY, 0.45];
  const tarnoPos: [number, number, number] = [-0.7, -1.9, 0.25];

  const shots: ShotDef[] = [
    {
      sceneId: 'hook',
      fromPos: [-2.5, 2.4, 7.3],
      toPos: [-1.6, 2.25, 6.4],
      fromLookAt: [0, -0.25, 0.35],
      toLookAt: [0.05, -0.15, 0.2],
    },
    {
      sceneId: 'papan_nama',
      fromPos: [-1.2, 2.2, 6.2],
      toPos: [-0.4, 2.05, 5.1],
      fromLookAt: [0, -0.25, 0.1],
      toLookAt: [0, -0.15, 0.1],
    },
    {
      sceneId: 'tarno_menuang',
      fromPos: [-0.6, 2.1, 5.0],
      toPos: [0.5, 2.15, 4.0],
      fromLookAt: [0, -0.25, 0.1],
      toLookAt: [0.15, -0.12, 0.35],
    },
    {
      sceneId: 'uap_menyebar',
      fromPos: [0.4, 2.25, 4.1],
      toPos: [1.2, 2.0, 3.8],
      fromLookAt: [0.2, -0.15, 0.25],
      toLookAt: [0.45, -0.05, 0.4],
    },
    {
      sceneId: 'tanya',
      fromPos: [1.1, 2.0, 3.9],
      toPos: [0.2, 2.15, 3.8],
      fromLookAt: [0.45, -0.05, 0.4],
      toLookAt: [0.15, -0.15, 0.3],
    },
    {
      sceneId: 'jawaban_sabar',
      fromPos: [-0.1, 2.1, 3.85],
      toPos: [-0.9, 2.15, 4.3],
      fromLookAt: [0.1, -0.2, 0.25],
      toLookAt: [0, -0.1, 0.2],
    },
    {
      sceneId: 'cta',
      fromPos: [-1.4, 2.25, 4.5],
      toPos: [-0.2, 2.4, 3.2],
      fromLookAt: [-0.1, -0.1, 0.2],
      toLookAt: [0.2, -0.05, 0.3],
    },
  ];

  return (
    <>
      <ShotCamera sceneTimings={sceneTimings} shots={shots} />

      <VoxelAtmosphere skyColor="#0b1630" fogNear={12} fogFar={42} />

      {/* warm hanging lamps */}
      <WarmLamp position={[-2.2, 2.1, 0.2]} intensity={16 + Math.sin(frame * 0.05) * 0.8} />
      <WarmLamp position={[2.2, 2.1, 0.2]} intensity={16 + Math.sin(frame * 0.05 + 2.0) * 0.8} />

      {/* ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.6, 0]}>
        <planeGeometry args={[26, 26]} />
        <meshStandardMaterial map={woodTex} roughness={1} metalness={0} />
      </mesh>

      {/* back wall */}
      <mesh position={[0, -0.85, 2.65]}>
        <boxGeometry args={[10, 4.8, 0.35]} />
        <meshStandardMaterial map={woodTex} roughness={1} metalness={0} />
      </mesh>

      {/* counter */}
      <mesh position={[0, -1.1, 0.9]}>
        <boxGeometry args={[5.2, 0.32, 1.9]} />
        <meshStandardMaterial map={woodTex} roughness={1} metalness={0} />
      </mesh>

      {/* front sign */}
      <group position={[0, 0.02, 2.78]}>
        <mesh>
          <planeGeometry args={[3.3, 0.85]} />
          <meshStandardMaterial map={signTex} emissive="#ffb347" emissiveIntensity={0.35} />
        </mesh>
      </group>

      {/* CTA sign appears in end scene */}
      <group position={[0.02, 0.95, 2.78]} visible={sceneId === 'cta'}>
        <mesh>
          <planeGeometry args={[2.65, 0.6]} />
          <meshStandardMaterial
            map={ctaTex}
            transparent
            opacity={ctaOpacity}
            emissive="#ffd84d"
            emissiveIntensity={0.55}
          />
        </mesh>
      </group>

      {/* characters */}
      <VoxelCharacter
        position={tarnoPos}
        rotationY={Math.PI / 12}
        shirtColor="#2e6f5e"
        pantsColor="#2b3445"
        hairColor="#3b2b20"
        pose={tarnoPose}
        propType="kettle"
      />

      <VoxelCharacter
        position={customerPos}
        rotationY={-Math.PI / 10}
        shirtColor="#6b4c9a"
        pantsColor="#2b3445"
        hairColor="#3b2b20"
        pose={customerPose}
        propType="cup"
      />

      {/* steam */}
      {showSteam ? (
        <SteamParticles
          position={[0.72, -1.68, 0.62]}
          seed={13}
          count={14}
          loopFrames={55}
          spreadX={0.17}
          spreadZ={0.14}
          rise={0.95}
          size={0.07}
          color="#dbe7ff"
        />
      ) : null}

      {/* small cup glow */}
      {showSteam ? (
        <mesh position={[0.75, -1.63, 0.6]}>
          <sphereGeometry args={[0.14, 14, 14]} />
          <meshStandardMaterial
            color="#ffe8a3"
            emissive="#ffb347"
            emissiveIntensity={1.6}
            transparent
            opacity={0.25 + 0.15 * Math.sin(frame * 0.12)}
          />
        </mesh>
      ) : null}
    </>
  );
}
