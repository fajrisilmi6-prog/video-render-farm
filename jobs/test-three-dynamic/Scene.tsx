import React, {useLayoutEffect} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import type {SceneTiming} from './types';

type SceneProps = {
  sceneTimings: SceneTiming[];
};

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
      const angle = local * 0.02;
      camera.position.set(Math.sin(angle) * 5.6, 2.1, Math.cos(angle) * 5.6);
    } else if (index === 1) {
      const dolly = Math.min(1, local / 75);
      camera.position.set(-3.2 + dolly * 2.6, 1.5, 7.2 - dolly * 2.4);
    } else {
      const pull = Math.min(1, local / 90);
      camera.position.set(Math.sin(local * 0.012) * 3.4, 3.2 + pull, 8.4 - pull * 1.4);
    }
    camera.lookAt(0, 0.2, 0);
    camera.updateProjectionMatrix();
  }, [camera, index, local]);

  return null;
};

const TestThreeScene: React.FC<SceneProps> = ({sceneTimings}) => {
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
  const spin = frame / fps;

  return (
    <>
      <CameraRig index={index} local={local} />

      <ambientLight intensity={0.55} />
      <directionalLight position={[5, 7, 4]} intensity={2.1} />
      <pointLight position={[-3, -1, 4]} intensity={10} color="#4CC9F0" distance={20} />

      {index === 0 ? (
        <group rotation={[spin * 0.35, spin * 0.6, 0]} scale={0.85 + progress * 0.25}>
          <mesh>
            <icosahedronGeometry args={[1.35, 0]} />
            <meshStandardMaterial color="#E0632A" flatShading />
          </mesh>
          <mesh position={[1.7, -1.1, 0]} rotation={[0, spin, 0]}>
            <coneGeometry args={[0.42, 0.95, 5]} />
            <meshStandardMaterial color="#FFD84D" flatShading />
          </mesh>
        </group>
      ) : null}

      {index === 1 ? (
        <group rotation={[0, spin * 0.5, 0]}>
          {[-2, 0, 2].map((x, i) => (
            <mesh key={x} position={[x, -0.2 + (i % 2) * 0.6, 0]} rotation={[spin * 0.2, spin * 0.4, 0]}>
              <boxGeometry args={[1.05, 1.05, 1.05]} />
              <meshStandardMaterial color={i === 1 ? '#4CC9F0' : '#E0632A'} flatShading />
            </mesh>
          ))}
        </group>
      ) : null}

      {index === 2 ? (
        <group rotation={[spin * 0.4, spin * 0.55, 0]} scale={0.9 + progress * 0.2}>
          <mesh>
            <torusGeometry args={[1.25, 0.4, 6, 12]} />
            <meshStandardMaterial color="#FFD84D" flatShading />
          </mesh>
          <mesh position={[0, -2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[1.9, 2.2, 0.28, 7]} />
            <meshStandardMaterial color="#4CC9F0" flatShading />
          </mesh>
        </group>
      ) : null}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.4, 0]}>
        <planeGeometry args={[28, 28]} />
        <meshStandardMaterial color="#111827" roughness={1} />
      </mesh>
    </>
  );
};

export default TestThreeScene;
