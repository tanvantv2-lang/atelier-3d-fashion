import { useMemo } from 'react';
import * as THREE from 'three';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { getStudioFloorTexture } from '../three/materials';

/**
 * StudioEnvironment.tsx — Bối cảnh studio thời trang cao cấp:
 * Cyclorama cong liền mạch, sàn satin xám kem ấm, ContactShadows chuẩn mặt sàn y=0,
 * và hệ thống Lightformer softbox cục bộ (không tải HDR ngoài).
 */
export function StudioEnvironment() {
  const cycloramaGeo = useMemo(() => {
    // Dựng đường cong chữ L mượt mà (sàn -> góc bo cong -> tường backdrop)
    const pts: THREE.Vector2[] = [];
    // Tường sau cao dần
    pts.push(new THREE.Vector2(-5.5, 4.8));
    pts.push(new THREE.Vector2(-5.5, 2.2));
    // Bo góc mềm cyclorama
    const radius = 2.2;
    const steps = 20;
    for (let i = 0; i <= steps; i++) {
      const a = Math.PI + (i / steps) * (Math.PI * 0.5);
      pts.push(new THREE.Vector2(-3.3 + Math.cos(a) * radius, radius + Math.sin(a) * radius));
    }
    // Mặt sàn phẳng tiến ra trước
    pts.push(new THREE.Vector2(3.5, 0));

    const width = 18;
    const wSegs = 2;
    const pCount = pts.length;
    const positions = new Float32Array((wSegs + 1) * pCount * 3);
    const uvs = new Float32Array((wSegs + 1) * pCount * 2);
    const indices: number[] = [];

    let pPtr = 0;
    let uPtr = 0;
    for (let j = 0; j < pCount; j++) {
      const z = pts[j].x;
      const y = pts[j].y;
      for (let i = 0; i <= wSegs; i++) {
        const x = (i / wSegs - 0.5) * width;
        positions[pPtr++] = x;
        positions[pPtr++] = y;
        positions[pPtr++] = z;
        uvs[uPtr++] = i / wSegs;
        uvs[uPtr++] = j / (pCount - 1);
      }
    }
    const stride = wSegs + 1;
    for (let j = 0; j < pCount - 1; j++) {
      for (let i = 0; i < wSegs; i++) {
        const a = j * stride + i;
        const b = a + 1;
        const c = (j + 1) * stride + i + 1;
        const d = (j + 1) * stride + i;
        indices.push(a, c, b, a, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }, []);

  const floorTex = useMemo(() => getStudioFloorTexture(), []);

  return (
    <group name="studio-environment">
      {/* Cyclorama liền mạch với tông ấm xám-kem sang trọng */}
      <mesh
        geometry={cycloramaGeo}
        position={[0, -0.002, -0.3]}
        receiveShadow
      >
        <meshStandardMaterial
          color="#cbc3b9"
          roughness={0.86}
          metalness={0.02}
          bumpMap={floorTex.bumpMap}
          bumpScale={0.0012}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Bục sàn studio tròn satin rất mảnh tạo tiêu điểm haute couture */}
      <mesh position={[0, -0.001, 0]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.65, 72]} />
        <meshStandardMaterial
          color="#dcd5cc"
          roughness={0.42}
          metalness={0.06}
          roughnessMap={floorTex.roughnessMap}
          bumpMap={floorTex.bumpMap}
          bumpScale={0.0008}
        />
      </mesh>

      {/* Viền kim loại champagne siêu mảnh quanh bục xoay */}
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.642, 1.658, 72]} />
        <meshStandardMaterial
          color="#bfa780"
          metalness={0.8}
          roughness={0.28}
        />
      </mesh>

      {/* Bóng tiếp xúc chân thực dưới gót & đế giày */}
      <ContactShadows
        position={[0, 0.0015, 0]}
        opacity={0.46}
        scale={3.6}
        blur={2.1}
        far={2.2}
        resolution={512}
        color="#2a221d"
      />

      {/* Sương mù mềm để viền studio tan mượt về hậu cảnh */}
      <fog attach="fog" args={['#b8afa6', 6.5, 16]} />

      {/* Hệ thống softbox HDR procedural (không cần tải file .hdr ngoài) */}
      <Environment resolution={256} frames={1} environmentIntensity={0.78}>
        {/* Softbox chính ấm phía trên bên phải */}
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#fff1df"
          position={[3.2, 3.6, 2.8]}
          scale={[3.8, 2.4, 1]}
          target={[0, 1.1, 0]}
        />
        {/* Fill light mát dịu phía trái */}
        <Lightformer
          form="rect"
          intensity={1.25}
          color="#dfe8f5"
          position={[-3.8, 2.2, 2.2]}
          scale={[4.2, 3.0, 1]}
          target={[0, 1.0, 0]}
        />
        {/* Overhead skylight dịu nhẹ tôn xương quai xanh & độ bóng tóc */}
        <Lightformer
          form="ring"
          intensity={1.1}
          color="#fff8f0"
          position={[0, 5.2, 0.4]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={5.5}
        />
        {/* Rim strip mạnh sau lưng tạo đường viền silhouette nổi bật */}
        <Lightformer
          form="rect"
          intensity={3.0}
          color="#ffeedb"
          position={[0.4, 2.4, -3.5]}
          scale={[4.5, 1.6, 1]}
          target={[0, 1.2, 0]}
        />
        {/* Ground bounce nhẹ tránh bóng đen gắt dưới cằm và váy */}
        <Lightformer
          form="rect"
          intensity={0.45}
          color="#d8cdc2"
          position={[0, -1.2, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[8, 8, 1]}
        />
      </Environment>

      {/* 3-Point Studio Lighting */}
      <hemisphereLight args={['#fff5ea', '#8a7e73', 0.48]} />

      {/* Warm Key Light casting soft PCF shadows */}
      <directionalLight
        position={[2.4, 3.4, 2.8]}
        intensity={2.15}
        color="#fff2e4"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={0.5}
        shadow-camera-far={10}
        shadow-camera-left={-1.6}
        shadow-camera-right={1.6}
        shadow-camera-top={2.4}
        shadow-camera-bottom={-0.3}
        shadow-bias={-0.0003}
        shadow-normalBias={0.025}
        shadow-radius={3}
      />

      {/* Cool Soft Fill Light */}
      <directionalLight
        position={[-2.8, 1.8, 1.8]}
        intensity={0.72}
        color="#d7e4f2"
      />

      {/* Crisp Rim Light behind avatar */}
      <spotLight
        position={[-0.6, 2.7, -2.9]}
        intensity={4.2}
        angle={0.55}
        penumbra={0.8}
        color="#ffedd6"
        distance={8}
        decay={1.4}
      />
    </group>
  );
}
