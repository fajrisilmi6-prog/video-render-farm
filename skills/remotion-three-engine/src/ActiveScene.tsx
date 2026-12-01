import React, {useLayoutEffect} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import type {SceneTiming} from './types';

type ActiveSceneProps = {
  sceneTimings: SceneTiming[];
};

const findSceneIndex = (timings: SceneTiming[], frame: number) => {
  if (timings.length === 0) return 0;
  for (let i = 0; i < timings.length; i += 1) {
    if (frame < timings[i].end_frame) return i;
  }
  return timings.length - 1;
};

const CameraRig: React.FC<{index: number; local: number}> = ({index, local}) => {
  const camera = useThree((state) => state.camera as THREE.PerspectiveCamera);

  useLayoutEffect(() => {
    if (index === 0) {
      const angle = local * 0.018;
      camera.position.set(Math.sin(angle) * 6.2, 2.4, Math.cos(angle) * 6.2);
    } else if (index === 1) {
      const approach = Math.min(1, local / 60);
      camera.position.set(0, 1.2, 7 - approach * 3.2);
    } else {
      camera.position.set(Math.sin(local * 0.014) * 4.2, 2.8, 7.2);
    }
    camera.lookAt(0, 0.25, 0);
    camera.updateProjectionMatrix();
  }, [camera, index, local]);

  return null;
};

const ActiveScene: React.FC<ActiveSceneProps> = ({sceneTimings}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const index = findSceneIndex(sceneTimings, frame);
  const start = sceneTimings[index]?.start_frame ?? 0;
  const local = Math.max(0, frame - start);
  const spin = frame / fps;

  return (
    <>
      <CameraRig index={index} local={local} />

      <ambientLight intensity={0.7} />
      <directionalLight position={[4, 6, 5]} intensity={1.9} />
      <pointLight position={[-4, -1, 3]} intensity={9} color="#E0632A" distance={22} />

      {index === 0 ? (
        <mesh rotation={[spin * 0.45, spin * 0.7, 0]} position={[0, 0.3, 0]}>
          <icosahedronGeometry args={[1.4, 0]} />
          <meshStandardMaterial color="#E0632A" flatShading />
        </mesh>
      ) : null}

      {index === 1 ? (
        <mesh rotation={[spin * 0.3, spin * 0.9, 0]} position={[0, 0.2, 0]}>
          <boxGeometry args={[2, 2, 2]} />
          <meshStandardMaterial color="#4CC9F0" flatShading />
        </mesh>
      ) : null}

      {index === 2 ? (
        <mesh rotation={[spin * 0.5, spin * 0.6, spin * 0.2]} position={[0, 0.2, 0]}>
          <torusGeometry args={[1.2, 0.42, 8, 16]} />
          <meshStandardMaterial color="#FACC15" flatShading />
        </mesh>
      ) : null}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.6, 0]}>
        <planeGeometry args={[24, 24]} />
        <meshStandardMaterial color="#121A2C" roughness={1} />
      </mesh>
    </>
  );
};

export default ActiveScene;
