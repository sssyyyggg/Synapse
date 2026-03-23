import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, ContactShadows, Float } from '@react-three/drei';
import * as THREE from 'three';

// Procedural 3D Telescope Primitive
function TelescopeMesh({ isZoomed }: { isZoomed: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  
  useFrame(() => {
    if (!groupRef.current) return;
    
    // IDLE: Perfect side profile (RotY = 90deg), tilted up 45deg via pitch (RotX = -45deg BEFORE Y rotation), pointing Top-Right.
    // ZOOMED: Rotated over X by 90-degrees so the bottom eyepiece faces +Z (camera)
    const targetRotX = isZoomed ? Math.PI / 2 : -Math.PI / 4;
    const targetRotY = isZoomed ? 0 : Math.PI / 2;
    const targetRotZ = isZoomed ? 0 : 0;
    
    // Position
    const targetPosX = isZoomed ? 0 : -2.0;
    // Eyepiece Y offset after rotation is 1.6, so we shift group by -1.6 to center it
    const targetPosY = isZoomed ? -1.6 : -0.8;
    // Eyepiece Z offset after rotation is -1.28. We want it at Z=5.8 (0.2 from camera). So group Z = 5.8 + 1.28 = 7.08
    const targetPosZ = isZoomed ? 7.08 : 0;

    // Smooth lerping (adjusting speed for the massive 1.5s swing)
    groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetRotX, 0.03);
    groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, 0.03);
    groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, targetRotZ, 0.04);
    
    groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, targetPosX, 0.04);
    groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, targetPosY, 0.04);
    groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, targetPosZ, 0.04);
  });

  return (
    <group ref={groupRef}>
      
      {/* Main Tube */}
      <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.6, 0.6, 3.5, 32]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.2} />
      </mesh>
      
      {/* Black Rings on main tube */}
      <mesh position={[0, 0, 1.0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.62, 0.62, 0.1, 32]} />
        <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0, -1.0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.62, 0.62, 0.1, 32]} />
        <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.5} />
      </mesh>

      {/* Front Dew Shield (Black) */}
      <mesh position={[0, 0, 1.8]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.65, 0.65, 0.6, 32]} />
        <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.4} />
      </mesh>

      {/* Front Lens Glow */}
      <mesh position={[0, 0, 2.0]}>
        <circleGeometry args={[0.55, 32]} />
        <meshBasicMaterial color="#0ea5e9" transparent opacity={0.6} />
      </mesh>

      {/* Back end plate */}
      <mesh position={[0, 0, -1.8]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.6, 0.6, 0.2, 32]} />
        <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.4} />
      </mesh>
      
      {/* Diagonal mirror box */}
      <mesh position={[0, -0.6, -1.6]}>
        <boxGeometry args={[0.5, 0.5, 0.5]} />
        <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.3} />
      </mesh>

      {/* Eyepiece mount cylinder */}
      <mesh position={[0, -0.9, -1.6]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.15, 0.15, 0.5, 32]} />
        <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.4} />
      </mesh>
      
      {/* Eyepiece Rubber Cup */}
      <mesh position={[0, -1.2, -1.6]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.25, 0.25, 0.15, 32]} />
        <meshStandardMaterial color="#334155" metalness={0.3} roughness={0.8} />
      </mesh>

      {/* Eyepiece Lens (This hits the camera) */}
      <mesh position={[0, -1.28, -1.6]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.18, 32]} />
        <meshBasicMaterial color="#38bdf8" />
      </mesh>
      
      <mesh position={[0, -1.285, -1.6]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.14, 32]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.4} />
      </mesh>

      {/* Finder Scope */}
      <group position={[0.4, 0.7, 0.5]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 1.0, 16]} />
          <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.4} />
        </mesh>
        <mesh position={[0, -0.4, -0.2]}>
          <boxGeometry args={[0.05, 0.8, 0.05]} />
          <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.2} />
        </mesh>
        <mesh position={[0, -0.4, 0.2]}>
          <boxGeometry args={[0.05, 0.8, 0.05]} />
          <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.2} />
        </mesh>
      </group>

    </group>
  );
}

export default function Telescope3DModel({ isZoomed }: { isZoomed: boolean }) {
  return (
    <Canvas camera={{ position: [0, 0, 6], fov: 45 }} className="w-full h-full outline-none" gl={{ alpha: true }}>
      
      <ambientLight intensity={0.5} />
      <directionalLight position={[10, 10, 5]} intensity={1.5} color="#ffffff" />
      <directionalLight position={[-10, -5, -5]} intensity={1.0} color="#38bdf8" />
      <pointLight position={[0, -2, -2]} intensity={2.0} color="#0284c7" distance={10} />
      
      {/* Add a subtle hovering animation only when idle */}
      <Float speed={2} rotationIntensity={isZoomed ? 0 : 0.3} floatIntensity={isZoomed ? 0 : 0.5}>
        <TelescopeMesh isZoomed={isZoomed} />
      </Float>
      
      <Environment preset="city" />
      
      <ContactShadows position={[0, -3, 0]} opacity={0.5} scale={15} blur={2.5} far={4} color="#000000" />
    </Canvas>
  );
}
