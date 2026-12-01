import React, {useMemo} from 'react';
import {useCurrentFrame} from 'remotion';
import type {SceneTiming} from './types';

import {VoxelAtmosphere, WarmLamp} from './voxel/VoxelAtmosphere';
import {createSignTexture, createWoodPlankTexture} from './voxel/VoxelTextures';
import {VoxelCharacter, type VoxelPose} from './voxel/VoxelCharacter';
import {SteamParticles} from './voxel/SteamParticles';
import {ShotCamera, type ShotDef} from './voxel/ShotCamera';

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
    () => createSignTexture('WARUNG KOPI PAK TARNO', '#161a23', '#ffe8a3'),
    []
  );

  // ==== Layout Diorama ====
  // - Warung berada di belakang (z <= 0)
  // - Depan (+Z) terbuka untuk kamera
  const floorY = 0.2;
  const tableTopY = 0.85; // wajib
  const counterZ = -1.2;
  const backWallZ = -3.2;

  // pelanggan & Tarno
  const isSit =
    sceneId === 'hook' ||
    sceneId === 'tarno_menuang' ||
    sceneId === 'uap_menyebar' ||
    sceneId === 'jawaban_sabar' ||
    sceneId === 'cta';

  const customerPosY = isSit ? 0.08 : 0.2;

  const customerPos: [number, number, number] = [0.75, customerPosY, 0.2];
  const tarnoPos: [number, number, number] = [0.0, 0.2, -2.0];

  // cangkir putih tepat di depan Pak Tarno di atas meja
  // Cangkir tepat di atas meja konter (z = counterZ)
  const cupPos: [number, number, number] = [0.0, 0.93, counterZ];
  const steamPos: [number, number, number] = [cupPos[0], cupPos[1] + 0.06, cupPos[2]];

  const showSteam = sceneId === 'tarno_menuang' || sceneId === 'uap_menyebar';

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
    if (sceneId === 'cta') return 'talk';
    return 'idle';
  })();

  // ==== Kamera: 7 shot 3/4 (sesuai prompt persis) ====
  const shots: ShotDef[] = [
    {
      sceneId: 'hook',
      fromPos: [5.5, 2.8, 7.2],
      toPos: [3.8, 2.4, 6.0],
      fromLookAt: [0, 1.5, -1.2],
      toLookAt: [0, 1.5, -1.2],
    },
    {
      sceneId: 'papan_nama',
      fromPos: [-3.2, 2.1, 4.6],
      toPos: [-1.5, 2.5, 4.2],
      fromLookAt: [0, 2.5, -1.0],
      toLookAt: [0, 2.5, -1.0],
    },
    {
      sceneId: 'tarno_menuang',
      fromPos: [2.2, 1.85, 2.4],
      toPos: [1.6, 1.7, 2.1],
      fromLookAt: [0, 1.15, -1.3],
      toLookAt: [0, 1.15, -1.3],
    },
    {
      sceneId: 'uap_menyebar',
      fromPos: [-1.4, 1.55, 2.2],
      toPos: [-0.8, 1.65, 2.0],
      fromLookAt: [0, 1.1, -1.2],
      toLookAt: [0, 1.1, -1.2],
    },
    {
      sceneId: 'tanya',
      fromPos: [2.4, 2.1, 3.6],
      toPos: [1.9, 1.9, 3.1],
      fromLookAt: [-0.2, 1.5, -1.8],
      toLookAt: [-0.2, 1.5, -1.8],
    },
    {
      sceneId: 'jawaban_sabar',
      fromPos: [-2.3, 1.9, 3.4],
      toPos: [-1.8, 1.85, 3.0],
      fromLookAt: [0, 1.55, -1.8],
      toLookAt: [0, 1.55, -1.8],
    },
    {
      sceneId: 'cta',
      fromPos: [-3.5, 2.4, 5.8],
      toPos: [-5.2, 3.0, 8.0],
      fromLookAt: [0, 1.5, -1.2],
      toLookAt: [0, 1.5, -1.2],
    },
  ];

  return (
    <>
      <ShotCamera sceneTimings={sceneTimings} shots={shots} />

      <VoxelAtmosphere skyColor="#0f1b33" fogNear={10} fogFar={42} />

      {/* ===== Lingkungan luar ===== */}
      {/* jalan */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, floorY, 0]}>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial color="#0b1020" roughness={1} metalness={0} />
      </mesh>

      {/* trotoar */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, floorY + 0.01, 1.1]}>
        <planeGeometry args={[11, 2.2]} />
        <meshStandardMaterial color="#141b33" roughness={1} metalness={0} />
      </mesh>

      {/* bangku kayu panjang di depan konter (rendah supaya tidak nutup aksi) */}
      <group position={[0.7, floorY + 0.14, 0.2]}>
        <mesh>
          <boxGeometry args={[3.0, 0.06, 0.45]} />
          <meshStandardMaterial map={woodTex} roughness={1} metalness={0} />
        </mesh>
        <mesh position={[0.0, 0.18, 0.19]}>
          <boxGeometry args={[3.0, 0.07, 0.06]} />
          <meshStandardMaterial map={woodTex} roughness={1} metalness={0} />
        </mesh>
      </group>

      {/* 1-2 pohon voxel sederhana */}
      {[
        {x: -3.0, z: -0.3},
        {x: 3.1, z: -0.4},
      ].map((p, i) => (
        <group key={i} position={[p.x, floorY, p.z]}>
          <mesh>
            <cylinderGeometry args={[0.12, 0.12, 1.05, 8]} />
            <meshStandardMaterial color="#6b4c39" roughness={1} metalness={0} />
          </mesh>
          <mesh position={[0, 0.92, 0]}>
            <sphereGeometry args={[0.55, 10, 10]} />
            <meshStandardMaterial color="#2f7d4a" roughness={1} metalness={0} />
          </mesh>
        </group>
      ))}

      {/* ===== Diorama Warung (tanpa objek melayang) ===== */}
      {/* dinding belakang */}
      <mesh position={[0, 2.2, backWallZ]}>
        <boxGeometry args={[10, 4.8, 0.35]} />
        <meshStandardMaterial map={woodTex} roughness={1} metalness={0} />
      </mesh>

      {/* counter/meja konter: permukaan y=0.85 (wajib) */}
      <mesh position={[0, tableTopY - 0.11, counterZ]}>
        <boxGeometry args={[5.2, 0.22, 1.9]} />
        <meshStandardMaterial map={woodTex} roughness={1} metalness={0} />
      </mesh>

      {/* kanopi miring + 2 tiang depan */}
      {/* tiang kiri */}
      <mesh position={[-1.55, 1.45, -1.05]}>
        <boxGeometry args={[0.22, 2.55, 0.22]} />
        <meshStandardMaterial map={woodTex} roughness={1} metalness={0} />
      </mesh>
      {/* tiang kanan */}
      <mesh position={[1.55, 1.45, -1.05]}>
        <boxGeometry args={[0.22, 2.55, 0.22]} />
        <meshStandardMaterial map={woodTex} roughness={1} metalness={0} />
      </mesh>

      {/* atap kanopi miring */}
      <mesh position={[0, 3.25, -0.95]} rotation={[-0.22, 0, 0]}>
        <boxGeometry args={[4.7, 0.15, 2.05]} />
        <meshStandardMaterial color="#3a2a1f" roughness={1} metalness={0} />
      </mesh>

      {/* kabel & lampu hangat: menempel ke kanopi */}
      <mesh position={[-1.25, 2.92, -1.3]}>
        <cylinderGeometry args={[0.018, 0.018, 0.55, 8]} />
        <meshStandardMaterial color="#2b2d42" roughness={1} metalness={0} />
      </mesh>
      <mesh position={[1.25, 2.92, -1.3]}>
        <cylinderGeometry args={[0.018, 0.018, 0.55, 8]} />
        <meshStandardMaterial color="#2b2d42" roughness={1} metalness={0} />
      </mesh>

      <WarmLamp position={[-2.2, 2.8, -1.3]} intensity={28} />
      <WarmLamp position={[2.2, 2.8, -1.3]} intensity={28} />

      {/* papan nama: tempel kanopi, anti z-fighting */}
      <group position={[0, 3.17, -0.72]}>
        <mesh>
          <planeGeometry args={[3.3, 0.85]} />
          <meshStandardMaterial
            map={signTex}
            color="#ffffff"
            roughness={1}
            metalness={0}
            depthTest={false}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* rak dinding dalam warung: 2 rak + toples/gelas + 1 jam */}
      <group position={[0, 0, -2.95]}>
        {/* rak kiri */}
        <mesh position={[-1.6, 1.08, 0.0]}>
          <boxGeometry args={[1.15, 0.06, 0.55]} />
          <meshStandardMaterial map={woodTex} roughness={1} metalness={0} />
        </mesh>
        {[
          {x: -1.6, y: 1.25, z: 0.08, c: '#ff6b6b'},
          {x: -1.2, y: 1.25, z: 0.08, c: '#4dabf7'},
        ].map((g, i) => (
          <group key={i} position={[g.x, g.y, g.z]}>
            <mesh>
              <cylinderGeometry args={[0.08, 0.08, 0.16, 10]} />
              <meshStandardMaterial color={g.c} roughness={0.7} metalness={0.05} />
            </mesh>
            <mesh position={[0, 0.1, 0]}>
              <boxGeometry args={[0.12, 0.03, 0.12]} />
              <meshStandardMaterial color="#d4a359" roughness={0.9} metalness={0} />
            </mesh>
          </group>
        ))}

        {/* rak kanan */}
        <mesh position={[1.6, 1.08, 0.0]}>
          <boxGeometry args={[1.15, 0.06, 0.55]} />
          <meshStandardMaterial map={woodTex} roughness={1} metalness={0} />
        </mesh>
        {[
          {x: 1.6, y: 1.25, z: 0.08, c: '#51cf66'},
          {x: 1.2, y: 1.25, z: 0.08, c: '#ffd43b'},
        ].map((g, i) => (
          <group key={i} position={[g.x, g.y, g.z]}>
            <mesh>
              <cylinderGeometry args={[0.08, 0.08, 0.16, 10]} />
              <meshStandardMaterial color={g.c} roughness={0.7} metalness={0.05} />
            </mesh>
            <mesh position={[0, 0.1, 0]}>
              <boxGeometry args={[0.12, 0.03, 0.12]} />
              <meshStandardMaterial color="#d4a359" roughness={0.9} metalness={0} />
            </mesh>
          </group>
        ))}

        {/* jam dinding */}
        <group position={[1.85, 1.75, 0.03]}>
          <mesh>
            <cylinderGeometry args={[0.18, 0.18, 0.06, 24]} />
            <meshStandardMaterial color="#2b2d42" roughness={0.85} metalness={0} />
          </mesh>
          <mesh position={[0, 0, 0.01]}>
            <cylinderGeometry args={[0.14, 0.14, 0.02, 24]} />
            <meshStandardMaterial color="#ffe8a3" roughness={0.8} metalness={0} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.02, 0.14, 0.01]} />
            <meshStandardMaterial color="#d4a359" roughness={0.8} metalness={0} />
          </mesh>
        </group>
      </group>

      {/* cangkir kopi putih di atas meja */}
      <group position={cupPos}>
        <mesh>
          <cylinderGeometry args={[0.11, 0.11, 0.14, 16]} />
          <meshStandardMaterial
            color="#f6f7fb"
            emissive="#ffffff"
            emissiveIntensity={0.22}
            roughness={0.45}
            metalness={0.05}
          />
        </mesh>
        <mesh position={[0, 0.08, 0]}>
          <cylinderGeometry args={[0.09, 0.10, 0.03, 16]} />
          <meshStandardMaterial color="#f6f7fb" roughness={0.4} metalness={0.02} />
        </mesh>
      </group>

      {/* uap kopi dari cangkir (putih terang) */}
      {showSteam ? (
        <SteamParticles
          position={steamPos}
          seed={21}
          count={28}
          loopFrames={55}
          spreadX={0.22}
          spreadZ={0.18}
          rise={1.55}
          size={0.105}
          color="#ffffff"
        />
      ) : null}

      {/* cup glow halus saat tuang (menghindari flat terasa kosong) */}
      {showSteam ? (
        <mesh position={[cupPos[0], cupPos[1] + 0.02, cupPos[2]]}>
          <sphereGeometry args={[0.16, 14, 14]} />
          <meshStandardMaterial
            color="#ffe8a3"
            emissive="#ffb347"
            emissiveIntensity={0.7 + 0.3 * Math.sin(frame * 0.15)}
            transparent
            opacity={0.12 + 0.08 * Math.sin(frame * 0.12)}
          />
        </mesh>
      ) : null}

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

      {/* CTA: HANYA via badge 2D di MainComposition (hindari z-fighting) */}
    </>
  );
}
