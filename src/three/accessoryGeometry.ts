import * as THREE from 'three';
import { BodyLandmarks, sampleArmAxis, sampleTorsoAtY } from './bodyMath';
import { mergeSimpleGeometries } from './bodyGeometry';
import { BodyParams, LAYER_OFFSETS } from '../types/avatar';

/**
 * accessoryGeometry.ts — Trình sinh 4 phụ kiện bám chặt theo mốc giải phẫu bodyMath:
 * Dây chuyền mảnh mặt đá, Khuyên tai dài, Kính mát mắt mèo, Túi xách cầm tay mini.
 */

/** 1. Dây chuyền mảnh mặt đá (bám sát đường cổ/xương quai xanh +0.0305m) */
export function buildNecklaceGeometries(
  params: BodyParams,
  lm: BodyLandmarks
): { chain: THREE.BufferGeometry; gem: THREE.BufferGeometry } {
  const pts: THREE.Vector3[] = [];
  const tmp: [number, number, number] = [0, 0, 0];
  const samples = 48;
  for (let i = 0; i < samples; i++) {
    const u = i / samples;
    const theta = Math.PI + u * Math.PI * 2;
    const frontDrop = Math.cos(theta) > 0 ? Math.pow(Math.cos(theta), 1.4) * 0.056 : 0;
    const y = lm.neckBaseY + 0.014 - frontDrop;
    const offset = Math.cos(theta) > 0 ? LAYER_OFFSETS.accessory * 0.45 : LAYER_OFFSETS.basewear + 0.004;
    sampleTorsoAtY(u, y, params, lm, offset, tmp);
    pts.push(new THREE.Vector3(tmp[0], tmp[1], tmp[2]));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const chain = new THREE.TubeGeometry(curve, 64, 0.0018, 8, true);

  // Mặt đá giọt lệ treo chính giữa ức
  const front: [number, number, number] = [0, 0, 0];
  sampleTorsoAtY(0.5, lm.neckBaseY - 0.044, params, lm, LAYER_OFFSETS.accessory * 0.55, front);
  const gem = new THREE.OctahedronGeometry(0.0085, 1);
  gem.scale(0.85, 1.35, 0.55);
  gem.translate(front[0], front[1] - 0.009, front[2] + 0.002);
  gem.computeVertexNormals();
  return { chain, gem };
}

/** 2. Khuyên tai dài với mặt ngọc/đá thả nhẹ */
export function buildEarringsGeometries(
  lm: BodyLandmarks
): { metal: THREE.BufferGeometry; pearl: THREE.BufferGeometry } {
  const metalParts: THREE.BufferGeometry[] = [];
  const pearlParts: THREE.BufferGeometry[] = [];

  for (const side of [1, -1] as const) {
    const x = side * 0.075;
    const yTop = lm.eyeY - 0.036;
    const z = -0.002;

    const ring = new THREE.TorusGeometry(0.0046, 0.0011, 8, 16);
    ring.rotateY(Math.PI / 2);
    ring.translate(x, yTop, z);
    metalParts.push(ring);

    const dropBar = new THREE.CylinderGeometry(0.0009, 0.0009, 0.032, 8);
    dropBar.translate(x, yTop - 0.018, z);
    metalParts.push(dropBar);

    const pearl = new THREE.SphereGeometry(0.0058, 14, 14);
    pearl.scale(0.92, 1.25, 0.92);
    pearl.translate(x, yTop - 0.036, z);
    pearlParts.push(pearl);
  }
  const metal = mergeSimpleGeometries(metalParts);
  const pearl = mergeSimpleGeometries(pearlParts);
  metalParts.forEach((g) => g.dispose());
  pearlParts.forEach((g) => g.dispose());
  return { metal, pearl };
}

/** 3. Kính mát thời trang mắt mèo */
export function buildSunglassesGeometries(
  lm: BodyLandmarks
): { frame: THREE.BufferGeometry; lens: THREE.BufferGeometry } {
  const frameParts: THREE.BufferGeometry[] = [];
  const lensParts: THREE.BufferGeometry[] = [];

  const eyeY = lm.eyeY + 0.001;
  const zFront = 0.095;

  for (const side of [1, -1] as const) {
    const ex = side * 0.031;

    // Viền tròng kính mắt mèo vếch nhẹ góc ngoài
    const rim = new THREE.TorusGeometry(0.022, 0.0032, 10, 28);
    rim.scale(1.16, 0.78, 0.7);
    rim.rotateZ(side * 0.14);
    rim.rotateY(side * -0.14);
    rim.translate(ex, eyeY, zFront);
    frameParts.push(rim);

    // Mặt kính tối phản quang
    const lens = new THREE.CylinderGeometry(0.021, 0.021, 0.0022, 24);
    lens.rotateX(Math.PI / 2);
    lens.scale(1.14, 0.76, 1);
    lens.rotateZ(side * 0.14);
    lens.rotateY(side * -0.14);
    lens.translate(ex, eyeY, zFront - 0.0005);
    lensParts.push(lens);

    // Gọng kính uốn về phía sau tai
    const temple = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.056, eyeY + 0.005, zFront - 0.006),
      new THREE.Vector3(side * 0.072, eyeY + 0.003, 0.04),
      new THREE.Vector3(side * 0.076, eyeY - 0.002, -0.008),
      new THREE.Vector3(side * 0.074, eyeY - 0.016, -0.032),
    ]);
    frameParts.push(new THREE.TubeGeometry(temple, 20, 0.0022, 8, false));
  }

  // Cầu mũi nối 2 tròng
  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.011, eyeY + 0.004, zFront + 0.001),
    new THREE.Vector3(0, eyeY + 0.008, zFront + 0.004),
    new THREE.Vector3(0.011, eyeY + 0.004, zFront + 0.001),
  ]);
  frameParts.push(new THREE.TubeGeometry(bridgeCurve, 12, 0.0024, 8, false));

  const frame = mergeSimpleGeometries(frameParts);
  const lens = mergeSimpleGeometries(lensParts);
  frameParts.forEach((g) => g.dispose());
  lensParts.forEach((g) => g.dispose());
  return { frame, lens };
}

/** 4. Túi xách cầm tay mini bám đúng vị trí bàn tay phải nhân vật */
export function buildMiniBagGeometries(
  lm: BodyLandmarks
): { body: THREE.BufferGeometry; hardware: THREE.BufferGeometry } {
  const wrist = sampleArmAxis(-1, 1.0, lm); // bàn tay phải (-X)
  const bx = wrist.p[0] - 0.022;
  const by = wrist.p[1] - 0.145;
  const bz = wrist.p[2] + 0.018;

  // Thân túi hình thang sang trọng
  const bagShape = new THREE.CylinderGeometry(0.088, 0.106, 0.135, 4);
  bagShape.rotateY(Math.PI / 4);
  bagShape.scale(0.55, 1.0, 1.18);
  bagShape.translate(bx, by, bz);

  // Nắp gập mặt ngoài
  const flap = new THREE.BoxGeometry(0.068, 0.068, 0.145);
  flap.rotateZ(0.06);
  flap.translate(bx - 0.012, by + 0.032, bz);

  const body = mergeSimpleGeometries([bagShape, flap]);
  bagShape.dispose();
  flap.dispose();

  // Quai cầm cong thanh lịch móc vào bàn tay phải
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(bx, by + 0.064, bz - 0.044),
    new THREE.Vector3(bx + 0.008, wrist.p[1] - 0.022, bz - 0.032),
    new THREE.Vector3(bx + 0.016, wrist.p[1] - 0.002, bz),
    new THREE.Vector3(bx + 0.008, wrist.p[1] - 0.022, bz + 0.032),
    new THREE.Vector3(bx, by + 0.064, bz + 0.044),
  ]);
  const handle = new THREE.TubeGeometry(handleCurve, 28, 0.0052, 8, false);

  // Khóa kim loại chữ nhật nhỏ
  const clasp = new THREE.BoxGeometry(0.012, 0.022, 0.024);
  clasp.translate(bx - 0.044, by + 0.006, bz);

  const hardware = mergeSimpleGeometries([handle, clasp]);
  handle.dispose();
  clasp.dispose();

  return { body, hardware };
}
