import * as THREE from 'three';
import {
  BodyLandmarks,
  clamp,
  lerp,
  sampleArmAxis,
  sampleArmPoint,
  sampleHeadPoint,
  sampleLegAxis,
  sampleLegPoint,
  sampleTorsoAtY,
  smoothstep,
  torsoVToY,
} from './bodyMath';
import { BodyParams } from '../types/avatar';

/**
 * bodyGeometry.ts — Trình dựng hình học hữu cơ liền khối (BufferGeometry) cập nhật in-place 60fps.
 * Không dùng cylinder/box/sphere rời rạc; mọi lưới đều được hàn seam normal mượt mà.
 */

export const TORSO_RADIAL = 64;
export const TORSO_VERTICAL = 72;
export const HEAD_RADIAL = 56;
export const HEAD_VERTICAL = 48;
export const ARM_RADIAL = 32;
export const ARM_VERTICAL = 38;
export const LEG_RADIAL = 36;
export const LEG_VERTICAL = 44;

/** Tạo mảng chỉ mục cho lưới hình ống có hàn UV ngang */
export function buildGridIndices(
  radialSegs: number,
  verticalSegs: number,
  flipWinding = false
): Uint32Array {
  const indices = new Uint32Array(radialSegs * verticalSegs * 6);
  const stride = radialSegs + 1;
  let ptr = 0;
  for (let j = 0; j < verticalSegs; j++) {
    for (let i = 0; i < radialSegs; i++) {
      const a = j * stride + i;
      const b = a + 1;
      const c = (j + 1) * stride + i + 1;
      const d = (j + 1) * stride + i;
      if (!flipWinding) {
        indices[ptr++] = a;
        indices[ptr++] = b;
        indices[ptr++] = c;
        indices[ptr++] = a;
        indices[ptr++] = c;
        indices[ptr++] = d;
      } else {
        indices[ptr++] = a;
        indices[ptr++] = c;
        indices[ptr++] = b;
        indices[ptr++] = a;
        indices[ptr++] = d;
        indices[ptr++] = c;
      }
    }
  }
  return indices;
}

/** Hàn pháp tuyến (normal) dọc theo seam u=0 và u=1 để triệt tiêu hoàn toàn vệt gãy sáng */
export function weldSeamNormals(
  geo: THREE.BufferGeometry,
  radialSegs: number,
  verticalSegs: number
): void {
  geo.computeVertexNormals();
  const nAttr = geo.getAttribute('normal') as THREE.BufferAttribute;
  const arr = nAttr.array as Float32Array;
  const stride = radialSegs + 1;
  for (let j = 0; j <= verticalSegs; j++) {
    const i0 = (j * stride) * 3;
    const i1 = (j * stride + radialSegs) * 3;
    let nx = arr[i0] + arr[i1];
    let ny = arr[i0 + 1] + arr[i1 + 1];
    let nz = arr[i0 + 2] + arr[i1 + 2];
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    arr[i0] = nx;
    arr[i0 + 1] = ny;
    arr[i0 + 2] = nz;
    arr[i1] = nx;
    arr[i1 + 1] = ny;
    arr[i1 + 2] = nz;
  }
  nAttr.needsUpdate = true;
}

/** Tạo hoặc tái sử dụng lưới BufferGeometry có kích thước cố định */
export function createGridGeometry(
  radialSegs: number,
  verticalSegs: number,
  flipWinding = false
): THREE.BufferGeometry {
  const count = (radialSegs + 1) * (verticalSegs + 1);
  const positions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  let uvPtr = 0;
  for (let j = 0; j <= verticalSegs; j++) {
    const v = j / verticalSegs;
    for (let i = 0; i <= radialSegs; i++) {
      uvs[uvPtr++] = i / radialSegs;
      uvs[uvPtr++] = v;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(buildGridIndices(radialSegs, verticalSegs, flipWinding), 1));
  return geo;
}

/** Cập nhật lưới thân-hông-ngực-vai-cổ in-place (0 allocation) */
export function updateTorsoGeometry(
  geo: THREE.BufferGeometry,
  params: BodyParams,
  lm: BodyLandmarks,
  radialOffset = 0,
  yMinOverride?: number,
  yMaxOverride?: number
): void {
  const pAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const arr = pAttr.array as Float32Array;
  const tmp: [number, number, number] = [0, 0, 0];
  let ptr = 0;

  for (let j = 0; j <= TORSO_VERTICAL; j++) {
    const v = j / TORSO_VERTICAL;
    const y =
      yMinOverride !== undefined && yMaxOverride !== undefined
        ? lerp(yMinOverride, yMaxOverride, v)
        : torsoVToY(v, lm);
    for (let i = 0; i <= TORSO_RADIAL; i++) {
      const u = i / TORSO_RADIAL;
      sampleTorsoAtY(u, y, params, lm, radialOffset, tmp);
      // Khép kín mềm mại tại đáy pelvis (chỉ áp dụng khi render da)
      if (yMinOverride === undefined && j === 0) {
        tmp[0] *= 0.22;
        tmp[2] = lerp(tmp[2], -0.004, 0.72);
      }
      arr[ptr++] = tmp[0];
      arr[ptr++] = tmp[1];
      arr[ptr++] = tmp[2];
    }
  }
  pAttr.needsUpdate = true;
  weldSeamNormals(geo, TORSO_RADIAL, TORSO_VERTICAL);
  geo.computeBoundingSphere();
}

/** Cập nhật lưới đầu & khuôn mặt bán tả thực */
export function updateHeadGeometry(
  geo: THREE.BufferGeometry,
  params: BodyParams,
  lm: BodyLandmarks
): void {
  const pAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const arr = pAttr.array as Float32Array;
  const tmp: [number, number, number] = [0, 0, 0];
  let ptr = 0;

  for (let j = 0; j <= HEAD_VERTICAL; j++) {
    const v = j / HEAD_VERTICAL;
    for (let i = 0; i <= HEAD_RADIAL; i++) {
      const u = i / HEAD_RADIAL;
      sampleHeadPoint(u, v, params, lm, 0, tmp);
      arr[ptr++] = tmp[0];
      arr[ptr++] = tmp[1];
      arr[ptr++] = tmp[2];
    }
  }
  pAttr.needsUpdate = true;
  weldSeamNormals(geo, HEAD_RADIAL, HEAD_VERTICAL);
  // Mịn đỉnh cằm & đỉnh sọ
  const nAttr = geo.getAttribute('normal') as THREE.BufferAttribute;
  const nArr = nAttr.array as Float32Array;
  const topStart = HEAD_VERTICAL * (HEAD_RADIAL + 1) * 3;
  for (let i = 0; i <= HEAD_RADIAL; i++) {
    const k = topStart + i * 3;
    nArr[k] = 0;
    nArr[k + 1] = 1;
    nArr[k + 2] = 0;
  }
  nAttr.needsUpdate = true;
  geo.computeBoundingSphere();
}

/** Cập nhật lưới cánh tay liền khối (vai -> bắp tay -> khuỷu -> cẳng tay -> cổ tay) */
export function updateArmGeometry(
  geo: THREE.BufferGeometry,
  side: 1 | -1,
  lm: BodyLandmarks,
  radialOffset = 0,
  tStart = 0,
  tEnd = 1
): void {
  const pAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const arr = pAttr.array as Float32Array;
  const tmp: [number, number, number] = [0, 0, 0];
  let ptr = 0;

  for (let j = 0; j <= ARM_VERTICAL; j++) {
    const t = lerp(tStart, tEnd, j / ARM_VERTICAL);
    for (let i = 0; i <= ARM_RADIAL; i++) {
      const u = i / ARM_RADIAL;
      sampleArmPoint(side, u, t, lm, radialOffset, tmp);
      // Khép kín đầu vai nằm sâu bên trong torso
      if (tStart === 0 && j === 0) {
        const ax = sampleArmAxis(side, 0, lm);
        tmp[0] = lerp(tmp[0], ax.p[0], 0.85);
        tmp[1] = lerp(tmp[1], ax.p[1], 0.85);
        tmp[2] = lerp(tmp[2], ax.p[2], 0.85);
      }
      arr[ptr++] = tmp[0];
      arr[ptr++] = tmp[1];
      arr[ptr++] = tmp[2];
    }
  }
  pAttr.needsUpdate = true;
  weldSeamNormals(geo, ARM_RADIAL, ARM_VERTICAL);
  geo.computeBoundingSphere();
}

/** Cập nhật lưới chân liền khối (hông -> đùi -> gối -> bắp chân -> mắt cá) */
export function updateLegGeometry(
  geo: THREE.BufferGeometry,
  side: 1 | -1,
  params: BodyParams,
  lm: BodyLandmarks,
  radialOffset = 0,
  tStart = 0,
  tEnd = 1
): void {
  const pAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const arr = pAttr.array as Float32Array;
  const tmp: [number, number, number] = [0, 0, 0];
  let ptr = 0;

  for (let j = 0; j <= LEG_VERTICAL; j++) {
    const t = lerp(tStart, tEnd, j / LEG_VERTICAL);
    for (let i = 0; i <= LEG_RADIAL; i++) {
      const u = i / LEG_RADIAL;
      sampleLegPoint(side, u, t, params, lm, radialOffset, tmp);
      arr[ptr++] = tmp[0];
      arr[ptr++] = tmp[1];
      arr[ptr++] = tmp[2];
    }
  }
  pAttr.needsUpdate = true;
  weldSeamNormals(geo, LEG_RADIAL, LEG_VERTICAL);
  geo.computeBoundingSphere();
}

/**
 * Tạo bàn tay điêu khắc mềm mại gắn đúng vào cổ tay của sampleArmAxis(side, 1.0, lm).
 * Có lòng bàn tay thon + 5 ngón tay thuôn dài tự nhiên hơi khép.
 */
export function buildHandGeometry(side: 1 | -1, lm: BodyLandmarks): THREE.BufferGeometry {
  const wrist = sampleArmAxis(side, 1.0, lm);
  const scale = lm.handLen / 0.158;
  const geometries: THREE.BufferGeometry[] = [];

  // Lòng bàn tay dẹt cong nhẹ
  const palm = new THREE.SphereGeometry(0.032 * scale, 18, 16);
  palm.scale(0.46, 1.32, 0.98);
  palm.translate(0, -0.036 * scale, 0.004 * scale);
  geometries.push(palm);

  // 4 ngón chính (trỏ, giữa, nhẫn, út)
  const fingerSpecs = [
    { z: 0.021, len: 0.068, r: 0.0074, curl: 0.14 }, // trỏ
    { z: 0.007, len: 0.075, r: 0.0076, curl: 0.16 }, // giữa
    { z: -0.007, len: 0.07, r: 0.0072, curl: 0.19 }, // nhẫn
    { z: -0.021, len: 0.056, r: 0.0062, curl: 0.22 }, // út
  ];
  for (const f of fingerSpecs) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.064 * scale, f.z * scale),
      new THREE.Vector3(-side * 0.004 * scale, (-0.064 - f.len * 0.5) * scale, (f.z + 0.001) * scale),
      new THREE.Vector3(
        -side * (0.006 + f.curl * 0.035) * scale,
        (-0.064 - f.len) * scale,
        (f.z + 0.002) * scale
      ),
    ]);
    const tube = createTaperedTube(curve, 10, 10, f.r * scale, f.r * 0.52 * scale, true);
    geometries.push(tube);
  }

  // Ngón cái hơi tách tự nhiên
  const thumbCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-side * 0.004 * scale, -0.024 * scale, 0.026 * scale),
    new THREE.Vector3(-side * 0.012 * scale, -0.048 * scale, 0.042 * scale),
    new THREE.Vector3(-side * 0.016 * scale, -0.072 * scale, 0.046 * scale),
  ]);
  geometries.push(createTaperedTube(thumbCurve, 10, 10, 0.0085 * scale, 0.0056 * scale, true));

  const merged = mergeSimpleGeometries(geometries);
  geometries.forEach((g) => g.dispose());

  // Định hướng bàn tay nối tiếp mượt với trục cẳng tay
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, -1, 0),
    new THREE.Vector3(wrist.dir[0], wrist.dir[1], wrist.dir[2]).normalize()
  );
  merged.applyQuaternion(q);
  merged.translate(wrist.p[0], wrist.p[1] + 0.008, wrist.p[2]);
  merged.computeVertexNormals();
  return merged;
}

/**
 * Tạo bàn chân điêu khắc (vòm bàn chân thích ứng với heelHeight).
 * Khi đi giày cao gót, gót chân nâng cao đúng `heelHeight` so với mũi bàn chân!
 */
export function buildFootGeometry(
  side: 1 | -1,
  params: BodyParams,
  lm: BodyLandmarks
): THREE.BufferGeometry {
  const ankle = sampleLegAxis(side, 1.0, params, lm);
  const scale = 0.94 + (lm.totalH / 1.68) * 0.06;
  const footLen = 0.215 * scale;
  const heelH = lm.heelHeight;
  // Khi mang giày cao gót, gót ở y = ankleY - 0.078 = 0 (bên trong root đã nâng +heelHeight),
  // mũi chân chúc xuống tới y = -heelHeight (để chạm khít mặt sàn sau khi nâng root!).
  const radialSegs = 28;
  const lenSegs = 28;

  const geo = createGridGeometry(radialSegs, lenSegs, true);
  const pAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const arr = pAttr.array as Float32Array;
  let ptr = 0;

  for (let j = 0; j <= lenSegs; j++) {
    const t = j / lenSegs; // 0: gót chân sau, 1: chóp ngón chân
    const z = lerp(-0.048 * scale, footLen - 0.048 * scale, t);

    // Chiều rộng bàn chân: gót thon -> eo bàn chân -> bè nhẹ ở ức bàn chân -> bo tròn ngón
    const widthProfile =
      t < 0.06
        ? lerp(0.012, 0.029, smoothstep(0, 0.06, t))
        : t < 0.42
        ? lerp(0.029, 0.027, smoothstep(0.06, 0.42, t))
        : t < 0.72
        ? lerp(0.027, 0.042, smoothstep(0.42, 0.72, t))
        : lerp(0.042, 0.008, Math.pow(smoothstep(0.72, 1.0, t), 1.4));

    // Độ cong mũi chân chúc xuống theo heelHeight
    const archDrop =
      t < 0.74
        ? -heelH * smoothstep(0.14, 0.74, t)
        : -heelH;
    // Mu bàn chân cao ở cổ chân rồi thoải dần ra ngón
    const topH =
      lerp(0.068, 0.02, Math.pow(t, 0.7)) * scale *
      (t > 0.88 ? lerp(1, 0.42, smoothstep(0.88, 1.0, t)) : 1);
    const bottomY = archDrop + (t < 0.08 ? (0.08 - t) * 0.14 : 0) + (t > 0.9 ? (t - 0.9) * 0.08 : 0);

    const midY = (bottomY + topH) * 0.5 + (t < 0.2 ? 0.01 * (1 - t / 0.2) : 0);
    const halfH = Math.max(0.004, (topH - bottomY) * 0.5);

    const centerX = ankle.cx + side * lerp(0, 0.004, t);
    const ankleOffsetZ = ankle.cz;

    for (let i = 0; i <= radialSegs; i++) {
      const u = i / radialSegs;
      const theta = u * Math.PI * 2;
      const sx = Math.sin(theta);
      const cy = Math.cos(theta);
      // Lòng bàn chân phẳng hơn mu bàn chân
      const yLocal = cy < 0 ? cy * halfH * 0.72 : cy * halfH;
      const x = centerX + sx * widthProfile * scale;
      const y = clamp(midY + yLocal, -heelH, lm.ankleY + 0.025);
      // Giữ mặt gót phẳng khi barefoot
      const flatY = t >= 0.08 && t <= 0.86 && cy < -0.55 ? bottomY : y;
      arr[ptr++] = x;
      arr[ptr++] = flatY;
      arr[ptr++] = ankleOffsetZ + z;
    }
  }
  pAttr.needsUpdate = true;
  weldSeamNormals(geo, radialSegs, lenSegs);
  geo.computeBoundingSphere();
  return geo;
}

/** Tạo đôi tai nhỏ thanh tú 2 bên đầu */
export function buildEarGeometry(side: 1 | -1, lm: BodyLandmarks): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.016, 16, 16);
  geo.scale(0.36, 1.38, 0.82);
  geo.rotateZ(side * -0.14);
  geo.rotateY(side * -0.26);
  geo.translate(side * 0.072, lm.eyeY - 0.016, -0.002);
  geo.computeVertexNormals();
  return geo;
}

/** Tiện ích tạo ống thuôn mượt dọc CatmullRomCurve3 (cho ngón tay, lọn tóc, quai túi, viền gấu) */
export function createTaperedTube(
  curve: THREE.CatmullRomCurve3,
  tubularSegs: number,
  radialSegs: number,
  rStart: number,
  rEnd: number,
  capEnds = false,
  flatRatio = 1.0
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const pts = curve.getPoints(tubularSegs);

  const count = (tubularSegs + 1) * (radialSegs + 1);
  const positions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  let pPtr = 0;
  let uPtr = 0;

  for (let j = 0; j <= tubularSegs; j++) {
    const v = j / tubularSegs;
    const p = pts[j];
    const N = frames.normals[j];
    const B = frames.binormals[j];
    let r = lerp(rStart, rEnd, v);
    if (capEnds) {
      if (j === 0) r *= 0.25;
      if (j === tubularSegs) r *= 0.12;
    }
    for (let i = 0; i <= radialSegs; i++) {
      const u = i / radialSegs;
      const theta = u * Math.PI * 2;
      const c = Math.cos(theta) * r;
      const s = Math.sin(theta) * r * flatRatio;
      positions[pPtr++] = p.x + N.x * c + B.x * s;
      positions[pPtr++] = p.y + N.y * c + B.y * s;
      positions[pPtr++] = p.z + N.z * c + B.z * s;
      uvs[uPtr++] = u;
      uvs[uPtr++] = v;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(buildGridIndices(radialSegs, tubularSegs, false), 1));
  weldSeamNormals(geo, radialSegs, tubularSegs);
  return geo;
}

/** Gộp nhiều BufferGeometry đơn giản cùng thuộc tính position/normal/uv */
export function mergeSimpleGeometries(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;

  for (const g of list) {
    totalVerts += g.getAttribute('position').count;
    totalIndices += g.getIndex()
      ? g.getIndex()!.count
      : g.getAttribute('position').count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;

  for (const g of list) {
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const uv = g.getAttribute('uv') as THREE.BufferAttribute | undefined;
    const idx = g.getIndex();

    positions.set(pos.array as Float32Array, vOffset * 3);
    if (uv) {
      uvs.set(uv.array as Float32Array, vOffset * 2);
    }

    if (idx) {
      for (let k = 0; k < idx.count; k++) {
        indices[iOffset++] = idx.getX(k) + vOffset;
      }
    } else {
      for (let k = 0; k < pos.count; k++) {
        indices[iOffset++] = k + vOffset;
      }
    }
    vOffset += pos.count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  return merged;
}
