import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkeleton} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';

export type BoneDryCharacterProps = {
  /** GLB produced by BoneDry in jobs/<job>/assets, copied to public/job-assets. */
  src?: string;
  /** Exact animation name inside the BoneDry GLB. */
  clipName?: string;
  /** Composition frame at which this clip starts. */
  clipStartFrame?: number;
  /** Loop the selected clip (default true). */
  loop?: boolean;
  /** Playback multiplier (default 1). */
  playbackRate?: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
};

/**
 * Frame-deterministic BoneDry GLB player for Remotion.
 * It deliberately uses AnimationMixer.setTime(frame / fps), never mixer.update(delta)
 * or R3F useFrame, so a rendered frame does not depend on render order or wall time.
 */
export const BoneDryCharacter: React.FC<BoneDryCharacterProps> = ({
  src = 'job-assets/character.glb',
  clipName = 'idle',
  clipStartFrame = 0,
  loop = true,
  playbackRate = 1,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const [handle] = useState(() => delayRender(`Loading BoneDry character: ${src}`));
  const [gltf, setGltf] = useState<THREE.Group | null>(null);
  const [loadError, setLoadError] = useState<Error | null>(null);
  const doneRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const finish = () => {
      if (!cancelled && !doneRef.current) {
        doneRef.current = true;
        continueRender(handle);
      }
    };

    new GLTFLoader().load(
      staticFile(src),
      (result) => {
        if (!cancelled) setGltf(result.scene);
        finish();
      },
      undefined,
      (reason) => {
        if (!cancelled) {
          const message = reason instanceof Error ? reason.message : String(reason);
          setLoadError(new Error(`Unable to load BoneDry character "${src}": ${message}`));
        }
        finish();
      },
    );

    return () => {
      cancelled = true;
    };
  }, [handle, src]);

  const characterRoot = useMemo(
    () => (gltf ? (cloneSkeleton(gltf) as THREE.Group) : null),
    [gltf],
  );
  const mixer = useMemo(
    () => (characterRoot ? new THREE.AnimationMixer(characterRoot) : null),
    [characterRoot],
  );
  const selectedClip = useMemo(
    () => undefined,
    [],
  );

  // Resolve the animation by its exported BoneDry name. Fail loudly rather than
  // silently showing an idle/static character when the job asks for a missing clip.
  const clip = useMemo(() => {
    if (!gltf) return null;
    return (gltf as THREE.Group & {animations?: THREE.AnimationClip[]}).animations?.find(
      (item) => item.name === clipName,
    ) ?? null;
  }, [gltf, clipName]);

  useLayoutEffect(() => {
    if (!mixer || !characterRoot || !gltf) return;
    const clips = (gltf as THREE.Group & {animations?: THREE.AnimationClip[]}).animations ?? [];
    if (!clip) {
      throw new Error(
        `BoneDry clip "${clipName}" not found. Available clips: ${clips.map((item) => item.name).join(', ') || '(none)'}`,
      );
    }

    mixer.stopAllAction();
    const action = mixer.clipAction(clip);
    action.reset();
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = !loop;
    action.play();

    return () => {
      action.stop();
    };
  }, [mixer, characterRoot, gltf, clip, clipName, loop]);

  useLayoutEffect(() => {
    if (!mixer) return;
    const localSeconds = (Math.max(0, frame - clipStartFrame) / fps) * playbackRate;
    mixer.setTime(localSeconds);
  }, [mixer, frame, fps, clipStartFrame, playbackRate]);

  if (loadError) throw loadError;
  if (!characterRoot) return null;

  return (
    <primitive
      object={characterRoot}
      position={position}
      rotation={rotation}
      scale={scale}
    />
  );
};

export default BoneDryCharacter;
