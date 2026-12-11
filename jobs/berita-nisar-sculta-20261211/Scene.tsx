import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  continueRender,
  delayRender,
  spring,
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

// Posisi kamera yang disengaja per segmen — peralihan diinterpolasi halus
// antar-segmen (bukan lompat seperti potongan kamera lama). Pose satelit
// per segmen juga diskrit (lihat POSES di bawah): gerak kamera kecil per
// beat lalu diam — bukan rotasi kontinu (Tversky et al.; Mayer segmenting).
const CAM_POSES: Array<{
  pos: [number, number, number];
  target: [number, number, number];
}> = [
  // hook: hero besar dari sisi reflektor
  {pos: [6.4, 2.6, 7.2], target: [0.4, 0.2, 0]},
  // bloom: mundur, payung terlihat mengembang
  {pos: [7.6, 3.4, 9.2], target: [0.4, 0.3, 0]},
  // sensor: dekat ke bus + cone radar menyala
  {pos: [4.4, 1.6, 6.0], target: [0, 0.1, 0]},
  // manfaat: lebar, permukaan bumi terlihat di bawah
  {pos: [-6.8, 3.2, 8.6], target: [0, -0.3, 0]},
  // cta: hero akhir yang tenang
  {pos: [5.6, 2.4, 8.0], target: [0.2, 0.1, 0]},
];

// Pose diskrit satelit per segmen: [tiltX, rotasiY]. Diinterpolasi halus
// hanya selama 18 frame pertama segmen (blend kamera yang sama), lalu
// ditahan diam selama segmen — pembaca memproses satu ide per beat.
const SAT_POSES: Array<[number, number]> = [
  [0.30, -0.45], // hook: reflektor menghadap kamera-kiri
  [0.32, -0.15], // bloom: sedikit berputar saat mekar, lalu diam
  [0.26, 0.35], // sensor: bus + reflektor terlihat, cone menyala
  [0.38, 0.85], // manfaat: miring lebar ke Bumi
  [0.30, 1.15], // cta: hero akhir
];

const activeIndex = (timings: SceneTiming[], frame: number) => {
  for (let i = 0; i < timings.length; i += 1) {
    if (frame < timings[i].end_frame) return i;
  }
  return Math.max(0, timings.length - 1);
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

// Kamera deterministik: pose per-segmen + drift mikro kontinu + transisi
// halus 18 frame di batas segmen. Tanpa lompatan.
const CameraRig: React.FC<{timings: SceneTiming[]}> = ({timings}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const camera = useThree((state) => state.camera as THREE.PerspectiveCamera);

  useLayoutEffect(() => {
    const index = activeIndex(timings, frame);
    const seg = timings[index];
    const start = seg?.start_frame ?? 0;
    const duration = Math.max(1, seg?.duration_frames ?? 30);
    const t = frame / fps;
    const pose = CAM_POSES[Math.min(index, CAM_POSES.length - 1)] ?? CAM_POSES[0];
    const prev =
      CAM_POSES[Math.max(0, Math.min(index - 1, CAM_POSES.length - 1))] ??
      CAM_POSES[0];

    // Blend masuk 18 frame pertama segmen dari pose segmen sebelumnya.
    const blendIn =
      index > 0
        ? clamp01((frame - start) / 18)
        : 1;
    const mix = (a: number, b: number) => a + (b - a) * blendIn;

    const driftX = Math.sin(t * 0.35) * 0.22;
    const driftY = Math.sin(t * 0.27 + 1.3) * 0.14;

    const px = mix(prev.pos[0], pose.pos[0]) + driftX;
    const py = mix(prev.pos[1], pose.pos[1]) + driftY;
    const pz = mix(prev.pos[2], pose.pos[2]);
    const tx = mix(prev.target[0], pose.target[0]);
    const ty = mix(prev.target[1], pose.target[1]);
    const tz = mix(prev.target[2], pose.target[2]);

    camera.position.set(px, py, pz);
    camera.lookAt(tx, ty, tz);
    camera.updateProjectionMatrix();
    void duration;
  }, [camera, frame, fps, timings]);

  return null;
};

// IBL prosedural agar material PBR dari GLB tidak hitam di layar terang.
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

// Segmen terlihat di frame f: 0=hook 1=bloom 2=sensor 3=manfaat 4=cta
const segProgress = (
  timings: SceneTiming[],
  frame: number,
  _fps: number,
) => {
  const index = activeIndex(timings, frame);
  const seg = timings[index];
  const local = Math.max(0, frame - (seg?.start_frame ?? 0));
  const duration = Math.max(1, seg?.duration_frames ?? 30);
  return {
    index,
    local,
    progress: clamp01(local / duration),
  };
};

const Nisar: React.FC<{timings: SceneTiming[]}> = ({timings}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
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
              color: c ? c.clone() : new THREE.Color('#c8ccd2'),
              metalness: 0.45,
              roughness: 0.38,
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

  // Layout: center + fit seluruh model NISAR ke lebar ~7.2 unit dunia,
  // lalu siapkan node-node bernama untuk animasi. Semua fungsi murni dari
  // bounding box GLB (bukan dari frame).
  const layout = useMemo(() => {
    if (!gltf) return null;
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const scale = 7.2 / maxDim;

    const reflector = gltf.scene.getObjectByName('reflector');

    // Pivot reflektor: exporter menaruh geometry pada koordinat absolut
    // dengan origin node di (0,0,0). Geser geometry sebesar -center agar
    // scale node membuka dari poros reflektor sendiri, bukan origin GLB.
    let reflectorPivot: THREE.Group | null = null;
    if (reflector) {
      const rbox = new THREE.Box3().setFromObject(reflector);
      const rc = rbox.getCenter(new THREE.Vector3());
      const geo = reflector as THREE.Mesh;
      const geom = geo.geometry as THREE.BufferGeometry | undefined;
      if (geom) {
        geom.translate(-rc.x, -rc.y, -rc.z);
        geom.computeVertexNormals();
      }
      reflectorPivot = new THREE.Group();
      reflectorPivot.name = 'reflectorPivot';
      reflectorPivot.position.copy(rc);
      gltf.scene.add(reflectorPivot);
      reflectorPivot.attach(reflector);
      reflector.visible = true;
    }

    return {
      scale,
      offset: [
        -center.x * scale,
        -center.y * scale + 0.55,
        -center.z * scale,
      ] as [number, number, number],
      reflectorPivot,
    };
  }, [gltf]);

  const {index, progress} = segProgress(timings, frame, fps);
  const t = frame / fps;

  // Bloom reflektor: hook = mengembang sebagian, bloom = terbuka penuh
  // (spring), lalu tetap terbuka. Deterministik dari frame.
  const bloomStart = timings[1]?.start_frame ?? 0;
  const bloomSpring = spring({
    frame: Math.max(0, frame - bloomStart),
    fps,
    config: {damping: 22, stiffness: 90, mass: 0.8},
  });
  const reflectorScale =
    index === 0
      ? 0.86 + progress * 0.14
      : 0.86 + 0.14 + bloomSpring * 0.28;

  // Pose diskrit per segmen + blend 18 frame di batas segmen (sama seperti
  // kamera). Tanpa rotasi kontinu: satelit diam selama segmen berjalan.
  const seg0 = timings[index];
  const segStart = seg0?.start_frame ?? 0;
  const blendIn = index > 0 ? clamp01((frame - segStart) / 18) : 1;
  const poseNow = SAT_POSES[Math.min(index, SAT_POSES.length - 1)] ?? SAT_POSES[0];
  const posePrev =
    SAT_POSES[Math.max(0, Math.min(index - 1, SAT_POSES.length - 1))] ??
    SAT_POSES[0];
  const tilt = posePrev[0] + (poseNow[0] - posePrev[0]) * blendIn;
  const spinY = posePrev[1] + (poseNow[1] - posePrev[1]) * blendIn;

  // Cone radar menyapu berkala pada segmen sensor (2); redup di segmen lain.
  const radarOn = index === 2;
  const radarPulse = radarOn ? 0.55 + Math.sin(t * 2.4) * 0.25 : 0;

  useLayoutEffect(() => {
    if (layout?.reflectorPivot) {
      const s = Math.max(0.05, reflectorScale);
      layout.reflectorPivot.scale.set(s, s, s);
    }
  }, [layout, reflectorScale]);

  if (!gltf || !layout) {
    // Capture tertahan delayRender sampai GLB siap; kotak ini hanya jaga-jaga.
    return (
      <mesh rotation={[0.4 * t, 0.7 * t, 0]}>
        <boxGeometry args={[1.6, 1.6, 1.6]} />
        <meshStandardMaterial color="#E8B54D" flatShading wireframe />
      </mesh>
    );
  }

  return (
    <group position={[0, 0.55, 0]}>
      <group
        position={layout.offset}
        scale={layout.scale}
        rotation={[tilt, spinY, 0]}
      >
        <primitive object={gltf.scene} />
      </group>

      {/* Cone sinyal radar: muncul hanya pada segmen sensor, menyorot dari
          reflektor ke permukaan. Opacity deterministik dari frame. Satu
          signaling per beat (Alpizar et al.): cone inilah sorotnya di
          segmen sensor; chip SVG segmen ini dibuat lime agar saling
          menguatkan, bukan bersaing dengan sorot lain. */}
      {radarOn ? (
        <mesh position={[2.6, -0.7, 0.4]} rotation={[0, 0, -0.9]}>
          <coneGeometry args={[1.15, 5.2, 24, 1, true]} />
          <meshBasicMaterial
            color="#FACC15"
            transparent
            opacity={Math.max(0.12, radarPulse)}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ) : null}
    </group>
  );
};

// "Bumi" low-poly di bawah satelit: bolaosphere + atmosfer wireframe.
// Dijaga rendah agar satelit (bintang adegan) tetap dominan.
const EarthBelow: React.FC<{t: number; active: boolean}> = ({t, active}) => {
  return (
    <group position={[0, -5.4, -1.4]}>
      <mesh rotation={[0.18, t * 0.04, 0]}>
        <sphereGeometry args={[2.6, 24, 16]} />
        <meshStandardMaterial color="#2563EB" flatShading roughness={0.85} />
      </mesh>
      <mesh rotation={[0.18, t * 0.04, 0]} scale={1.06}>
        <sphereGeometry args={[2.6, 12, 8]} />
        <meshBasicMaterial color="#7DD3FC" wireframe transparent opacity={0.3} />
      </mesh>
      {active ? (
        <mesh position={[0, 2.75, 0]}>
          <ringGeometry args={[1.7, 1.85, 40]} />
          <meshBasicMaterial color="#FACC15" transparent opacity={0.75} side={THREE.DoubleSide} />
        </mesh>
      ) : null}
    </group>
  );
};

const Scene: React.FC<SceneProps> = ({sceneTimings}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const index = activeIndex(sceneTimings, frame);
  const t = frame / fps;

  return (
    <>
      <CameraRig timings={sceneTimings} />
      <EnvRig />

      <ambientLight intensity={0.85} />
      <directionalLight position={[6, 9, 5]} intensity={2.6} color="#FFF4E0" />
      <pointLight position={[-6, 3, 4]} intensity={6} color="#38BDF8" distance={30} />

      <Nisar timings={sceneTimings} />
      <EarthBelow t={t} active={index === 3} />
    </>
  );
};

export default Scene;
