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

  const woodTex = useMemo(() => createWoodPlankTexture('#7a5136', '#5c3a28'), []);
  const signTex = useMemo(
    () => createSignTexture('WARUNG KOPI PAK TARNO', '#151a24', '#ffe8a3'),
    []
  );
  const ctaTex = useMemo(
    () => createSignTexture('@mhfajri_silmi', '#151a24', '#ffe8a3'),
    []
  );

  // Anim pose untuk pelanggan & Pak Tarno
  const isSit =
    sceneId === 'hook' ||
    sceneId === 'papan_nama' ||
    sceneId === 'tarno_menuang' ||
    sceneId === 'uap_menyebar' ||
    sceneId === 'jawaban_sabar' ||
    sceneId === 'cta';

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

  // CTA muncul di scene akhir (2D subtitle/VO tetap via engine)
  const ctaOpacity = (() => {
    if (sceneId !== 'cta') return 0;
    const t = (frame % 120) / 120;
    const pulse = 0.85 + 0.15 * Math.sin(t * Math.PI * 2);
    return pulse;
  })();

  // ==== Koordinat warung (sesuai permintaan user) ====
  // - Warung berada di belakang (z <= 0)
  // - Sisi depan (+Z) terbuka penuh (tidak ada dinding/tiang lebar di z>0)
  // - Dinding belakang: z=-3.2
  // - Meja konter: z=-1.2
  // - Pak Tarno: z=-2.0 menghadap +Z
  // - Papan nama: y=3.2, z=-0.8
  // - Lampu gantung: y=2.8, z=-1.3
  // - Pelanggan: z=0.2

  const customerPos: [number, number, number] = [0.7, customerPosY, 0.2];
  const tarnoPos: [number, number, number] = [-0.7, -1.9, -2.0];

  // ==== Shot camera (semua di sisi +Z menghadap -Z) ====
  const shots: ShotDef[] = [
    {
      sceneId: 'hook',
      fromPos: [0.5, 2.8, 8.5],
      toPos: [0, 2.3, 6.8],
      fromLookAt: [0, 1.8, -1.5],
      toLookAt: [0, 1.8, -1.5],
    },
    {
      sceneId: 'papan_nama',
      fromPos: [-1.2, 2.7, 5.2],
      toPos: [0.4, 2.5, 4.4],
      fromLookAt: [0, 2.5, -1.0],
      toLookAt: [0, 2.5, -1.0],
    },
    {
      sceneId: 'tarno_menuang',
      fromPos: [1.1, 2.1, 3.8],
      toPos: [0.6, 1.9, 3.3],
      fromLookAt: [0, 1.6, -1.8],
      toLookAt: [0, 1.6, -1.8],
    },
    {
      sceneId: 'uap_menyebar',
      fromPos: [-0.8, 1.8, 3.5],
      toPos: [0.3, 1.7, 3.3],
      fromLookAt: [0, 1.35, -1.2],
      toLookAt: [0, 1.35, -1.2],
    },
    {
      sceneId: 'tanya',
      fromPos: [1.1, 2.3, 6.9],
      toPos: [0.2, 2.0, 4.8],
      fromLookAt: [0, 1.7, -1.5],
      toLookAt: [0, 1.7, -1.5],
    },
    {
      sceneId: 'jawaban_sabar',
      fromPos: [-0.4, 2.6, 8.2],
      toPos: [-0.1, 2.2, 5.6],
      fromLookAt: [0, 1.7, -1.5],
      toLookAt: [0, 1.7, -1.5],
    },
    {
      sceneId: 'cta',
      fromPos: [0.8, 2.2, 4.2],
      toPos: [0.2, 2.9, 6.1],
      fromLookAt: [0, 1.7, -1.5],
      toLookAt: [0, 1.7, -1.5],
    },
  ];

  // steam/cup glow dekat pelanggan (z=0.2)
  const steamPos: [number, number, number] = [0.72, -1.68, 0.2];
  const cupGlowPos: [number, number, number] = [0.75, -1.63, 0.2];

  return (
    <>
      <ShotCamera sceneTimings={sceneTimings} shots={shots} />

      <VoxelAtmosphere skyColor="#0b1630" fogNear={12} fogFar={42} />

      {/* warm hanging lamps (y=2.8, z=-1.3) */}
      <WarmLamp position={[-2.2, 2.8, -1.3]} intensity={16 + Math.sin(frame * 0.05) * 0.8} />
      <WarmLamp position={[2.2, 2.8, -1.3]} intensity={16 + Math.sin(frame * 0.05 + 2.0) * 0.8} />

      {/* ground / jalan malam */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.6, 0]}>
        <planeGeometry args={[26, 26]} />
        <meshStandardMaterial map={woodTex} roughness={1} metalness={0} />
      </mesh>

      {/* back wall (z=-3.2), warung di belakang, depan open */}
      <mesh position={[0, -0.85, -3.2]}>
        <boxGeometry args={[10, 4.8, 0.35]} />
        <meshStandardMaterial map={woodTex} roughness={1} metalness={0} />
      </mesh>

      {/* counter (z=-1.2) */}
      <mesh position={[0, -1.1, -1.2]}>
        <boxGeometry args={[5.2, 0.32, 1.9]} />
        <meshStandardMaterial map={woodTex} roughness={1} metalness={0} />
      </mesh>

      {/* papan nama (kanopi atas) y=3.2, z=-0.8, menghadap +Z */}
      <group position={[0, 3.2, -0.8]}>
        <mesh>
          <planeGeometry args={[3.3, 0.85]} />
          <meshStandardMaterial map={signTex} emissive="#ffb347" emissiveIntensity={0.35} />
        </mesh>
      </group>

      {/* CTA sign end-card (tetap di kanopi) */}
      <group position={[0.02, 3.0, -0.8]} visible={sceneId === 'cta'}>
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
        rotationY={0}
        shirtColor="#2e6f5e"
        pantsColor="#2b3445"
        hairColor="#3b2b20"
        pose={tarnoPose}
        propType="kettle"
      />

      <VoxelCharacter
        position={customerPos}
        rotationY={Math.PI}
        shirtColor="#6b4c9a"
        pantsColor="#2b3445"
        hairColor="#3b2b20"
        pose={customerPose}
        propType="cup"
      />

      {/* steam */}
      {showSteam ? (
        <SteamParticles
          position={steamPos}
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
        <mesh position={cupGlowPos}>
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
