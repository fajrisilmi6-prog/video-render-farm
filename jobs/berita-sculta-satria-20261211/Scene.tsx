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
const MODEL_URL = 'job-assets/model.glb';

// Posisi kamera per segmen berita (hook -> sensor -> manfaat -> cta).
const CAM_POS: Array<[number, number, number]> = [
  [4.6, 2.2, 5.2],
  [3.2, 1.4, 4.2],
  [-3.6, 2.6, 4.6],
  [4.8, 3.0, 5.4],
];

const activeIndex = (timings: SceneTiming[], frame: number) => {
  for (let i = 0; i < timings.length; i += 1) {
    if (frame < timings[i].end_frame) return i;
  }
  return Math.max(0, timings.length - 1);
};

const CameraRig: React.FC<{index: number; local: number}> = ({index, local}) => {
  const camera = useThree((state) => state.camera as THREE.PerspectiveCamera);

  useLayoutEffect(() => {
    const base = CAM_POS[Math.min(index, CAM_POS.length - 1)] ?? CAM_POS[0];
    const sway = Math.sin(local * 0.01) * 0.35;
    camera.position.set(base[0] + sway, base[1], base[2]);
    camera.lookAt(0, 0.15, 0);
    camera.updateProjectionMatrix();
  }, [camera, index, local]);

  return null;
};

// IBL prosedural agar material PBR dari GLB tidak hitam di layar.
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

const Satellite: React.FC<{panelOpen: number; dishSweep: number; spin: number}> = ({
  panelOpen,
  dishSweep,
  spin,
}) => {
  const [gltf, setGltf] = useState<{scene: THREE.Group} | null>(null);
  const [handle] = useState(() => delayRender(`Memuat ${MODEL_URL}`));
  const doneRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    new GLTFLoader()
      .loadAsync(staticFile(MODEL_URL))
      .then((g) => {
        if (cancelled) return;
        // Exporter Sculta dapat menulis material dengan wireframe/alpha/cull
        // yang membuat mesh tak terlihat solid di Three.js (hanya edges).
        // Paksa material standar solid: warna asli dipertahankan, sisanya
        // dinormalkan; geometry LineSegments (edges) disembunyikan.
        let meshCount = 0;
        g.scene.traverse((obj: THREE.Object3D) => {
          const o = obj as THREE.Object3D & {
            isMesh?: boolean;
            isLine?: boolean;
            isLineSegments?: boolean;
          };
          if (o.isLine || o.isLineSegments) {
            o.visible = false;
            return;
          }
          if (o.isMesh) {
            meshCount += 1;
            const mesh = obj as THREE.Mesh;
            const src = Array.isArray(mesh.material)
              ? (mesh.material[0] as THREE.MeshStandardMaterial | undefined)
              : (mesh.material as THREE.MeshStandardMaterial | undefined);
            const c = src?.color;
            mesh.material = new THREE.MeshStandardMaterial({
              color: c ? c.clone() : new THREE.Color('#9fb4c8'),
              metalness: 0.35,
              roughness: 0.45,
              flatShading: true,
              side: THREE.DoubleSide,
            });
          }
        });
        console.log(`GLB Sculta dimuat: ${meshCount} mesh dipaksa solid`);
        setGltf({scene: g.scene});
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
  // Pivot panel dipindah ke tengah bus: exporter Sculta menaruh geometry panel
  // pada koordinat absolut dengan origin node di (0,0,0), sehingga rotasi
  // langsung pada node akan mengorbitkan panel menjauhi bus. Dengan menggeser
  // geometry sebesar -pivot dan menaruh node di pivot, rotasi panel menjadi
  // engsel yang benar di porosnya.
  const layout = useMemo(() => {
    if (!gltf) return null;
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const scale = 3.0 / Math.max(size.x, size.y, size.z, 0.001);
    const boom = gltf.scene.getObjectByName('boom');
    const dish = gltf.scene.getObjectByName('dish');
    const clonedBoom = boom ? (boom.clone(true) as THREE.Object3D) : null;
    if (clonedBoom && boom) {
      const boomBox = new THREE.Box3().setFromObject(clonedBoom);
      const boomCenter = boomBox.getCenter(new THREE.Vector3());
      const pivot = new THREE.Vector3(0, boomCenter.y, boomCenter.z);
      clonedBoom.traverse((obj: THREE.Object3D) => {
        const m = obj as THREE.Object3D & {isMesh?: boolean};
        if (m.isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry = mesh.geometry.clone();
          mesh.geometry.translate(-pivot.x, -pivot.y, -pivot.z);
        }
      });
      clonedBoom.position.copy(pivot);
      clonedBoom.rotation.set(0, 0, 0);
      clonedBoom.scale.set(1, 1, 1);
      clonedBoom.parent?.add(clonedBoom);
      boom.visible = false;
    }
    return {
      scale,
      offset: [
        -center.x * scale,
        -center.y * scale + 0.35,
        -center.z * scale,
      ] as [number, number, number],
      boom: clonedBoom,
      dish,
    };
  }, [gltf]);

  // Panel Sculta lahir terlipat (rotasi sumbu X penuh); segmen sensor
  // membukanya ke bidang horizontal dan dish menyapu mengikuti arah
  // pemindaian. Murni fungsi frame lewat prop.
  useLayoutEffect(() => {
    if (layout?.boom) {
      layout.boom.rotation.x = (1 - panelOpen) * (Math.PI / 2);
    }
    if (layout?.dish) {
      layout.dish.rotation.y = dishSweep;
    }
  }, [layout, panelOpen, dishSweep]);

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

// "Bumi" low-poly kecil di bawah satelit: bolaosphere + atmosfer wireframe.
// Dijaga kecil dan jauh di bawah agar satelit (bintang adegan) tetap dominan.
const EarthBelow: React.FC<{t: number}> = ({t}) => {
  return (
    <group position={[0, -4.6, -1.2]}>
      <mesh rotation={[0.12, t * 0.05, 0]}>
        <sphereGeometry args={[2.2, 24, 16]} />
        <meshStandardMaterial color="#1D4ED8" flatShading roughness={0.9} />
      </mesh>
      <mesh rotation={[0.12, t * 0.05, 0]} scale={1.06}>
        <sphereGeometry args={[2.2, 12, 8]} />
        <meshBasicMaterial color="#38BDF8" wireframe transparent opacity={0.35} />
      </mesh>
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
  const t = frame / fps;
  const spin = t * 0.28;
  // Panel membuka pada segmen sensor (1) dan tetap terbuka setelahnya.
  const panelOpen = index === 0 ? 0 : interpolate(progress, [0, 0.45], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  // Dish menyapu saat sensor aktif, lalu diam pada segmen manfaat/cta.
  const dishSweep = index === 1 ? Math.sin(t * 0.9) * 0.5 : 0;

  return (
    <>
      <CameraRig index={index} local={local} />
      <EnvRig />

      <ambientLight intensity={0.45} />
      <directionalLight position={[6, 8, 4]} intensity={2.4} />
      <pointLight position={[-5, 2, 3]} intensity={7} color="#38BDF8" distance={24} />

      <Satellite panelOpen={panelOpen} dishSweep={dishSweep} spin={spin} />
      <EarthBelow t={t} />
    </>
  );
};

export default Scene;
