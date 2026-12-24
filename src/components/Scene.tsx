import { ComponentRef, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useAvatarStore } from '../store/useAvatarStore';
import { computeLandmarks } from '../three/bodyMath';
import { getShoeHeelHeight } from '../types/avatar';
import { AvatarModel } from './AvatarModel';
import { StudioEnvironment } from './StudioEnvironment';

/**
 * Điều khiển camera mượt (lerp) cho 4 góc chụp: Toàn thân, Thân trên, Gương mặt, Giày.
 * Khoá góc nghiêng trên mặt sàn y=0 và tự động căn theo chiều cao thực của nhân vật.
 */
function CameraRig() {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);
  const { camera } = useThree();
  const cameraPreset = useAvatarStore((s) => s.cameraPreset);
  const cameraTrigger = useAvatarStore((s) => s.cameraTrigger);
  const autoRotate = useAvatarStore((s) => s.autoRotate);
  const bodyParams = useAvatarStore((s) => s.bodyParams);
  const shoes = useAvatarStore((s) => s.equipped.shoes);

  const desiredPos = useRef(new THREE.Vector3(0.18, 1.04, 3.05));
  const desiredTarget = useRef(new THREE.Vector3(0, 0.92, 0));
  const isTransitioning = useRef(false);

  useEffect(() => {
    const heelH = getShoeHeelHeight(shoes);
    const lm = computeLandmarks(bodyParams, heelH);
    const topY = lm.crownY + heelH;

    if (cameraPreset === 'full') {
      desiredTarget.current.set(0, topY * 0.52, 0);
      desiredPos.current.set(0.15, topY * 0.56, 3.1 + (bodyParams.height - 168) * 0.012);
    } else if (cameraPreset === 'upper') {
      desiredTarget.current.set(0, lm.bustApexY + heelH + 0.05, 0);
      desiredPos.current.set(0.14, lm.bustApexY + heelH + 0.14, 1.38);
    } else if (cameraPreset === 'face') {
      desiredTarget.current.set(0, lm.eyeY + heelH - 0.01, 0.02);
      desiredPos.current.set(0.08, lm.eyeY + heelH + 0.015, 0.72);
    } else {
      // Giày
      desiredTarget.current.set(0, 0.14 + heelH * 0.3, 0.04);
      desiredPos.current.set(0.55, 0.34, 0.98);
    }
    isTransitioning.current = true;
  }, [cameraPreset, cameraTrigger, bodyParams.height, shoes]);

  useFrame((_, delta) => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    if (isTransitioning.current) {
      const k = 1 - Math.exp(-delta * 6.5);
      camera.position.lerp(desiredPos.current, k);
      ctrl.target.lerp(desiredTarget.current, k);
      ctrl.update();
      if (
        camera.position.distanceTo(desiredPos.current) < 0.008 &&
        ctrl.target.distanceTo(desiredTarget.current) < 0.008
      ) {
        isTransitioning.current = false;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      enablePan={false}
      autoRotate={autoRotate}
      autoRotateSpeed={1.1}
      minDistance={0.55}
      maxDistance={5.2}
      minPolarAngle={0.18}
      maxPolarAngle={Math.PI * 0.495}
      onStart={() => {
        isTransitioning.current = false;
      }}
    />
  );
}

function AvatarBridge() {
  const bodyParams = useAvatarStore((s) => s.bodyParams);
  const equipped = useAvatarStore((s) => s.equipped);
  const appearances = useAvatarStore((s) => s.appearances);
  return (
    <AvatarModel
      bodyParams={bodyParams}
      equipped={equipped}
      appearances={appearances}
    />
  );
}

export function Scene() {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      camera={{ position: [0.15, 0.96, 3.1], fov: 32, near: 0.05, far: 40 }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.02,
        powerPreference: 'high-performance',
      }}
      className="h-full w-full"
    >
      <color attach="background" args={['#b8afa6']} />
      <StudioEnvironment />
      <AvatarBridge />
      <CameraRig />
    </Canvas>
  );
}
