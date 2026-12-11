import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type {SceneTiming} from './types';

type SceneProps = {
  sceneTimings: SceneTiming[];
};

// GLB hasil build Sculta di GitHub Actions dari jobs/<job>/model.sculta
// (disalin workflow ke public/job-assets/ sebelum render).
const MODEL_URL = 'job-assets/flange-bolt.glb';

const activeIndex = (timings: SceneTiming[], frame: number) => {
  for (let i = 0; i < timings.length; i += 1) {
    if (frame < timings[i].end_frame) return i;
  }
  return Math.max(0, timings.length - 1);
};

const CameraRig: React.FC<{index: number; local: number}> = ({index, local}) => {
  const camera = useThree((state) => state.camera as THREE.PerspectiveCamera);

  useLayoutEffect(() => {
    if (index === 0) {
      const angle = local * 0.016;
      camera.position.set(Math.sin(angle) * 6.4, 2.6, Math.cos(angle) * 6.4);
    } else if (index === 1) {
      const dolly = Math.min(1, local / 80);
      camera.position.set(-3.4 + dolly * 1.6, 1.9, 6.4 - dolly * 1.3);
    } else {
      const pull = Math.min(1, local / 90);
      camera.position.set(Math.sin(local * 0.011) * 4.4, 3.4 + pull * 0.6, 7.4 - pull * 0.4);
    }
    camera.lookAt(0, 0.15, 0);
    camera.updateProjectionMatrix();
  }, [camera, index, local]);

  return null;
};

// IBL prosedural agar material metalik PBR dari GLB tidak hitam di layar.
// RoomEnvironment murni geometri: deterministik antar-frame dan antar-runner.
const EnvRig: React.FC = () => {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);

  useLayoutEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const tex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = tex;
    return () => {
      scene.environment = null;
      tex.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  return null;
};

const ScultaAssembly: React.FC<{explode: number; spin: number}> = ({explode, spin}) => {
  const [gltf, setGltf] = useState<{scene: THREE.Group} | null>(null);
  const [handle] = useState(() => delayRender(`Memuat ${MODEL_URL}`));
  const doneRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    new GLTFLoader()
      .loadAsync(staticFile(MODEL_URL))
      .then((g) => {
        if (!cancelled) setGltf({scene: g.scene});
      })
      .catch((err) => {
        console.error('Gagal memuat GLB Sculta', err);
      })
      .finally(() => {
        if (!cancelled && !doneRef.current) {
          doneRef.current = true;
          continueRender(handle);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [handle]);

  // Center + fit model sekali per aset (fungsi murni dari GLB, bukan dari frame).
  const layout = useMemo(() => {
    if (!gltf) return null;
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const scale = 2.7 / Math.max(size.x, size.z, 0.001);
    const bolt = gltf.scene.getObjectByName('bolt');
    return {
      scale,
      offset: [
        -center.x * scale,
        -center.y * scale + 0.25,
        -center.z * scale,
      ] as [number, number, number],
      bolt: bolt ?? null,
      boltY: bolt ? bolt.position.y : 0,
    };
  }, [gltf]);

  // Baut terangkat dari poros flange: murni fungsi frame lewat prop `explode`.
  useLayoutEffect(() => {
    if (layout?.bolt) {
      layout.bolt.position.y = layout.boltY + explode;
    }
  }, [layout, explode]);

  if (!gltf || !layout) {
    // Capture tertahan delayRender sampai GLB siap; kotak ini hanya jaga-jaga.
    return (
      <mesh rotation={[spin * 0.4, spin * 0.7, 0]}>
        <boxGeometry args={[1.4, 1.4, 1.4]} />
        <meshStandardMaterial color="#4CC9F0" flatShading wireframe />
      </mesh>
    );
  }

  return (
    <group position={layout.offset} scale={layout.scale} rotation={[0, spin, 0]}>
      <primitive object={gltf.scene} />
    </group>
  );
};

const Scene: React.FC<SceneProps> = ({sceneTimings}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const index = activeIndex(sceneTimings, frame);
  const start = sceneTimings[index]?.start_frame ?? 0;
  const duration = Math.max(1, sceneTimings[index]?.duration_frames ?? 30);
  const local = Math.max(0, frame - start);
  const progress = interpolate(local, [0, duration], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const spin = (frame / fps) * 0.55;
  // Segmen demo: baut naik lalu turun lagi mengikuti kurva sinus per segmen.
  const explode = index === 1 ? Math.sin(progress * Math.PI) * 0.03 : 0;

  return (
    <>
      <CameraRig index={index} local={local} />
      <EnvRig />

      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 8, 4]} intensity={2.2} />
      <pointLight position={[-4, 1, 3]} intensity={8} color="#E0632A" distance={22} />

      <ScultaAssembly explode={explode} spin={spin} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.2, 0]}>
        <planeGeometry args={[28, 28]} />
        <meshStandardMaterial color="#121A2C" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.18, 0]}>
        <torusGeometry args={[2.3, 0.015, 6, 72]} />
        <meshBasicMaterial color="#2DD4BF" />
      </mesh>
    </>
  );
};

export default Scene;
