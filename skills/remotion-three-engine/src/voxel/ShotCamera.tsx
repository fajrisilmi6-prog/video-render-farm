import React, {useLayoutEffect} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import type {SceneTiming} from '../types';
import {EZ} from '../lib/mograph_kit';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const lerpVec3 = (
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

export type ShotDef = {
  /** Sinkron dengan scene_id (segment id di narration.json) */
  sceneId: string;
  fromPos: [number, number, number];
  toPos: [number, number, number];
  fromLookAt: [number, number, number];
  toLookAt: [number, number, number];
};

export const ShotCamera: React.FC<{
  sceneTimings: SceneTiming[];
  shots: ShotDef[];
  lookAtUp?: [number, number, number];
}> = ({sceneTimings, shots}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const camera = useThree((state) => state.camera as THREE.PerspectiveCamera);

  const activeSceneIndex = (() => {
    for (let i = 0; i < sceneTimings.length; i += 1) {
      if (frame < sceneTimings[i].end_frame) return i;
    }
    return Math.max(0, sceneTimings.length - 1);
  })();

  const activeScene = sceneTimings[activeSceneIndex];
  const shot = shots.find((s) => s.sceneId === activeScene?.id) ?? shots[0];

  const start = activeScene?.start_frame ?? 0;
  const end = activeScene?.end_frame ?? start + fps;
  const dur = Math.max(1, end - start);
  const local = frame - start;

  const t = Math.max(0, Math.min(1, local / dur));
  const eased = EZ.amTail(t);

  useLayoutEffect(() => {
    if (!shot) return;

    const pos = lerpVec3(shot.fromPos, shot.toPos, eased);
    const look = lerpVec3(shot.fromLookAt, shot.toLookAt, eased);

    camera.position.set(pos[0], pos[1], pos[2]);
    camera.lookAt(look[0], look[1], look[2]);
    camera.updateProjectionMatrix();
  }, [camera, eased, shot]);

  return null;
};
