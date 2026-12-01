import React from 'react';

export const VoxelAtmosphere: React.FC<{
  skyColor?: string;
  fogNear?: number;
  fogFar?: number;
}> = ({
  skyColor = '#132038',
  fogNear = 11,
  fogFar = 30,
}) => (
  <>
    <color attach="background" args={[skyColor]} />
    <fog attach="fog" args={[skyColor, fogNear, fogFar]} />
    <ambientLight intensity={0.38} color="#7ea6e0" />
    <directionalLight position={[8, 14, 10]} intensity={0.75} color="#cfe2ff" />
  </>
);

export const WarmLamp: React.FC<{
  position: [number, number, number];
  intensity?: number;
}> = ({
  position,
  intensity = 18,
}) => (
  <group position={position}>
    <mesh>
      <boxGeometry args={[0.35, 0.12, 0.35]} />
      <meshStandardMaterial color="#2b2d42" />
    </mesh>
    <mesh position={[0, -0.14, 0]}>
      <sphereGeometry args={[0.14, 12, 12]} />
      <meshStandardMaterial
        color="#ffe08a"
        emissive="#ffb347"
        emissiveIntensity={2.8}
      />
    </mesh>
    <pointLight
      position={[0, -0.25, 0]}
      color="#ffb347"
      intensity={intensity}
      distance={14}
      decay={2}
    />
  </group>
);
