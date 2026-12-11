import React, {useLayoutEffect} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {interpolate, useCurrentFrame} from 'remotion';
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

const cameraAnchors: Array<[number, number, number]> = [
  [3.4, 4.3, 7.6],
  [-4.0, 3.8, 7.0],
  [4.0, 3.4, 6.7],
  [-2.8, 4.5, 6.5],
  [0.2, 5.3, 8.6],
];

const CameraRig: React.FC<{index: number; local: number}> = ({index, local}) => {
  const camera = useThree((state) => state.camera as THREE.PerspectiveCamera);

  useLayoutEffect(() => {
    const anchor = cameraAnchors[Math.min(index, cameraAnchors.length - 1)];
    const push = interpolate(local, [0, 90], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    camera.position.set(
      anchor[0] * (1 - 0.10 * push),
      anchor[1] - 0.35 * push,
      anchor[2] * (1 - 0.08 * push),
    );
    camera.lookAt(0, -0.72, 0);
    camera.updateProjectionMatrix();
  }, [camera, index, local]);

  return null;
};

const DioramaNewsScene: React.FC<SceneProps> = ({sceneTimings}) => {
  const frame = useCurrentFrame();
  const index = findSceneIndex(sceneTimings, frame);
  const start = sceneTimings[index]?.start_frame ?? 0;

  return (
    <>
      <CameraRig index={index} local={Math.max(0, frame - start)} />
      <ambientLight intensity={1.15} />
      <hemisphereLight args={['#FFF3D9', '#87745C', 1.1]} />
      <directionalLight position={[4, 8, 5]} intensity={2.25} />
      <directionalLight position={[-5, 4, -3]} intensity={0.8} color="#F5B46A" />
      <pointLight position={[0, 2.5, 4]} intensity={4.5} color="#FFE1B3" distance={15} />

      {assetManifest.sculta_model ? (
        <ScultaModel
          src="job-assets/model.glb"
          position={[0, -1.16, 0]}
          scale={0.98}
        />
      ) : null}
    </>
  );
};

export default DioramaNewsScene;
