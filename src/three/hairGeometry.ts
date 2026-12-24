import * as THREE from 'three';
import { BodyLandmarks, lerp, sampleHeadPoint } from './bodyMath';
import { createTaperedTube, mergeSimpleGeometries } from './bodyGeometry';
import { BodyParams, HairStyleId } from '../types/avatar';

/**
 * hairGeometry.ts — Trình sinh tóc thủ công nhiều lớp bằng dải ribbon/tube CatmullRomCurve3.
 * Tuyệt đối KHÔNG dùng khối cầu mũ bảo hiểm (sphere helmet).
 */

function makeRibbonStrand(
  points: THREE.Vector3[],
  rStart: number,
  rEnd: number,
  flatRatio = 2.4,
  tubularSegs = 22
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  return createTaperedTube(curve, tubularSegs, 8, rStart, rEnd, true, flatRatio);
}

/** Mũ chân tóc mỏng sát da đầu giúp che khe giữa các lọn tóc một cách tự nhiên */
function buildScalpUnderlayer(params: BodyParams, lm: BodyLandmarks): THREE.BufferGeometry {
  const radialSegs = 32;
  const verticalSegs = 16;
  const count = (radialSegs + 1) * (verticalSegs + 1);
  const positions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const indices: number[] = [];
  const tmp: [number, number, number] = [0, 0, 0];

  let pPtr = 0;
  let uPtr = 0;
  for (let j = 0; j <= verticalSegs; j++) {
    const t = j / verticalSegs;
    for (let i = 0; i <= radialSegs; i++) {
      const u = i / radialSegs;
      const theta = Math.PI + u * Math.PI * 2;
      // Đường chân tóc phía trán cao hơn phía sau gáy
      const frontRaise = Math.cos(theta) > 0 ? Math.pow(Math.cos(theta), 1.3) * 0.25 : 0;
      const vLow = 0.42 + frontRaise;
      const v = lerp(vLow, 1.0, t);
      sampleHeadPoint(u, v, params, lm, 0.0055, tmp);
      positions[pPtr++] = tmp[0];
      positions[pPtr++] = tmp[1];
      positions[pPtr++] = tmp[2];
      uvs[uPtr++] = u;
      uvs[uPtr++] = t;
    }
  }
  const stride = radialSegs + 1;
  for (let j = 0; j < verticalSegs; j++) {
    for (let i = 0; i < radialSegs; i++) {
      const a = j * stride + i;
      const b = a + 1;
      const c = (j + 1) * stride + i + 1;
      const d = (j + 1) * stride + i;
      indices.push(a, b, c, a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Tóc mái lưa thưa uốn nhẹ ôm thái dương (dùng chung cho nhiều kiểu tóc) */
function addFaceFramingWisps(
  parts: THREE.BufferGeometry[],
  params: BodyParams,
  lm: BodyLandmarks,
  lengthDrop: number
): void {
  const root: [number, number, number] = [0, 0, 0];
  for (const side of [1, -1] as const) {
    for (let k = 0; k < 4; k++) {
      const u = side === 1 ? 0.525 + k * 0.025 : 0.475 - k * 0.025;
      const v = 0.77 - k * 0.02;
      sampleHeadPoint(u, v, params, lm, 0.011, root);
      const flareX = side * (0.016 + k * 0.014);
      const wave = k % 2 === 0 ? 0.008 : -0.005;
      const pts = [
        new THREE.Vector3(root[0], root[1] + 0.004, root[2]),
        new THREE.Vector3(
          root[0] + flareX * 0.75,
          root[1] - lengthDrop * 0.32,
          root[2] + 0.014 + wave
        ),
        new THREE.Vector3(
          root[0] + flareX * 1.15,
          root[1] - lengthDrop * 0.7,
          root[2] + 0.004
        ),
        new THREE.Vector3(
          root[0] + flareX * 0.92,
          root[1] - lengthDrop,
          root[2] - 0.008
        ),
      ];
      parts.push(makeRibbonStrand(pts, 0.0068, 0.0022, 2.2, 18));
    }
  }
}

export interface HairGeometryBundle {
  strands: THREE.BufferGeometry;
  scalp: THREE.BufferGeometry;
  tie?: THREE.BufferGeometry;
}

export function buildHairGeometries(
  style: HairStyleId,
  params: BodyParams,
  lm: BodyLandmarks
): HairGeometryBundle {
  const scalp = buildScalpUnderlayer(params, lm);
  const parts: THREE.BufferGeometry[] = [];
  let tie: THREE.BufferGeometry | undefined;

  const root: [number, number, number] = [0, 0, 0];
  const crown: [number, number, number] = [0, 0, 0];
  sampleHeadPoint(0.5, 0.97, params, lm, 0.014, crown);

  if (style === 'long-wavy') {
    // 52 lọn tóc dài uốn sóng S mềm mại ôm qua vai và ngực trên
    const strandCount = 46;
    for (let i = 0; i < strandCount; i++) {
      const u = i / strandCount;
      const theta = Math.PI + u * Math.PI * 2;
      // Để trống vùng chính giữa khuôn mặt (tránh che mắt)
      if (Math.cos(theta) > 0.76) continue;

      sampleHeadPoint(u, 0.88, params, lm, 0.014, root);
      const midHead: [number, number, number] = [0, 0, 0];
      sampleHeadPoint(u, 0.52, params, lm, 0.02 + (i % 3) * 0.004, midHead);

      const isFrontSide = Math.cos(theta) > -0.15;
      const sideSign = Math.sin(theta) >= 0 ? 1 : -1;
      const dropLen = isFrontSide ? 0.36 + (i % 4) * 0.022 : 0.44 + (i % 5) * 0.028;
      const phase = i * 0.85;
      const spreadX = sideSign * (Math.abs(Math.sin(theta)) * (isFrontSide ? 0.055 : 0.035));
      const backPush = isFrontSide ? 0.025 : -0.048 - (i % 3) * 0.008;

      const pts = [
        new THREE.Vector3(crown[0] * 0.25 + root[0] * 0.75, crown[1] * 0.35 + root[1] * 0.65, root[2]),
        new THREE.Vector3(root[0] * 1.06, root[1], root[2] * 1.05),
        new THREE.Vector3(midHead[0] * 1.12, midHead[1] - 0.03, midHead[2] + (isFrontSide ? 0.008 : -0.015)),
        new THREE.Vector3(
          midHead[0] + spreadX + Math.sin(phase) * 0.014,
          root[1] - dropLen * 0.48,
          midHead[2] + backPush + Math.cos(phase) * 0.012
        ),
        new THREE.Vector3(
          midHead[0] + spreadX * 1.15 - Math.sin(phase) * 0.016,
          root[1] - dropLen * 0.78,
          midHead[2] + backPush - 0.014
        ),
        new THREE.Vector3(
          midHead[0] + spreadX * 1.05 + Math.sin(phase) * 0.01,
          root[1] - dropLen,
          midHead[2] + backPush - 0.008
        ),
      ];
      parts.push(makeRibbonStrand(pts, 0.0115, 0.0042, 2.3, 24));
    }
    addFaceFramingWisps(parts, params, lm, 0.19);
  } else if (style === 'bob') {
    // Tóc bob ngang vai cụp mềm ôm lấy xương hàm
    const strandCount = 44;
    for (let i = 0; i < strandCount; i++) {
      const u = i / strandCount;
      const theta = Math.PI + u * Math.PI * 2;
      if (Math.cos(theta) > 0.72) continue;

      sampleHeadPoint(u, 0.9, params, lm, 0.014, root);
      const mid: [number, number, number] = [0, 0, 0];
      sampleHeadPoint(u, 0.56, params, lm, 0.02 + (i % 2) * 0.004, mid);
      const bobEndY = lm.chinY - 0.012 - (Math.cos(theta) > 0 ? 0.02 : 0.01) + (i % 3) * 0.008;

      const pts = [
        new THREE.Vector3(root[0] * 0.72, crown[1] - 0.005, root[2] * 0.72),
        new THREE.Vector3(root[0] * 1.08, root[1], root[2] * 1.06),
        new THREE.Vector3(mid[0] * 1.18, mid[1], mid[2] * 1.12),
        new THREE.Vector3(mid[0] * 1.1, (mid[1] + bobEndY) * 0.5, mid[2] * 1.05),
        // Cụm uốn cong nhẹ ôm vào cằm
        new THREE.Vector3(mid[0] * 0.88, bobEndY, mid[2] * 0.88),
      ];
      parts.push(makeRibbonStrand(pts, 0.0115, 0.0058, 2.5, 20));
    }
    addFaceFramingWisps(parts, params, lm, 0.115);
  } else if (style === 'ponytail') {
    // Đuôi ngựa buộc cao phía sau đỉnh đầu
    const tieAnchor = new THREE.Vector3(0, lm.eyeY + 0.068, -0.104);

    // Các lọn tóc vuốt mượt về phía dây buộc
    for (let i = 0; i < 32; i++) {
      const u = i / 32;
      const theta = Math.PI + u * Math.PI * 2;
      const vStart = Math.cos(theta) > 0.3 ? 0.72 : 0.44;
      sampleHeadPoint(u, vStart, params, lm, 0.009, root);
      const mid: [number, number, number] = [0, 0, 0];
      sampleHeadPoint(u, 0.84, params, lm, 0.013, mid);

      const pts = [
        new THREE.Vector3(root[0], root[1], root[2]),
        new THREE.Vector3(mid[0], mid[1], mid[2]),
        tieAnchor.clone().add(new THREE.Vector3(Math.sin(theta) * 0.012, Math.cos(theta) * 0.01, 0.006)),
      ];
      parts.push(makeRibbonStrand(pts, 0.0092, 0.006, 2.2, 16));
    }

    // Chùm đuôi ngựa rủ cong sống động xuống lưng
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const spreadR = 0.012 + (k % 3) * 0.014;
      const drop = 0.34 + (k % 4) * 0.028;
      const pts = [
        tieAnchor.clone(),
        tieAnchor.clone().add(new THREE.Vector3(Math.sin(a) * spreadR * 1.4, 0.024, -0.048)),
        tieAnchor.clone().add(new THREE.Vector3(Math.sin(a) * spreadR * 2.1, -drop * 0.36, -0.092 + Math.cos(a) * 0.02)),
        tieAnchor.clone().add(new THREE.Vector3(Math.sin(a) * spreadR * 1.8, -drop * 0.74, -0.078 + Math.cos(a) * 0.024)),
        tieAnchor.clone().add(new THREE.Vector3(Math.sin(a) * spreadR * 1.15, -drop, -0.062)),
      ];
      parts.push(makeRibbonStrand(pts, 0.01, 0.0032, 1.9, 22));
    }

    // Dây buộc tóc scrunchie tinh tế
    const tieGeo = new THREE.TorusGeometry(0.022, 0.0085, 12, 26);
    tieGeo.rotateX(Math.PI * 0.38);
    tieGeo.translate(tieAnchor.x, tieAnchor.y, tieAnchor.z - 0.004);
    tie = tieGeo;

    addFaceFramingWisps(parts, params, lm, 0.13);
  } else {
    // low-bun (Búi thấp thanh lịch sau gáy)
    const bunCenter = new THREE.Vector3(0, lm.chinY + 0.062, -0.098);

    // Các lọn vuốt ngược về gáy
    for (let i = 0; i < 32; i++) {
      const u = i / 32;
      const theta = Math.PI + u * Math.PI * 2;
      const vStart = Math.cos(theta) > 0.35 ? 0.76 : 0.45;
      sampleHeadPoint(u, vStart, params, lm, 0.009, root);
      const mid: [number, number, number] = [0, 0, 0];
      sampleHeadPoint(u, 0.72, params, lm, 0.012, mid);

      const pts = [
        new THREE.Vector3(root[0], root[1], root[2]),
        new THREE.Vector3(mid[0] * 1.02, mid[1], mid[2] * 1.02),
        bunCenter.clone().add(new THREE.Vector3(Math.sin(theta) * 0.016, 0.01, 0.015)),
      ];
      parts.push(makeRibbonStrand(pts, 0.009, 0.006, 2.4, 16));
    }

    // Xoắn búi chignon nhiều vòng ribbon
    for (let ring = 0; ring < 3; ring++) {
      const rLoop = 0.026 + ring * 0.011;
      const loopPts: THREE.Vector3[] = [];
      const steps = 16;
      for (let s = 0; s <= steps; s++) {
        const ang = (s / steps) * Math.PI * 2.2 + ring * 0.8;
        loopPts.push(
          new THREE.Vector3(
            bunCenter.x + Math.cos(ang) * rLoop * 1.08,
            bunCenter.y + Math.sin(ang) * rLoop * 0.92,
            bunCenter.z - 0.018 - Math.sin(ang * 2) * 0.008 - ring * 0.006
          )
        );
      }
      parts.push(makeRibbonStrand(loopPts, 0.013, 0.011, 1.4, 28));
    }

    // Trâm/kẹp tròn ánh kim nhỏ
    const pin = new THREE.TorusGeometry(0.024, 0.0038, 10, 24);
    pin.rotateX(0.25);
    pin.translate(bunCenter.x, bunCenter.y + 0.018, bunCenter.z - 0.008);
    tie = pin;

    addFaceFramingWisps(parts, params, lm, 0.125);
  }

  const strands = mergeSimpleGeometries(parts);
  parts.forEach((g) => g.dispose());
  return { strands, scalp, tie };
}
