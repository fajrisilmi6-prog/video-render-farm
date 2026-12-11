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
  for (let i = 0; i < items.length; i += 1) {
    if (frame < items[i].end_frame) return i;
  }
  return Math.max(0, items.length - 1);
};

const CameraRig: React.FC<{index: number; local: number}> = ({index, local}) => {
  const camera = useThree((state) => state.camera as THREE.PerspectiveCamera);

  useLayoutEffect(() => {
    const dolly = interpolate(local, [0, 90], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    if (index === 0) {
      camera.position.set(3.4, 1.8, 6.8 - dolly * 0.8);
    } else if (index === 1) {
      camera.position.set(-2.8 + dolly * 1.1, 1.45, 5.7 - dolly * 1.0);
    } else {
      camera.position.set(2.6 - dolly * 1.1, 2.0, 6.4 - dolly * 0.7);
    }
    camera.lookAt(0, 0.15, 0);
    camera.updateProjectionMatrix();
  }, [camera, index, local]);

  return null;
};

const ThreeCartoonStory: React.FC<SceneProps> = ({sceneTimings}) => {
  const frame = useCurrentFrame();
  const index = findSceneIndex(sceneTimings, frame);
  const active = sceneTimings[index];
  const start = active?.start_frame ?? 0;
  const local = Math.max(0, frame - start);

  // Change the BoneDry clip at scene boundaries; the helper evaluates each clip
  // from its own scene start frame, so rerendering any frame is deterministic.
  const clipName = index === 0 ? 'idle' : index === 1 ? 'talk' : index === 2 ? 'walk' : 'talk';

  return (
    <>
      <CameraRig index={index} local={local} />
      <color attach="background" args={['#172338']} />
      <ambientLight intensity={0.8} />
      <hemisphereLight args={['#dceaff', '#344054', 1.25]} />
      <directionalLight position={[4, 7, 5]} intensity={2.1} castShadow />
      <pointLight position={[-3, 2, 2]} intensity={8} color="#ffb66e" distance={14} />

      {/* Simple office set; replace/add Sculta-made props per job as needed. */}
      <mesh position={[0, -1.35, 0]} receiveShadow>
        <boxGeometry args={[14, 0.3, 12]} />
        <meshStandardMaterial color="#303a4e" roughness={0.9} />
      </mesh>
      <mesh position={[0, 2.6, -4.8]}>
        <boxGeometry args={[14, 8, 0.25]} />
        <meshStandardMaterial color="#29364d" roughness={0.95} />
      </mesh>
      {assetManifest.sculta_model ? (
        <ScultaModel
          src="job-assets/model.glb"
          position={[-2.4, -1.2, -0.6]}
          scale={1}
        />
      ) : (
        <>
          <mesh position={[-2.4, -0.45, -0.6]} castShadow>
            <boxGeometry args={[2.7, 0.16, 1.1]} />
            <meshStandardMaterial color="#b97842" roughness={0.72} />
          </mesh>
          <mesh position={[-2.4, -0.9, -0.6]}>
            <boxGeometry args={[0.14, 0.95, 0.14]} />
            <meshStandardMaterial color="#65452f" />
          </mesh>
          <mesh position={[-2.4, -0.9, -1.0]}>
            <boxGeometry args={[0.14, 0.95, 0.14]} />
            <meshStandardMaterial color="#65452f" />
          </mesh>
        </>
      )}

      {assetManifest.bonedry_character ? (
        <BoneDryCharacter
          src="job-assets/character.glb"
          clipName={clipName}
          clipStartFrame={start}
          position={[0.65, -1.2, 0.2]}
          scale={1.2}
        />
      ) : null}
    </>
  );
};

export default ThreeCartoonStory;
