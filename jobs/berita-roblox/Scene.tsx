import React, {useEffect, useLayoutEffect, useMemo, useRef} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import type {SceneTiming} from './types';
import {EZ, evalCamChain, type CamMove} from './lib/mograph_kit';

type SceneProps = {
  sceneTimings: SceneTiming[];
};

type V3 = [number, number, number];

const FONT = '"DejaVu Sans", Arial, sans-serif';

const C = {
  sky: '#8FC9F2',
  grass: '#93C96F',
  floor: '#C9D9E6',
  navy: '#17335C',
  dark: '#0B1020',
  yellow: '#FFD84D',
  red: '#E23B3B',
  teal: '#17B0A7',
  orange: '#FF8A3D',
  white: '#F4F7FB',
  suit: '#1B2A4A',
  skin: '#F5CD30',
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

const makeTex = (
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): THREE.CanvasTexture => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  if (ctx) draw(ctx);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
};

const labelTex = (
  text: string,
  bg: string,
  fg: string,
  w = 512,
  h = 256
): THREE.CanvasTexture =>
  makeTex(w, h, (ctx) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(9,17,31,0.9)';
    ctx.lineWidth = 16;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    let size = Math.floor(h * 0.46);
    ctx.font = `900 ${size}px ${FONT}`;
    while (size > 14 && ctx.measureText(text).width > w - 64) {
      size -= 3;
      ctx.font = `900 ${size}px ${FONT}`;
    }
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 4);
  });

const screenTex = (
  kicker: string,
  title: string,
  sub: string,
  accent: string
): THREE.CanvasTexture =>
  makeTex(1024, 576, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 0, 576);
    grad.addColorStop(0, '#0E2038');
    grad.addColorStop(1, '#081426');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 576);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 1024, 12);
    ctx.fillRect(56, 52, 34, 34);
    ctx.fillStyle = '#9FB6D4';
    ctx.font = `900 36px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(kicker.toUpperCase(), 108, 80);

    let size = 92;
    ctx.font = `900 ${size}px ${FONT}`;
    const words = title.split(' ');
    const lines: string[] = [];
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > 900 && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    if (lines.length > 3) {
      size = 72;
      ctx.font = `900 ${size}px ${FONT}`;
    }
    ctx.fillStyle = '#FFFFFF';
    lines.slice(0, 3).forEach((ln, i) => ctx.fillText(ln, 56, 214 + i * (size + 10)));
    ctx.fillStyle = accent;
    ctx.font = `700 38px ${FONT}`;
    ctx.fillText(sub, 56, 524);
  });

const hudTex = (): THREE.CanvasTexture =>
  makeTex(1152, 200, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 1152, 0);
    grad.addColorStop(0, '#E0231F');
    grad.addColorStop(0.6, '#C81E1E');
    grad.addColorStop(1, '#8F1A1A');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1152, 200);
    ctx.fillStyle = C.yellow;
    ctx.fillRect(0, 184, 1152, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 88px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('BREAKING NEWS', 40, 94);
    ctx.fillStyle = '#0B1020';
    ctx.fillRect(944, 56, 168, 84);
    ctx.fillStyle = '#FF3B30';
    ctx.beginPath();
    ctx.arc(982, 98, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 44px ${FONT}`;
    ctx.fillText('LIVE', 1008, 99);
  });

const studsTex = (): THREE.CanvasTexture => {
  const tex = makeTex(128, 128, (ctx) => {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 128, 128);
    ctx.beginPath();
    ctx.arc(64, 64, 42, 0, Math.PI * 2);
    ctx.fillStyle = '#F2F6FA';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(64, 62, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#DCE6EF';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(64, 58, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 12);
  return tex;
};

// __PART2__

const studGrid = (rows = 9, cols = 14) => {
  const out: Array<{x: number; z: number; y: number; r: number; c: string}> = [];
  const startX = -cols / 2;
  const startZ = -rows / 2;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const x = startX + c;
      const z = startZ + r;
      const y = 0.015;
      const rad = 0.075;
      const c0 = (r + c) % 4 === 0 ? '#F4F7FB' : '#DCE6EF';
      out.push({x, z, y, r: rad, c: c0});
    }
  }
  return out;
};

const Hud3D: React.FC = () => {
  const {camera} = useThree();
  const groupRef = useRef<THREE.Group | null>(null);

  const tex = useMemo(() => hudTex(), []);

  useLayoutEffect(() => {
    const g = groupRef.current;
    if (!g) return;

    camera.add(g);
    g.position.set(0, 3.15, -7.2);
    g.rotation.set(0, 0, 0);

    return () => {
      camera.remove(g);
    };
  }, [camera]);

  return (
    <group ref={groupRef}>
      <mesh>
        <planeGeometry args={[9.9, 2.25]} />
        <meshBasicMaterial map={tex} transparent />
      </mesh>
      {/* stud light frame */}
      <mesh position={[0, -1.35, 0.01]}>
        <boxGeometry args={[10.2, 0.12, 0.02]} />
        <meshBasicMaterial color={'#FFD84D'} />
      </mesh>
    </group>
  );
};

const CityRow: React.FC = () => {
  const palette = ['#0EA5E9', '#6366F1', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];
  const buildings: Array<[number, number, string]> = [
    [-6.6, 1.9, palette[0]],
    [-4.6, 3.3, palette[1]],
    [-2.7, 2.2, palette[2]],
    [-0.8, 3.6, palette[3]],
    [1.1, 2.7, palette[4]],
    [3.1, 3.8, palette[5]],
    [4.9, 2.4, palette[0]],
  ];

  return (
    <group position={[0, -1.05, -9.0]}>
      {buildings.map(([x, h, c], i) => (
        <mesh key={i} position={[x, h / 2, 0]}>
          <boxGeometry args={[1.0, h, 1.0]} />
          <meshStandardMaterial color={c} flatShading />
        </mesh>
      ))}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[52, 18]} />
        <meshStandardMaterial color={'#93C96F'} flatShading />
      </mesh>

      {/* horizon grid */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 10.5]}>
        <planeGeometry args={[46, 1.0]} />
        <meshStandardMaterial color={'#0B1020'} roughness={1} flatShading />
      </mesh>
    </group>
  );
};

const StudioTable: React.FC = () => (
  <group>
    <mesh position={[0, -0.22, -0.6]}>
      <boxGeometry args={[5.6, 0.18, 1.15]} />
      <meshStandardMaterial color={'#6B7280'} flatShading />
    </mesh>
    {[-2.2, -1.0, 1.0, 2.2].map((x) => (
      <mesh key={x} position={[x, -0.78, -0.2]}>
        <boxGeometry args={[0.18, 1.05, 0.18]} />
        <meshStandardMaterial color={'#4B5563'} flatShading />
      </mesh>
    ))}
  </group>
);

const Presenter: React.FC<{boost: number}> = ({boost}) => {
  const mic = 1 + boost * 0.04;
  return (
    <group position={[0, -0.02, 0]}>
      {/* body */}
      <mesh position={[0, 0.78, 0]}>
        <boxGeometry args={[0.92, 1.22, 0.46]} />
        <meshStandardMaterial color={'#1F2E78'} flatShading />
      </mesh>
      {/* head */}
      <mesh position={[0, 1.74, 0]}>
        <sphereGeometry args={[0.39, 10, 10]} />
        <meshStandardMaterial color={'#FFD84D'} flatShading />
      </mesh>
      {/* eyes */}
      <mesh position={[-0.11, 1.77, 0.35]}>
        <boxGeometry args={[0.12, 0.08, 0.08]} />
        <meshStandardMaterial color={'#0B1020'} flatShading />
      </mesh>
      <mesh position={[0.11, 1.77, 0.35]}>
        <boxGeometry args={[0.12, 0.08, 0.08]} />
        <meshStandardMaterial color={'#0B1020'} flatShading />
      </mesh>

      {/* tie */}
      <mesh position={[0, 1.08, 0.22]}>
        <coneGeometry args={[0.08, 0.62, 6]} />
        <meshStandardMaterial color={'#FF2442'} flatShading />
      </mesh>

      {/* mic */}
      <group scale={mic} position={[0.55, 1.08, 0.2]}>
        <mesh>
          <cylinderGeometry args={[0.055, 0.07, 0.44, 9]} />
          <meshStandardMaterial color={'#111827'} flatShading />
        </mesh>
        <mesh position={[0.06, 0.28, 0]}>
          <sphereGeometry args={[0.12, 8, 8]} />
          <meshStandardMaterial color={'#9CA3AF'} flatShading />
        </mesh>
      </group>
    </group>
  );
};

const BlockyScreen: React.FC<{accent: string; phase: number}> = ({accent, phase}) => {
  const blink = 0.2 + 0.8 * clamp01(Math.sin(phase * 2.0) * 0.5 + 0.5);
  return (
    <group position={[0, 2.66, -1.35]}>
      <mesh>
        <boxGeometry args={[6.3, 2.8, 0.14]} />
        <meshStandardMaterial color={'#111827'} flatShading />
      </mesh>
      <mesh position={[0, 0, 0.08]}>
        <boxGeometry args={[6.0, 2.4, 0.06]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={0.12 + blink * 0.35}
          flatShading
        />
      </mesh>
      {/* headline bars */}
      <mesh position={[-1.85, 0.7, 0.12]}>
        <boxGeometry args={[3.0, 0.28, 0.04]} />
        <meshStandardMaterial color={'#0B1020'} flatShading />
      </mesh>
      <mesh position={[-1.6, -0.05, 0.12]}>
        <boxGeometry args={[2.6, 0.28, 0.04]} />
        <meshStandardMaterial color={'#0B1020'} flatShading />
      </mesh>
      <mesh position={[1.05, -0.8, 0.12]}>
        <boxGeometry args={[0.7, 0.26, 0.04]} />
        <meshStandardMaterial color={'#0B1020'} flatShading />
      </mesh>
    </group>
  );
};

const ChipProp = () => (
  <group position={[2.9, 0.55, -0.7]}>
    <mesh>
      <boxGeometry args={[0.95, 0.72, 0.18]} />
      <meshStandardMaterial color={'#22C55E'} flatShading />
    </mesh>
    <mesh position={[0.0, 0.28, 0.1]}>
      <boxGeometry args={[0.58, 0.14, 0.06]} />
      <meshStandardMaterial color={'#86EFAC'} emissive={'#86EFAC'} emissiveIntensity={0.55} flatShading />
    </mesh>
  </group>
);

const ServerFreezeProp: React.FC<{phase: number}> = ({phase}) => {
  const shake = 0.08 * Math.sin(phase * 5.2);
  const pulse = 0.2 + 0.8 * clamp01(Math.sin(phase * 3.0) * 0.5 + 0.5);

  return (
    <group position={[-2.85, 0.1 + shake, -0.8]} rotation={[0, 0, 0]}>
      <mesh>
        <boxGeometry args={[1.35, 0.78, 0.78]} />
        <meshStandardMaterial color={'#374151'} flatShading />
      </mesh>
      <mesh position={[0.25, 0.22, 0.4]}>
        <boxGeometry args={[0.65, 0.18, 0.06]} />
        <meshStandardMaterial
          color={'#EF4444'}
          emissive={'#EF4444'}
          emissiveIntensity={0.3 + pulse * 1.05}
          flatShading
        />
      </mesh>
      <mesh position={[-0.25, 0.34, 0.42]}>
        <cylinderGeometry args={[0.12, 0.12, 0.12, 10]} />
        <meshStandardMaterial
          color={'#EF4444'}
          emissive={'#EF4444'}
          emissiveIntensity={0.35 + pulse * 1.2}
          flatShading
        />
      </mesh>
      <mesh>
        <boxGeometry args={[0.75, 0.04, 0.04]} />
        <meshStandardMaterial color={'#EF4444'} flatShading />
      </mesh>
    </group>
  );
};

const StepsProp: React.FC<{phase: number}> = ({phase}) => {
  const y = 0.08 * Math.sin(phase * 2.2);
  const colors = ['#FFD84D', '#4CC9F0', '#22C55E'];

  return (
    <group position={[0.05, 0.18 + y, -2.0]}>
      {colors.map((c, i) => (
        <mesh key={i} position={[i * 0.35 - 0.35, i * 0.26, 0]}>
          <boxGeometry args={[0.28, 0.22, 0.28]} />
          <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.2} flatShading />
        </mesh>
      ))}
      <mesh position={[0, 0.62, 0]}>
        <boxGeometry args={[1.4, 0.08, 0.08]} />
        <meshStandardMaterial color={'#0B1020'} flatShading />
      </mesh>
    </group>
  );
};

const CameraRig: React.FC<{sceneTimings: SceneTiming[]; frame: number}> = ({sceneTimings, frame}) => {
  const {camera} = useThree();

  const moves = useMemo((): CamMove[] => {
    const byId: Record<string, SceneTiming | undefined> = {};
    sceneTimings.forEach((s) => {
      byId[s.id] = s;
    });

    const order = [
      'hook',
      'aturan',
      'nvidia',
      'alasan',
      'komdigi',
      'dampak',
      'langkah',
      'cta',
    ];

    const valid = order.map((id) => byId[id]).filter(Boolean) as SceneTiming[];

    const transitions = [
      {dx: 0.9, dy: 0.16, ds: -0.35, dr: 0.02, ez: EZ.amMid},
      {dx: 1.15, dy: -0.05, ds: -0.25, dr: -0.015, ez: EZ.amTail},
      {dx: -1.0, dy: 0.24, ds: 0.2, dr: 0.015, ez: EZ.amMid},
      {dx: -0.75, dy: 0.06, ds: 0.08, dr: -0.01, ez: EZ.amSym},
      {dx: 0.65, dy: -0.08, ds: -0.12, dr: 0.008, ez: EZ.amSmooth},
      {dx: 0.45, dy: 0.12, ds: 0.05, dr: -0.012, ez: EZ.amMid},
      {dx: 0.0, dy: 0.02, ds: -0.08, dr: 0.0, ez: EZ.amTail},
    ];

    const mkOverlapStart = (prev: SceneTiming, factor: number) => {
      const dur = Math.max(1, prev.end_frame - prev.start_frame);
      return prev.start_frame + dur * factor;
    };

    const out: CamMove[] = [];
    for (let i = 0; i < transitions.length; i += 1) {
      const prev = valid[i];
      const next = valid[i + 1];
      if (!prev || !next) continue;

      out.push({
        s: mkOverlapStart(prev, 0.77),
        e: next.end_frame,
        dx: transitions[i].dx,
        dy: transitions[i].dy,
        ds: transitions[i].ds,
        dr: transitions[i].dr,
        ez: transitions[i].ez,
      });
    }
    return out;
  }, [sceneTimings]);

  useLayoutEffect(() => {
    const base = {x: 0, y: 1.9, s: 7.0, r: 0};
    const {x, y: yy, s, r} = evalCamChain(frame, moves, base);
    camera.position.set(x, yy, s);
    camera.lookAt(0, 0.25, 0);
    camera.rotation.set(0, 0, r || 0);
    camera.updateProjectionMatrix();
  }, [camera, frame, moves]);

  return null;
};

const Scene: React.FC<{sceneTimings: SceneTiming[]}> = ({sceneTimings}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const index = (() => {
    for (let i = 0; i < sceneTimings.length; i += 1) {
      if (frame < sceneTimings[i].end_frame) return i;
    }
    return Math.max(0, sceneTimings.length - 1);
  })();

  const start = sceneTimings[index]?.start_frame ?? 0;
  const local = Math.max(0, frame - start);
  const phase = local / Math.max(1, fps);

  const accent = index === 0 ? '#4CC9F0' : index < 3 ? '#4CC9F0' : index < 6 ? '#22C55E' : '#F59E0B';
  const boost = 1 + 0.8 * clamp01(Math.sin(phase * 2.3) * 0.5 + 0.5);

  const studs = useMemo(() => studGrid(9, 14), []);

  return (
    <>
      {/* sky */}
      <color attach="background" args={[C.sky]} />

      <ambientLight intensity={0.65} />
      <directionalLight position={[5, 7, 4]} intensity={1.9} />
      <pointLight position={[-3, -1, 4]} intensity={12} color={accent} distance={26} />

      <CameraRig sceneTimings={sceneTimings} frame={frame} />

      {/* floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[40, 26]} />
        <meshStandardMaterial color={C.floor} roughness={1} flatShading />
      </mesh>

      {/* studs */}
      <group>
        {studs.map((p, i) => (
          <mesh key={i} position={[p.x, p.y, p.z]}>
            <cylinderGeometry args={[p.r, p.r, 0.03, 8]} />
            <meshStandardMaterial color={p.c} flatShading />
          </mesh>
        ))}
      </group>

      <CityRow />

      <StudioTable />
      <Presenter boost={boost} />

      <BlockyScreen accent={accent} phase={phase} />

      {/* per-segment props */}
      {index === 2 || index === 3 ? <ServerFreezeProp phase={phase} /> : null}
      {index === 1 || index === 4 ? <ChipProp /> : null}
      {index >= 5 ? <StepsProp phase={phase} /> : null}

      {/* subtle wall card */}
      <mesh position={[0, 0.0, -12]}>
        <planeGeometry args={[20, 12]} />
        <meshStandardMaterial color={C.dark} roughness={1} flatShading />
      </mesh>

      {/* HUD */}
      <Hud3D />
    </>
  );
};

export default Scene;

// NOTE: engine akan menimpa job ini menjadi ActiveScene.tsx.

