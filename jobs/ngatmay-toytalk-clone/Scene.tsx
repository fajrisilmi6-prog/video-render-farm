import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import type {SceneTiming} from './types';
import {EZ, evalCamChain, type CamMove} from './lib/mograph_kit';

type SceneProps = {sceneTimings: SceneTiming[]};
type V3 = [number, number, number];

const FONT = '"DejaVu Sans", Arial, sans-serif';
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

const C = {
  wall: '#10151D',
  desk: '#6E2630',
  mat: '#191B22',
  cream: '#E8DCC8',
  orange: '#E9672E',
  orangeLight: '#FF9051',
  jacket: '#3566C8',
  skin: '#D9A066',
  hair: '#241A17',
  black: '#131316',
};

const findIndex = (timings: SceneTiming[], frame: number) => {
  for (let i = 0; i < timings.length; i += 1) {
    if (frame < timings[i].end_frame) return i;
  }
  return Math.max(0, timings.length - 1);
};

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

const monitorTex = (): THREE.CanvasTexture =>
  makeTex(1024, 640, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 1024, 640);
    grad.addColorStop(0, '#4A1422');
    grad.addColorStop(1, '#250A14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 640);
    ['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(46 + i * 34, 40, 10, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let i = 0; i < 13; i += 1) ctx.fillRect(44, 92 + i * 38, 36, 8);
    const rows = [0.78, 0.42, 0.62, 0.3, 0.7, 0.5, 0.82, 0.36, 0.58, 0.44];
    rows.forEach((w, i) => {
      const y = 104 + i * 44;
      ctx.fillStyle = i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? '#FF8DA1' : '#FFB39D';
      ctx.globalAlpha = 0.92;
      ctx.fillRect(112, y, 760 * w, 12);
      ctx.globalAlpha = 0.5;
      ctx.fillRect(112, y + 20, 520 * w, 7);
      ctx.globalAlpha = 1;
    });
  });

const cardTex = (steps: boolean): THREE.CanvasTexture =>
  makeTex(1080, 1920, (ctx) => {
    ctx.fillStyle = '#F7F5F1';
    ctx.fillRect(0, 0, 1080, 1920);
    const radial = (x: number, y: number, r: number, c0: string, c1: string) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, c0);
      g.addColorStop(1, c1);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1080, 1920);
    };
    radial(170, 180, 620, 'rgba(247,205,210,0.40)', 'rgba(247,205,210,0)');
    radial(90, 1520, 680, 'rgba(198,236,216,0.34)', 'rgba(198,236,216,0)');
    ctx.strokeStyle = 'rgba(28,36,60,0.055)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= 1080; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 1920);
      ctx.stroke();
    }
    for (let y = 0; y <= 1920; y += 90) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1080, y);
      ctx.stroke();
    }
    const topAccent = steps ? 'nyata' : 'animasi';
    const topText = steps ? 'Latihan jadi nyata' : 'Ngobrol jadi animasi';
    const topPrefix = topText.replace(topAccent, '').trimEnd();
    ctx.font = `700 46px ${FONT}`;
    const prefixW = ctx.measureText(`${topPrefix} `).width;
    ctx.font = 'italic 700 50px Georgia, serif';
    const accentW = ctx.measureText(topAccent).width;
    const pillW = prefixW + accentW + 110;
    const pillX = (1080 - pillW) / 2;
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(34,24,28,0.16)';
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 12;
    ctx.beginPath();
    ctx.roundRect(pillX, 346, pillW, 96, 48);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#17181C';
    ctx.font = `700 46px ${FONT}`;
    ctx.fillText(topPrefix, pillX + 55, 395);
    ctx.fillStyle = '#8B5E64';
    ctx.font = 'italic 700 50px Georgia, serif';
    ctx.fillText(topAccent, pillX + 55 + prefixW, 396);
    ctx.restore();
  });

const Bokeh: React.FC = () => {
  const lights = useMemo(() => {
    const rows: Array<{x: number; y: number; c: string; r: number}> = [];
    const palette = ['#FFB2B5', '#FF6A66', '#B9FFE8', '#FFD3C7'];
    for (let y = 0; y < 6; y += 1) {
      for (let x = 0; x < 9; x += 1) {
        if ((x + y) % 3 !== 0) continue;
        rows.push({
          x: -7.8 + x * 1.9 + (y % 2) * 0.4,
          y: 2 + y * 0.78,
          c: palette[(x + y) % palette.length],
          r: 0.09 + ((x * 7 + y) % 3) * 0.035,
        });
      }
    }
    return rows;
  }, []);
  return (
    <group position={[0, 0, -6.5]}>
      {lights.map((p, i) => (
        <mesh key={i} position={[p.x, p.y, 0]}>
          <circleGeometry args={[p.r, 16]} />
          <meshBasicMaterial color={p.c} transparent opacity={0.78} />
        </mesh>
      ))}
    </group>
  );
};

const NightWindow: React.FC = () => (
  <group>
    <mesh position={[0, 3.4, -7]}>
      <planeGeometry args={[28, 14]} />
      <meshStandardMaterial color={C.wall} roughness={1} />
    </mesh>
    <Bokeh />
    <mesh position={[0, 4.6, -6.3]}>
      <boxGeometry args={[15, 0.14, 0.18]} />
      <meshStandardMaterial color={'#0A0D12'} />
    </mesh>
    {[-6.7, -2.4, 2.1, 6.5].map((x) => (
      <mesh key={x} position={[x, 4.3, -6.25]}>
        <boxGeometry args={[0.13, 9, 0.16]} />
        <meshStandardMaterial color={'#0A0D12'} />
      </mesh>
    ))}
  </group>
);

const DeskAndProps: React.FC = () => {
  const screen = useMemo(() => monitorTex(), []);
  return (
    <group>
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[5, 0.2, 1.75]} />
        <meshStandardMaterial color={C.desk} roughness={0.68} />
      </mesh>
      <mesh position={[0, 0.62, 0]}>
        <boxGeometry args={[4.35, 0.035, 1.35]} />
        <meshStandardMaterial color={C.mat} roughness={0.86} />
      </mesh>
      <mesh position={[-1.45, 1.28, -0.62]}>
        <boxGeometry args={[1.35, 1.55, 0.24]} />
        <meshStandardMaterial color={'#243044'} roughness={0.8} />
      </mesh>
      <group position={[-0.65, 0.69, 0.38]}>
        <mesh>
          <boxGeometry args={[1.34, 0.09, 0.5]} />
          <meshStandardMaterial color={'#14161B'} roughness={0.5} />
        </mesh>
        {[0, 1, 2].map((r) =>
          [0, 1, 2, 3, 4, 5].map((c) => (
            <mesh key={`${r}-${c}`} position={[-0.52 + c * 0.2, 0.07, -0.15 + r * 0.13]}>
              <boxGeometry args={[0.14, 0.035, 0.1]} />
              <meshStandardMaterial color={'#2B2E36'} />
            </mesh>
          ))
        )}
        <mesh position={[-0.62, 0.09, -0.2]}>
          <boxGeometry args={[0.16, 0.04, 0.11]} />
          <meshStandardMaterial color={'#E94B3C'} emissive={'#E94B3C'} emissiveIntensity={0.4} />
        </mesh>
        <mesh position={[0.62, 0.09, -0.2]}>
          <boxGeometry args={[0.16, 0.04, 0.11]} />
          <meshStandardMaterial color={'#E94B3C'} emissive={'#E94B3C'} emissiveIntensity={0.4} />
        </mesh>
      </group>
      <mesh position={[0.32, 0.7, 0.25]}>
        <boxGeometry args={[0.28, 0.11, 0.4]} />
        <meshStandardMaterial color={'#13151A'} />
      </mesh>
      <mesh position={[1.35, 0.67, -0.12]}>
        <boxGeometry args={[1.2, 0.05, 0.95]} />
        <meshStandardMaterial color={C.cream} roughness={0.95} />
      </mesh>
      <group position={[1.45, 1.63, -0.62]} rotation={[0, -0.05, 0]}>
        <mesh>
          <boxGeometry args={[1.95, 1.25, 0.12]} />
          <meshStandardMaterial color={'#0B0D12'} roughness={0.48} />
        </mesh>
        <mesh position={[0, 0, 0.066]}>
          <planeGeometry args={[1.82, 1.12]} />
          <meshBasicMaterial map={screen} />
        </mesh>
        <mesh position={[0, -0.83, -0.02]}>
          <boxGeometry args={[0.16, 0.55, 0.16]} />
          <meshStandardMaterial color={'#101218'} />
        </mesh>
      </group>
    </group>
  );
};

const Robot: React.FC<{phase: number; scale?: number}> = ({phase, scale = 1}) => {
  const talk = 0.5 + 0.5 * Math.sin(phase * 10.5);
  const bob = Math.sin(phase * 2.1) * 0.025;
  return (
    <group position={[1.35, 0.96 + bob, -0.12]} scale={scale}>
      <mesh>
        <boxGeometry args={[0.92, 0.72, 0.68]} />
        <meshStandardMaterial color={C.orange} roughness={0.42} />
      </mesh>
      <mesh position={[0, 0.365, 0]}>
        <boxGeometry args={[0.84, 0.05, 0.6]} />
        <meshStandardMaterial color={C.orangeLight} roughness={0.36} />
      </mesh>
      {[-0.3, 0.3].map((x) =>
        [-0.2, 0.2].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, -0.49, z]}>
            <boxGeometry args={[0.17, 0.28, 0.17]} />
            <meshStandardMaterial color={'#B9471F'} roughness={0.55} />
          </mesh>
        ))
      )}
      <mesh position={[0.52, 0, 0]}>
        <boxGeometry args={[0.18, 0.22, 0.26]} />
        <meshStandardMaterial color={C.orange} roughness={0.44} />
      </mesh>
      <mesh position={[-0.52, 0, 0]}>
        <boxGeometry args={[0.18, 0.22, 0.26]} />
        <meshStandardMaterial color={C.orange} roughness={0.44} />
      </mesh>
      {[-0.16, 0.16].map((x) => (
        <mesh key={x} position={[x, 0.1, 0.355]}>
          <boxGeometry args={[0.07, 0.19, 0.035]} />
          <meshStandardMaterial color={C.black} />
        </mesh>
      ))}
      <mesh position={[0, -0.12, 0.36]} scale={[1, 0.35 + talk * 0.9, 1]}>
        <boxGeometry args={[0.2, 0.055, 0.035]} />
        <meshStandardMaterial color={C.black} />
      </mesh>
    </group>
  );
};

const Presenter: React.FC<{phase: number}> = ({phase}) => {
  const bob = Math.sin(phase * 1.6) * 0.018;
  const mouth = 0.5 + 0.5 * Math.sin(phase * 8.2 + 1.2);
  return (
    <group position={[-1.4, 0.65 + bob, -0.05]}>
      <mesh position={[0, 0.68, 0]}>
        <boxGeometry args={[1.08, 1.15, 0.56]} />
        <meshStandardMaterial color={C.jacket} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.72, 0.292]}>
        <boxGeometry args={[0.26, 0.9, 0.035]} />
        <meshStandardMaterial color={'#F4F5F7'} />
      </mesh>
      {[-0.61, 0.61].map((x) => (
        <mesh key={x} position={[x, 1.12, 0]}>
          <sphereGeometry args={[0.22, 14, 14]} />
          <meshStandardMaterial color={C.jacket} roughness={0.5} />
        </mesh>
      ))}
      {[-0.76, 0.76].map((x) => (
        <mesh key={x} position={[x, 0.88, 0.03]} rotation={[0, 0, x < 0 ? -0.18 : 0.18]}>
          <boxGeometry args={[0.2, 0.66, 0.22]} />
          <meshStandardMaterial color={C.jacket} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 1.72, 0]}>
        <sphereGeometry args={[0.43, 20, 20]} />
        <meshStandardMaterial color={C.skin} roughness={0.52} />
      </mesh>
      {[-0.43, 0.43].map((x) => (
        <mesh key={x} position={[x, 1.72, 0]}>
          <sphereGeometry args={[0.085, 12, 12]} />
          <meshStandardMaterial color={C.skin} roughness={0.52} />
        </mesh>
      ))}
      <mesh position={[0, 2.08, 0]}>
        <boxGeometry args={[0.62, 0.18, 0.56]} />
        <meshStandardMaterial color={C.hair} roughness={0.84} />
      </mesh>
      <mesh position={[0, 2.2, -0.02]}>
        <boxGeometry args={[0.16, 0.17, 0.22]} />
        <meshStandardMaterial color={C.hair} roughness={0.84} />
      </mesh>
      {/* rectangular black sunglasses */}
      <mesh position={[0, 1.78, 0.38]}>
        <boxGeometry args={[0.56, 0.16, 0.05]} />
        <meshStandardMaterial color={'#101114'} roughness={0.25} />
      </mesh>
      <mesh position={[0, 1.82, 0.08]}>
        <boxGeometry args={[0.11, 0.045, 0.1]} />
        <meshStandardMaterial color={'#101114'} />
      </mesh>
      {[-0.17, 0.17].map((x) => (
        <mesh key={x} position={[x, 1.92, 0.41]} rotation={[0, 0, x < 0 ? 0.18 : -0.08]}>
          <boxGeometry args={[0.17, 0.035, 0.025]} />
          <meshStandardMaterial color={'#2B1C16'} />
        </mesh>
      ))}
      <mesh position={[0, 1.69, 0.43]} scale={[0.7, 0.4 + mouth * 0.6, 1]}>
        <sphereGeometry args={[0.07, 12, 12]} />
        <meshStandardMaterial color={'#241416'} />
      </mesh>
      <mesh position={[0, 1.81, 0.44]}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshStandardMaterial color={C.skin} roughness={0.5} />
      </mesh>
    </group>
  );
};
const Card2D: React.FC<{steps: boolean}> = ({steps}) => {
  const {camera} = useThree();
  const groupRef = useRef<THREE.Group | null>(null);
  const tex = useMemo(() => cardTex(steps), [steps]);

  useLayoutEffect(() => {
    const g = groupRef.current;
    if (!g) return;
    camera.add(g);
    g.position.set(0, 0, -10);
    g.rotation.set(0, 0, 0);
    return () => {
      camera.remove(g);
    };
  }, [camera]);

  return (
    <group ref={groupRef}>
      <mesh>
        <planeGeometry args={[5.625, 10]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
};

const CameraRig: React.FC<{sceneTimings: SceneTiming[]; frame: number; mode: string}> = ({
  sceneTimings,
  frame,
  mode,
}) => {
  const {camera} = useThree();

  const moves = useMemo((): CamMove[] => {
    const order = ['hook', 'why', 'card', 'demo', 'impact', 'cta'];
    const byId: Record<string, SceneTiming | undefined> = {};
    sceneTimings.forEach((s) => {
      byId[s.id] = s;
    });
    const valid = order.map((id) => byId[id]).filter(Boolean) as SceneTiming[];
    const transitions = [
      {dx: 1.7, dy: -0.12, ds: -0.8, dr: 0.01, ez: EZ.amMid},
      {dx: 0.0, dy: 0.0, ds: 0.0, dr: 0.0, ez: EZ.amSmooth},
      {dx: 1.5, dy: 0.04, ds: -0.6, dr: -0.008, ez: EZ.amTail},
      {dx: -0.25, dy: 0.08, ds: 0.18, dr: 0.004, ez: EZ.amSym},
      {dx: -1.2, dy: -0.04, ds: 0.45, dr: 0.0, ez: EZ.amTail},
    ];
    const out: CamMove[] = [];
    for (let i = 0; i < transitions.length; i += 1) {
      const prev = valid[i];
      const next = valid[i + 1];
      if (!prev || !next) continue;
      const dur = Math.max(1, prev.end_frame - prev.start_frame);
      out.push({
        s: prev.start_frame + dur * 0.72,
        e: next.end_frame,
        ...transitions[i],
      });
    }
    return out;
  }, [sceneTimings]);

  useLayoutEffect(() => {
    if (mode === 'card') {
      camera.position.set(0, 0, 10);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      return;
    }
    const base = {x: 0.15, y: 1.35, s: 5.4, r: 0};
    const {x, y, s, r} = evalCamChain(frame, moves, base);
    camera.position.set(x, y, s);
    camera.lookAt(0.25, 1.05, -0.4);
    camera.rotation.set(0, 0, r || 0);
    camera.updateProjectionMatrix();
  }, [camera, frame, moves, mode]);

  return null;
};

const Scene: React.FC<SceneProps> = ({sceneTimings}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const index = findIndex(sceneTimings, frame);
  const active = sceneTimings[index];
  const start = active?.start_frame ?? 0;
  const local = Math.max(0, frame - start);
  const phase = local / Math.max(1, fps);

  const mode = active?.id === 'card' ? 'card' : active?.id === 'cta' ? 'steps' : 'toy';

  return (
    <>
      <color attach="background" args={[mode === 'toy' ? C.wall : '#F7F5F1']} />

      {mode === 'card' || mode === 'steps' ? <Card2D steps={mode === 'steps'} /> : null}

      {mode === 'toy' ? (
        <>
          <ambientLight intensity={0.5} />
          <directionalLight position={[3.8, 5.5, 4.5]} intensity={1.75} color={'#FFE7D5'} />
          <pointLight position={[3.2, 2.2, 1.6]} intensity={8} color={'#FF6B5E'} distance={14} />
          <pointLight position={[-3, 1.5, 2.5]} intensity={2.2} color={'#CFE0FF'} distance={12} />
          <CameraRig sceneTimings={sceneTimings} frame={frame} mode={mode} />
          <NightWindow />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.34, 2]}>
            <planeGeometry args={[30, 16]} />
            <meshStandardMaterial color={'#191C24'} roughness={1} />
          </mesh>
          <DeskAndProps />
          <Presenter phase={phase} />
          <Robot phase={phase + 0.4} />
        </>
      ) : null}
    </>
  );
};

export default Scene;
