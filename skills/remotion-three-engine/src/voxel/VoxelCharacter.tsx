import React from 'react';
import {useCurrentFrame} from 'remotion';

export type VoxelPose = 'idle' | 'talk' | 'sit' | 'walk' | 'pour' | 'sweep';

export const VoxelCharacter: React.FC<{
  position: [number, number, number];
  rotationY?: number;
  shirtColor?: string;
  pantsColor?: string;
  hairColor?: string;
  pose?: VoxelPose;
  propType?: 'none' | 'cup' | 'kettle' | 'broom';
}> = ({
  position,
  rotationY = 0,
  shirtColor = '#2e6f5e',
  pantsColor = '#2b3445',
  hairColor = '#3b2b20',
  pose = 'idle',
  propType = 'none',
}) => {
  const frame = useCurrentFrame();
  const isBlink = frame % 110 < 4;

  const talkBob = pose === 'talk'
    ? Math.sin(frame * 0.35) * 0.04
    : Math.sin(frame * 0.08) * 0.015;

  const armSwing =
    pose === 'pour'
      ? -0.9 + Math.sin(frame * 0.12) * 0.15
      : pose === 'sweep'
        ? -0.6 + Math.sin(frame * 0.25) * 0.45
        : pose === 'talk'
          ? -0.25 + Math.sin(frame * 0.22) * 0.18
          : Math.sin(frame * 0.08) * 0.05;

  return (
    <group
      position={[position[0], position[1] + talkBob, position[2]]}
      rotation={[0, rotationY, 0]}
    >
      {/* Head/pivot */}
      <group position={[0, 1.55, 0]}>
        <mesh>
          <boxGeometry args={[0.58, 0.56, 0.56]} />
          <meshStandardMaterial color="#e8be96" />
        </mesh>
        <mesh position={[0, 0.26, -0.02]}>
          <boxGeometry args={[0.62, 0.16, 0.6]} />
          <meshStandardMaterial color={hairColor} />
        </mesh>

        {/* eyes (blink) */}
        {[-0.12, 0.12].map((ex, i) => (
          <mesh key={i} position={[ex, 0.02, 0.29]}>
            <boxGeometry args={[0.08, isBlink ? 0.015 : 0.09, 0.02]} />
            <meshStandardMaterial color="#1a1a1a" />
          </mesh>
        ))}
      </group>

      {/* torso */}
      <mesh position={[0, 0.92, 0]}>
        <boxGeometry args={[0.56, 0.68, 0.32]} />
        <meshStandardMaterial color={shirtColor} />
      </mesh>

      {/* arms anchored at shoulders */}
      <group position={[-0.38, 1.2, 0]} rotation={[armSwing * 0.5, 0, 0]}>
        <mesh position={[0, -0.26, 0]}>
          <boxGeometry args={[0.18, 0.56, 0.2]} />
          <meshStandardMaterial color={shirtColor} />
        </mesh>
      </group>

      <group position={[0.38, 1.2, 0]} rotation={[armSwing, 0, 0]}>
        <mesh position={[0, -0.26, 0]}>
          <boxGeometry args={[0.18, 0.56, 0.2]} />
          <meshStandardMaterial color={shirtColor} />
        </mesh>

        {propType === 'cup' && (
          <mesh position={[0, -0.56, 0.12]}>
            <cylinderGeometry args={[0.08, 0.07, 0.14, 10]} />
            <meshStandardMaterial color="#f5f5f5" />
          </mesh>
        )}

        {propType === 'kettle' && (
          <group position={[0, -0.58, 0.18]}>
            <mesh>
              <boxGeometry args={[0.24, 0.22, 0.24]} />
              <meshStandardMaterial
                color="#9aa5b1"
                metalness={0.4}
                roughness={0.4}
              />
            </mesh>
            <mesh position={[0, 0.04, 0.16]} rotation={[0.5, 0, 0]}>
              <cylinderGeometry args={[0.03, 0.05, 0.16, 8]} />
              <meshStandardMaterial color="#9aa5b1" />
            </mesh>
          </group>
        )}

        {propType === 'broom' && (
          <group position={[0, -0.52, 0.15]} rotation={[0.35, 0, 0]}>
            <mesh position={[0, -0.2, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 0.95, 8]} />
              <meshStandardMaterial color="#b08968" />
            </mesh>
            <mesh position={[0, -0.68, 0]}>
              <boxGeometry args={[0.28, 0.14, 0.08]} />
              <meshStandardMaterial color="#ddb892" />
            </mesh>
          </group>
        )}
      </group>

      {/* legs */}
      {[-0.14, 0.14].map((lx, i) => (
        <mesh
          key={i}
          position={[lx, pose === 'sit' ? 0.42 : 0.28, pose === 'sit' ? 0.2 : 0]}
          rotation={[pose === 'sit' ? -1.35 : 0, 0, 0]}
        >
          <boxGeometry args={[0.2, 0.56, 0.22]} />
          <meshStandardMaterial color={pantsColor} />
        </mesh>
      ))}
    </group>
  );
};
