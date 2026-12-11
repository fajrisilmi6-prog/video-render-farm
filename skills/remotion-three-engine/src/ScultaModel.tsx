
import React, {useEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {continueRender, delayRender, staticFile} from 'remotion';

export type ScultaModelProps = {
  src?: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
};

/** Static, named-part GLB loader for Sculta-generated sets and props. */
export const ScultaModel: React.FC<ScultaModelProps> = ({
  src = 'job-assets/model.glb',
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
}) => {
  const [handle] = useState(() => delayRender(`Loading Sculta scene: ${src}`));
  const [model, setModel] = useState<THREE.Group | null>(null);
  const [loadError, setLoadError] = useState<Error | null>(null);
  const finished = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const finish = () => {
      if (!cancelled && !finished.current) {
        finished.current = true;
        continueRender(handle);
      }
    };

    new GLTFLoader().load(
      staticFile(src),
      (gltf) => {
        if (!cancelled) setModel(gltf.scene);
        finish();
      },
      undefined,
      (reason) => {
        if (!cancelled) {
          const message = reason instanceof Error ? reason.message : String(reason);
          setLoadError(new Error(`Unable to load Sculta model "${src}": ${message}`));
        }
        finish();
      },
    );

    return () => {
      cancelled = true;
    };
  }, [handle, src]);

  const instance = useMemo(() => (model ? model.clone(true) : null), [model]);

  if (loadError) throw loadError;
  if (!instance) return null;

  return (
    <primitive
      object={instance}
      position={position}
      rotation={rotation}
      scale={scale}
    />
  );
};

export default ScultaModel;
