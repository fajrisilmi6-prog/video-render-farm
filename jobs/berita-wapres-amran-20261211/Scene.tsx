import React, {useLayoutEffect} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {interpolate, useCurrentFrame} from 'remotion';
import BoneDryCharacter from './BoneDryCharacter';
import ScultaModel from './ScultaModel';
import assetManifest from '../public/job-assets/asset_manifest.json';
import type {SceneTiming} from './types';

type SceneProps = {sceneTimings: SceneTiming[]};

const findSceneIndex = (items: SceneTiming[], frame: number) => {
  if (items.length === 0) return 0;
  for (let i = 0; i < items.length; i += 1) {
    if (frame < items[i].end_frame) return i;
  }
  return items.length - 1;
};

const CameraRig: React.FC<{index: number; local: number}> = ({index, local}) => {
  const camera = useThree((state) => state.camera as THREE.PerspectiveCamera);

  useLayoutEffect(() => {
    const dolly = interpolate(local, [0, 105], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    if (index === 0) {
      camera.position.set(3.0 - dolly * 0.35, 1.8, 8.2 - dolly * 0.8);
    } else if (index === 1) {
      camera.position.set(-2.5 + dolly * 0.65, 1.55, 7.4 - dolly * 0.55);
    } else if (index === 2) {
      camera.position.set(2.3 - dolly * 0.6, 2.0, 7.7 - dolly * 0.65);
    } else if (index === 3) {
      camera.position.set(-1.8 + dolly * 0.45, 1.65, 6.8 - dolly * 0.4);
    } else {
      camera.position.set(0.3, 2.5, 8.8 - dolly * 0.7);
    }
    camera.lookAt(0, 0.0, 0);
    camera.updateProjectionMatrix();
  }, [camera, index, local]);

  return null;
};

const ThreeCartoonNews: React.FC<SceneProps> = ({sceneTimings}) => {
  const frame = useCurrentFrame();
  const index = findSceneIndex(sceneTimings, frame);
  const active = sceneTimings[index];
  const start = active?.start_frame ?? 0;
  const local = Math.max(0, frame - start);
  const clipName = index === 0 ? 'idle' : index === 4 ? 'idle' : 'talk';

  return (
    <>
      <CameraRig index={index} local={local} />
      <color attach="background" args={['#101d30']} />
      <ambientLight intensity={0.78} />
      <hemisphereLight args={['#e4efff', '#334155', 1.05]} />
      <directionalLight position={[4, 7, 5]} intensity={2.0} castShadow />
      <pointLight position={[-3, 2, 2]} intensity={7} color="#f2b35b" distance={15} />

      <mesh position={[0, -1.38, 0]} receiveShadow>
        <boxGeometry args={[13, 0.28, 12]} />
        <meshStandardMaterial color="#243248" roughness={0.92} />
      </mesh>

      {assetManifest.sculta_model ? (
        <ScultaModel
          src="job-assets/model.glb"
          position={[-0.55, -1.18, -0.75]}
          scale={0.62}
        />
      ) : null}

      {assetManifest.bonedry_character ? (
        <BoneDryCharacter
          src="job-assets/character.glb"
          clipName={clipName}
          clipStartFrame={start}
          position={[0.82, -1.18, 0.55]}
          scale={1.15}
          rotation={[0, -0.08, 0]}
        />
      ) : null}
    </>
  );
};

export default ThreeCartoonNews;
