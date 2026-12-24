import * as THREE from 'three';
import {
  BodyLandmarks,
  angleDiff,
  gauss,
  lerp,
  sampleArmPoint,
  sampleLegAxis,
  sampleLegPoint,
  sampleSkirtPoint,
  sampleTorsoAtY,
  smoothstep,
} from './bodyMath';
import {
  ARM_RADIAL,
  LEG_RADIAL,
  TORSO_RADIAL,
  buildGridIndices,
  createTaperedTube,
  mergeSimpleGeometries,
  weldSeamNormals,
} from './bodyGeometry';
import {
  BodyParams,
  BottomStyleId,
  DressStyleId,
  LAYER_OFFSETS,
  ShoeStyleId,
  TopStyleId,
} from '../types/avatar';

/**
 * garmentGeometry.ts — Trình sinh trang phục tham số ghép đôi chặt chẽ với bodyMath.ts.
 * Mọi món đồ đều cộng radialOffset đơn điệu theo lớp để tuyệt đối KHÔNG xuyên thấu da (zero clipping)
 * và được bổ sung viền cổ/cạp/gấu có độ dày thật.
 */

/** Tạo viền ống có độ dày từ một vòng điểm khép kín (cổ áo, cạp quần, gấu váy) */
function buildRimLoop(points: THREE.Vector3[], radius: number, radialSegs = 8): THREE.BufferGeometry {
  if (points.length < 4) return new THREE.BufferGeometry();
  const curve = new THREE.CatmullRomCurve3(points, true);
  return new THREE.TubeGeometry(curve, Math.max(48, points.length), radius, radialSegs, true);
}

/** Tạo viền hở (dùng cho cổ chữ V, xẻ tà) */
function buildRimOpen(points: THREE.Vector3[], radius: number, radialSegs = 8): THREE.BufferGeometry {
  if (points.length < 2) return new THREE.BufferGeometry();
  const curve = new THREE.CatmullRomCurve3(points, false);
  return new THREE.TubeGeometry(curve, Math.max(24, points.length), radius, radialSegs, false);
}

/**
 * Sinh lưới ôm thân có tuỳ chỉnh đường cắt cổ/gấu theo u + thêm viền độ dày ở mép trên & dưới.
 */
function buildTorsoGarmentShell(
  params: BodyParams,
  lm: BodyLandmarks,
  radialOffset: number,
  yBottomFn: (theta: number) => number,
  yTopFn: (theta: number) => number,
  radialSegs = TORSO_RADIAL,
  verticalSegs = 40,
  rimRadius = 0.0028,
  extraFlareFn?: (theta: number, v: number) => number
): THREE.BufferGeometry {
  const count = (radialSegs + 1) * (verticalSegs + 1);
  const positions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const tmp: [number, number, number] = [0, 0, 0];

  const topPts: THREE.Vector3[] = [];
  const botPts: THREE.Vector3[] = [];

  let pPtr = 0;
  let uPtr = 0;

  for (let j = 0; j <= verticalSegs; j++) {
    const v = j / verticalSegs;
    for (let i = 0; i <= radialSegs; i++) {
      const u = i / radialSegs;
      const theta = Math.PI + u * Math.PI * 2;
      const yB = yBottomFn(theta);
      const yT = Math.max(yB + 0.008, yTopFn(theta));
      const y = lerp(yB, yT, v);
      const extra = extraFlareFn ? extraFlareFn(theta, v) : 0;

      sampleTorsoAtY(u, y, params, lm, radialOffset + extra, tmp);
      positions[pPtr++] = tmp[0];
      positions[pPtr++] = tmp[1];
      positions[pPtr++] = tmp[2];
      uvs[uPtr++] = u * 2.2;
      uvs[uPtr++] = v * 1.8;

      if (i < radialSegs) {
        if (j === verticalSegs) topPts.push(new THREE.Vector3(tmp[0], tmp[1], tmp[2]));
        if (j === 0) botPts.push(new THREE.Vector3(tmp[0], tmp[1], tmp[2]));
      }
    }
  }

  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  shell.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  shell.setIndex(new THREE.BufferAttribute(buildGridIndices(radialSegs, verticalSegs, false), 1));
  weldSeamNormals(shell, radialSegs, verticalSegs);

  if (rimRadius <= 0) return shell;

  const topRim = buildRimLoop(topPts, rimRadius);
  const botRim = buildRimLoop(botPts, rimRadius);
  const merged = mergeSimpleGeometries([shell, topRim, botRim]);
  shell.dispose();
  topRim.dispose();
  botRim.dispose();
  return merged;
}

/** Sinh tay áo ôm sát cánh tay mẫu sampleArmPoint + viền bo cổ tay/cửa tay */
function buildSleeveShell(
  side: 1 | -1,
  lm: BodyLandmarks,
  radialOffset: number,
  tStart: number,
  tEnd: number,
  flareEnd = 0,
  rimRadius = 0.0028
): THREE.BufferGeometry {
  const radialSegs = ARM_RADIAL;
  const verticalSegs = 22;
  const count = (radialSegs + 1) * (verticalSegs + 1);
  const positions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const tmp: [number, number, number] = [0, 0, 0];
  const botPts: THREE.Vector3[] = [];
  const topPts: THREE.Vector3[] = [];

  let pPtr = 0;
  let uPtr = 0;
  for (let j = 0; j <= verticalSegs; j++) {
    const v = j / verticalSegs;
    const t = lerp(tStart, tEnd, v);
    const flare = flareEnd * Math.pow(v, 1.4);
    for (let i = 0; i <= radialSegs; i++) {
      const u = i / radialSegs;
      sampleArmPoint(side, u, t, lm, radialOffset + flare, tmp);
      positions[pPtr++] = tmp[0];
      positions[pPtr++] = tmp[1];
      positions[pPtr++] = tmp[2];
      uvs[uPtr++] = u * 1.4;
      uvs[uPtr++] = v * 1.5;

      if (i < radialSegs) {
        if (j === 0) topPts.push(new THREE.Vector3(tmp[0], tmp[1], tmp[2]));
        if (j === verticalSegs) botPts.push(new THREE.Vector3(tmp[0], tmp[1], tmp[2]));
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(buildGridIndices(radialSegs, verticalSegs, false), 1));
  weldSeamNormals(geo, radialSegs, verticalSegs);

  const rim = buildRimLoop(botPts, rimRadius);
  const topRim = buildRimLoop(topPts, rimRadius * 0.8);
  const merged = mergeSimpleGeometries([geo, rim, topRim]);
  geo.dispose();
  rim.dispose();
  topRim.dispose();
  return merged;
}

/** Sinh ống quần (short hoặc quần âu ống suông) từ hông xuống độ cao tEnd */
function buildPantLegShell(
  side: 1 | -1,
  params: BodyParams,
  lm: BodyLandmarks,
  radialOffset: number,
  tStart: number,
  tEnd: number,
  wideFlare = 0,
  rimRadius = 0.003
): THREE.BufferGeometry {
  const radialSegs = LEG_RADIAL;
  const verticalSegs = 28;
  const count = (radialSegs + 1) * (verticalSegs + 1);
  const positions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const tmp: [number, number, number] = [0, 0, 0];
  const hemPts: THREE.Vector3[] = [];

  let pPtr = 0;
  let uPtr = 0;
  for (let j = 0; j <= verticalSegs; j++) {
    const v = j / verticalSegs;
    const t = lerp(tStart, tEnd, v);
    const flare = wideFlare * Math.pow(v, 0.85);
    const ax = sampleLegAxis(side, t, params, lm);

    for (let i = 0; i <= radialSegs; i++) {
      const u = i / radialSegs;
      const theta = Math.PI + u * Math.PI * 2;
      if (wideFlare > 0.01) {
        // Quần âu ống suông: giữ ít nhất rộng bằng bắp đùi/đầu gối để rơi thẳng thanh lịch
        sampleLegPoint(side, u, t, params, lm, radialOffset, tmp);
        const minR = Math.max(ax.rx, lm.thighBaseR * 0.86) + radialOffset + flare;
        const dx = tmp[0] - ax.cx;
        const dz = tmp[2] - ax.cz;
        const curR = Math.hypot(dx, dz) || 1;
        if (curR < minR) {
          tmp[0] = ax.cx + (dx / curR) * lerp(curR, minR, smoothstep(0.1, 0.55, v));
          tmp[2] = ax.cz + (dz / curR) * lerp(curR, minR, smoothstep(0.1, 0.55, v));
        }
        // Không để 2 ống quần suông cắt nhau quá mạnh ở đáy trong
        const innerBound = 0.004;
        if (side === 1 && tmp[0] < innerBound) tmp[0] = innerBound;
        if (side === -1 && tmp[0] > -innerBound) tmp[0] = -innerBound;
      } else {
        sampleLegPoint(side, u, t, params, lm, radialOffset + flare, tmp);
      }

      // Nếp ly quần trước rất tinh tế
      if (wideFlare > 0.01 && Math.cos(theta) > 0.85) {
        tmp[2] += gauss(angleDiff(theta, 0), 0, 0.14) * 0.0045 * smoothstep(0.1, 0.4, v);
      }

      positions[pPtr++] = tmp[0];
      positions[pPtr++] = tmp[1];
      positions[pPtr++] = tmp[2];
      uvs[uPtr++] = u * 1.8;
      uvs[uPtr++] = v * 2.4;

      if (j === verticalSegs && i < radialSegs) {
        hemPts.push(new THREE.Vector3(tmp[0], tmp[1], tmp[2]));
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(buildGridIndices(radialSegs, verticalSegs, true), 1));
  weldSeamNormals(geo, radialSegs, verticalSegs);

  const hemRim = buildRimLoop(hemPts, rimRadius);
  const merged = mergeSimpleGeometries([geo, hemRim]);
  geo.dispose();
  hemRim.dispose();
  return merged;
}

/** Sinh váy/đầm có hỗ trợ xẻ tà & xếp ly */
function buildSkirtShell(
  params: BodyParams,
  lm: BodyLandmarks,
  radialOffset: number,
  yTop: number,
  yBottom: number,
  flareAmount: number,
  pleatCount = 0,
  pleatDepth = 0,
  slit?: { centerTheta: number; height: number; width: number },
  rimRadius = 0.003
): THREE.BufferGeometry {
  const radialSegs = pleatCount > 0 ? 96 : 68;
  const verticalSegs = 40;
  const count = (radialSegs + 1) * (verticalSegs + 1);
  const positions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const tmp: [number, number, number] = [0, 0, 0];

  const topPts: THREE.Vector3[] = [];
  const botPts: THREE.Vector3[] = [];

  let pPtr = 0;
  let uPtr = 0;

  for (let j = 0; j <= verticalSegs; j++) {
    const v = j / verticalSegs;
    for (let i = 0; i <= radialSegs; i++) {
      const u = i / radialSegs;
      const theta = Math.PI + u * Math.PI * 2;
      let yB = yBottom;
      if (slit) {
        const d = Math.abs(angleDiff(theta, slit.centerTheta));
        const lift = gauss(d, 0, slit.width) * slit.height;
        yB += lift;
      }
      const y = lerp(yB, yTop, v);
      sampleSkirtPoint(
        u,
        y,
        params,
        lm,
        radialOffset,
        flareAmount,
        pleatCount,
        pleatDepth,
        tmp
      );
      positions[pPtr++] = tmp[0];
      positions[pPtr++] = tmp[1];
      positions[pPtr++] = tmp[2];
      uvs[uPtr++] = u * 2.5;
      uvs[uPtr++] = v * 2.2;

      if (i < radialSegs) {
        if (j === verticalSegs) topPts.push(new THREE.Vector3(tmp[0], tmp[1], tmp[2]));
        if (j === 0) botPts.push(new THREE.Vector3(tmp[0], tmp[1], tmp[2]));
      }
    }
  }

  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  shell.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  shell.setIndex(new THREE.BufferAttribute(buildGridIndices(radialSegs, verticalSegs, false), 1));
  weldSeamNormals(shell, radialSegs, verticalSegs);

  const topRim = buildRimLoop(topPts, rimRadius * 1.15);
  const botRim = buildRimLoop(botPts, rimRadius);
  const merged = mergeSimpleGeometries([shell, topRim, botRim]);
  shell.dispose();
  topRim.dispose();
  botRim.dispose();
  return merged;
}

/** 1. NỘI Y STUDIO MẶC ĐỊNH (Layer 1 — +0.0038m) */
export function buildBasewearGeometry(
  params: BodyParams,
  lm: BodyLandmarks
): THREE.BufferGeometry {
  const offset = LAYER_OFFSETS.basewear;
  const body = buildTorsoGarmentShell(
    params,
    lm,
    offset,
    (theta) => {
      // Đáy bodysuit che lịch sự, khoét nhẹ hai bên hông
      const sideLift = Math.pow(Math.abs(Math.sin(theta)), 1.6) * 0.042;
      return lm.pelvisBottomY + 0.014 + sideLift;
    },
    (theta) => {
      // Dáng quây cami mềm mại trên khuôn ngực
      const frontCurve = Math.cos(theta) > 0 ? Math.cos(theta) * 0.022 : -0.018;
      return lm.armpitY - 0.01 + frontCurve * 0.3;
    },
    TORSO_RADIAL,
    40,
    0.0018
  );

  // Hai dây mảnh vắt gọn qua vai
  const straps: THREE.BufferGeometry[] = [body];
  for (const side of [1, -1] as const) {
    const fPts: [number, number, number] = [0, 0, 0];
    const tPts: [number, number, number] = [0, 0, 0];
    const bPts: [number, number, number] = [0, 0, 0];
    const uFront = side === 1 ? 0.61 : 0.39;
    const uBack = side === 1 ? 0.89 : 0.11;
    sampleTorsoAtY(uFront, lm.armpitY - 0.005, params, lm, offset + 0.001, fPts);
    sampleTorsoAtY(uFront, lm.shoulderY - 0.002, params, lm, offset + 0.002, tPts);
    sampleTorsoAtY(uBack, lm.armpitY - 0.02, params, lm, offset + 0.001, bPts);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(fPts[0], fPts[1], fPts[2]),
      new THREE.Vector3(tPts[0] * 1.05, lm.shoulderY + 0.004, tPts[2] * 0.9),
      new THREE.Vector3(bPts[0], bPts[1], bPts[2]),
    ]);
    straps.push(createTaperedTube(curve, 18, 8, 0.0038, 0.0038, false, 0.45));
  }

  const merged = mergeSimpleGeometries(straps);
  straps.forEach((g) => g.dispose());
  return merged;
}

/** 2. ÁO (Layer 2 — +0.016m) */
export function buildTopGeometry(
  style: TopStyleId,
  params: BodyParams,
  lm: BodyLandmarks
): THREE.BufferGeometry {
  const offset = LAYER_OFFSETS.top;
  const parts: THREE.BufferGeometry[] = [];

  if (style === 'crop-top') {
    const shell = buildTorsoGarmentShell(
      params,
      lm,
      offset,
      () => lm.waistY + 0.015,
      (theta) => {
        const dFront = Math.abs(angleDiff(theta, 0));
        const scoop = Math.cos(theta) > 0 ? gauss(dFront, 0, 0.55) * 0.032 : 0.022;
        return lm.armpitY + 0.008 - scoop;
      },
      TORSO_RADIAL,
      34,
      0.0032
    );
    parts.push(shell);

    // Dây vai bản rộng kiểu crop-top thời trang
    for (const side of [1, -1] as const) {
      const f: [number, number, number] = [0, 0, 0];
      const b: [number, number, number] = [0, 0, 0];
      sampleTorsoAtY(side === 1 ? 0.62 : 0.38, lm.armpitY - 0.008, params, lm, offset + 0.001, f);
      sampleTorsoAtY(side === 1 ? 0.88 : 0.12, lm.armpitY - 0.01, params, lm, offset + 0.001, b);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(f[0], f[1], f[2]),
        new THREE.Vector3(f[0] * 1.06, lm.shoulderY + 0.006, 0.005),
        new THREE.Vector3(b[0], b[1], b[2]),
      ]);
      parts.push(createTaperedTube(curve, 18, 10, 0.011, 0.01, false, 0.35));
    }
  } else if (style === 'v-blouse') {
    const shell = buildTorsoGarmentShell(
      params,
      lm,
      offset,
      (theta) => lm.highHipY + 0.012 - Math.cos(theta) * 0.012,
      (theta) => {
        const dFront = Math.abs(angleDiff(theta, 0));
        // Cổ chữ V sắc nét phía trước, cao tới chân cổ phía sau
        const vDip = Math.cos(theta) > 0 ? Math.max(0, 1 - dFront / 0.56) * 0.115 : 0;
        return lm.neckBaseY - 0.008 - vDip;
      },
      TORSO_RADIAL,
      40,
      0.0032
    );
    parts.push(shell);
    // Tay ngắn ôm vừa thanh lịch
    parts.push(buildSleeveShell(1, lm, offset - 0.001, 0.08, 0.38, 0.006, 0.0028));
    parts.push(buildSleeveShell(-1, lm, offset - 0.001, 0.08, 0.38, 0.006, 0.0028));
  } else if (style === 'turtleneck') {
    const shell = buildTorsoGarmentShell(
      params,
      lm,
      offset,
      () => lm.highHipY + 0.025,
      () => lm.neckMidY + 0.02,
      TORSO_RADIAL,
      44,
      0.0038
    );
    parts.push(shell);

    // Viền cổ lọ gập dày sang trọng
    const collarPts: THREE.Vector3[] = [];
    const tmp: [number, number, number] = [0, 0, 0];
    for (let i = 0; i < 48; i++) {
      sampleTorsoAtY(i / 48, lm.neckMidY + 0.008, params, lm, offset + 0.005, tmp);
      collarPts.push(new THREE.Vector3(tmp[0], tmp[1], tmp[2]));
    }
    parts.push(buildRimLoop(collarPts, 0.0095, 10));

    // Tay dài ôm trọn tới cổ tay
    parts.push(buildSleeveShell(1, lm, offset - 0.001, 0.07, 0.96, 0.002, 0.0034));
    parts.push(buildSleeveShell(-1, lm, offset - 0.001, 0.07, 0.96, 0.002, 0.0034));
  } else {
    // off-shoulder (Bardot)
    const shell = buildTorsoGarmentShell(
      params,
      lm,
      offset,
      () => lm.waistY + 0.02,
      (theta) => {
        const dFront = Math.abs(angleDiff(theta, 0));
        const dBack = Math.abs(angleDiff(theta, Math.PI));
        // Ôm trễ ngang xương quai xanh, uốn nhẹ lên ở giữa ngực
        const arch = gauss(dFront, 0, 0.8) * 0.016 - gauss(dBack, 0, 0.7) * 0.008;
        return lm.armpitY - 0.006 + arch;
      },
      TORSO_RADIAL,
      38,
      0.003,
      (theta, v) => {
        // Viền bèo rủ nhẹ ở mép trễ vai trên
        const ruffle = smoothstep(0.76, 1.0, v) * (0.009 + Math.sin(theta * 14) * 0.0035);
        return ruffle;
      }
    );
    parts.push(shell);

    // Hai ống tay trễ vai bồng nhẹ
    parts.push(buildSleeveShell(1, lm, offset - 0.001, 0.16, 0.44, 0.006, 0.003));
    parts.push(buildSleeveShell(-1, lm, offset - 0.001, 0.16, 0.44, 0.006, 0.003));
  }

  const merged = mergeSimpleGeometries(parts);
  parts.forEach((g) => g.dispose());
  return merged;
}

/** 3. QUẦN / VÁY (Layer 2 — +0.0115m) */
export function buildBottomGeometry(
  style: BottomStyleId,
  params: BodyParams,
  lm: BodyLandmarks
): THREE.BufferGeometry {
  const offset = LAYER_OFFSETS.bottom;
  const parts: THREE.BufferGeometry[] = [];

  if (style === 'pencil-skirt') {
    const skirt = buildSkirtShell(
      params,
      lm,
      offset,
      lm.waistY + 0.012,
      lm.kneeY - 0.075,
      -0.015,
      0,
      0,
      { centerTheta: Math.PI, height: 0.16, width: 0.11 }, // xẻ nhẹ sau lưng
      0.0032
    );
    parts.push(skirt);
  } else if (style === 'pleated-skirt') {
    const skirt = buildSkirtShell(
      params,
      lm,
      offset,
      lm.waistY + 0.012,
      lm.kneeY + 0.045,
      0.14,
      18,
      0.018,
      undefined,
      0.0028
    );
    parts.push(skirt);
  } else if (style === 'wide-trousers') {
    const pelvis = buildTorsoGarmentShell(
      params,
      lm,
      offset,
      () => lm.crotchY + 0.008,
      () => lm.waistY + 0.022,
      TORSO_RADIAL,
      24,
      0.0038
    );
    parts.push(pelvis);
    parts.push(buildPantLegShell(1, params, lm, offset - 0.001, 0.02, 0.99, 0.048, 0.0036));
    parts.push(buildPantLegShell(-1, params, lm, offset - 0.001, 0.02, 0.99, 0.048, 0.0036));
  } else {
    // fitted-shorts
    const pelvis = buildTorsoGarmentShell(
      params,
      lm,
      offset,
      () => lm.crotchY + 0.004,
      () => lm.waistY + 0.016,
      TORSO_RADIAL,
      22,
      0.0036
    );
    parts.push(pelvis);
    parts.push(buildPantLegShell(1, params, lm, offset - 0.001, 0.02, 0.24, 0.004, 0.0032));
    parts.push(buildPantLegShell(-1, params, lm, offset - 0.001, 0.02, 0.24, 0.004, 0.0032));
  }

  // Cạp lưng rõ nét cho mọi quần/váy
  const wbPts: THREE.Vector3[] = [];
  const tmp: [number, number, number] = [0, 0, 0];
  const wbY = lm.waistY + 0.012;
  for (let i = 0; i < 48; i++) {
    sampleTorsoAtY(i / 48, wbY, params, lm, offset + 0.0035, tmp);
    wbPts.push(new THREE.Vector3(tmp[0], tmp[1], tmp[2]));
  }
  parts.push(buildRimLoop(wbPts, 0.0048, 8));

  const merged = mergeSimpleGeometries(parts);
  parts.forEach((g) => g.dispose());
  return merged;
}

/** 4. ĐẦM LIỀN (Layer 3 — +0.0225m) */
export function buildDressGeometry(
  style: DressStyleId,
  params: BodyParams,
  lm: BodyLandmarks
): THREE.BufferGeometry {
  const offset = LAYER_OFFSETS.dress;
  const parts: THREE.BufferGeometry[] = [];

  if (style === 'bodycon') {
    const bodice = buildTorsoGarmentShell(
      params,
      lm,
      offset,
      () => lm.hipApexY - 0.015,
      (theta) => {
        const dF = Math.abs(angleDiff(theta, 0));
        const sweet = Math.cos(theta) > 0 ? gauss(dF, 0.34, 0.25) * 0.018 - gauss(dF, 0, 0.14) * 0.022 : -0.012;
        return lm.armpitY - 0.006 + sweet;
      },
      TORSO_RADIAL,
      36,
      0.0032
    );
    const skirt = buildSkirtShell(
      params,
      lm,
      offset,
      lm.hipApexY + 0.012,
      lm.kneeY + 0.025,
      0.002,
      0,
      0,
      { centerTheta: Math.PI, height: 0.14, width: 0.1 },
      0.0032
    );
    parts.push(bodice, skirt);

    // Hai dây mảnh thanh lịch
    for (const side of [1, -1] as const) {
      const f: [number, number, number] = [0, 0, 0];
      const b: [number, number, number] = [0, 0, 0];
      sampleTorsoAtY(side === 1 ? 0.6 : 0.4, lm.armpitY - 0.004, params, lm, offset, f);
      sampleTorsoAtY(side === 1 ? 0.9 : 0.1, lm.armpitY - 0.016, params, lm, offset, b);
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(f[0], f[1], f[2]),
        new THREE.Vector3(f[0] * 1.05, lm.shoulderY + 0.006, 0),
        new THREE.Vector3(b[0], b[1], b[2]),
      ]);
      parts.push(createTaperedTube(c, 18, 8, 0.0042, 0.0042, false, 0.45));
    }
  } else if (style === 'evening-gown') {
    // Đầm dạ hội cúp ngực trái tim + xẻ tà cao bên trái
    const bodice = buildTorsoGarmentShell(
      params,
      lm,
      offset,
      () => lm.hipApexY - 0.01,
      (theta) => {
        const dF = Math.abs(angleDiff(theta, 0));
        const sweet =
          Math.cos(theta) > 0
            ? gauss(dF, 0.36, 0.24) * 0.022 - gauss(dF, 0, 0.15) * 0.028
            : -0.024;
        return lm.armpitY - 0.012 + sweet;
      },
      TORSO_RADIAL,
      40,
      0.0038
    );
    const gown = buildSkirtShell(
      params,
      lm,
      offset,
      lm.hipApexY + 0.01,
      0.025, // dài gần chạm gót
      0.16,
      8,
      0.012,
      { centerTheta: 0.72, height: lm.crotchY - 0.12, width: 0.18 }, // xẻ đùi cao bên trái
      0.0035
    );
    // Viền đường xẻ mềm mại
    const slitPts: THREE.Vector3[] = [];
    const tmp: [number, number, number] = [0, 0, 0];
    const slitU = (0.72 - Math.PI) / (Math.PI * 2) + 1;
    for (let k = 0; k <= 16; k++) {
      const y = lerp(lm.crotchY - 0.1, 0.04, k / 16);
      sampleSkirtPoint(slitU % 1, y, params, lm, offset + 0.002, 0.16, 8, 0.012, tmp);
      slitPts.push(new THREE.Vector3(tmp[0], tmp[1], tmp[2]));
    }
    parts.push(bodice, gown, buildRimOpen(slitPts, 0.0028));
  } else {
    // maxi-flare
    const bodice = buildTorsoGarmentShell(
      params,
      lm,
      offset,
      () => lm.waistY + 0.004,
      (theta) => {
        const dF = Math.abs(angleDiff(theta, 0));
        const scoop = Math.cos(theta) > 0 ? gauss(dF, 0, 0.4) * 0.018 : -0.01;
        return lm.armpitY + 0.004 - scoop;
      },
      TORSO_RADIAL,
      30,
      0.003
    );
    const skirt = buildSkirtShell(
      params,
      lm,
      offset,
      lm.waistY + 0.014,
      0.11,
      0.28,
      14,
      0.022,
      undefined,
      0.0032
    );
    parts.push(bodice, skirt);

    // Dây halter/vai nhẹ
    for (const side of [1, -1] as const) {
      const f: [number, number, number] = [0, 0, 0];
      const b: [number, number, number] = [0, 0, 0];
      sampleTorsoAtY(side === 1 ? 0.58 : 0.42, lm.armpitY, params, lm, offset + 0.001, f);
      sampleTorsoAtY(side === 1 ? 0.92 : 0.08, lm.armpitY - 0.008, params, lm, offset + 0.001, b);
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(f[0], f[1], f[2]),
        new THREE.Vector3(f[0] * 1.02, lm.shoulderY + 0.005, 0.006),
        new THREE.Vector3(b[0], b[1], b[2]),
      ]);
      parts.push(createTaperedTube(c, 18, 8, 0.0055, 0.0055, false, 0.45));
    }
  }

  const merged = mergeSimpleGeometries(parts);
  parts.forEach((g) => g.dispose());
  return merged;
}

/** 5. GIÀY (tự động khớp heelHeight, đế chạm tuyệt đối y = -heelHeight -> sau nâng root là y = 0!) */
export interface ShoeGeometryBundle {
  upper: THREE.BufferGeometry;
  sole: THREE.BufferGeometry;
}

export function buildShoeGeometries(
  style: ShoeStyleId,
  side: 1 | -1,
  params: BodyParams,
  lm: BodyLandmarks
): ShoeGeometryBundle {
  const ankle = sampleLegAxis(side, 1.0, params, lm);
  const scale = 0.94 + (lm.totalH / 1.68) * 0.06;
  const cx = ankle.cx + side * 0.003;
  const cz = ankle.cz;
  const heelH = lm.heelHeight;

  const upperParts: THREE.BufferGeometry[] = [];
  const soleParts: THREE.BufferGeometry[] = [];

  if (style === 'stiletto') {
    // Mũi giày nhọn tinh xảo + lòng cong theo bàn chân cao gót
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx, 0.022, cz - 0.048 * scale),
      new THREE.Vector3(cx, -heelH * 0.28 + 0.015, cz + 0.025 * scale),
      new THREE.Vector3(cx, -heelH + 0.016, cz + 0.115 * scale),
      new THREE.Vector3(cx, -heelH + 0.012, cz + 0.185 * scale),
    ]);
    const vamp = createTaperedTube(curve, 24, 16, 0.036 * scale, 0.014 * scale, true, 0.62);
    upperParts.push(vamp);

    // Gót bọc ôm sau
    const heelCup = new THREE.CylinderGeometry(0.032 * scale, 0.026 * scale, 0.065 * scale, 18, 1, false, Math.PI * 0.5, Math.PI);
    heelCup.translate(cx, 0.032 * scale, cz - 0.024 * scale);
    upperParts.push(heelCup);

    // Quai mảnh cổ chân
    const strap = new THREE.TorusGeometry(0.036 * scale, 0.0034, 8, 28);
    strap.rotateX(Math.PI / 2);
    strap.translate(cx, lm.ankleY - 0.012, cz);
    upperParts.push(strap);

    // Gót nhọn stiletto chạm khít y = -heelH
    const spikeTopY = 0.005;
    const spikeBotY = -heelH;
    const spikeH = spikeTopY - spikeBotY;
    const spike = new THREE.CylinderGeometry(0.011 * scale, 0.0048 * scale, spikeH, 14);
    spike.translate(cx, (spikeTopY + spikeBotY) * 0.5, cz - 0.032 * scale);
    soleParts.push(spike);

    // Đế mỏng mũi nhọn chạm khít y = -heelH
    const frontSole = new THREE.CylinderGeometry(0.032 * scale, 0.03 * scale, 0.008, 18);
    frontSole.scale(0.95, 1, 1.55);
    frontSole.translate(cx, -heelH + 0.004, cz + 0.125 * scale);
    soleParts.push(frontSole);
  } else if (style === 'ankle-boot') {
    // Cổ bốt ôm cổ chân + thân mũi hạnh nhân
    const shaft = new THREE.CylinderGeometry(0.044 * scale, 0.042 * scale, 0.135 * scale, 24);
    shaft.scale(0.95, 1, 1.05);
    shaft.translate(cx, 0.095 * scale, cz - 0.004);
    upperParts.push(shaft);

    const toeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx, 0.036, cz - 0.045 * scale),
      new THREE.Vector3(cx, -heelH * 0.3 + 0.025, cz + 0.035 * scale),
      new THREE.Vector3(cx, -heelH + 0.026, cz + 0.115 * scale),
      new THREE.Vector3(cx, -heelH + 0.018, cz + 0.172 * scale),
    ]);
    upperParts.push(createTaperedTube(toeCurve, 22, 18, 0.042 * scale, 0.024 * scale, true, 0.72));

    // Gót vuông vững chắc
    const blockH = heelH + 0.016;
    const blockHeel = new THREE.BoxGeometry(0.048 * scale, blockH, 0.056 * scale);
    blockHeel.translate(cx, -heelH + blockH * 0.5, cz - 0.026 * scale);
    soleParts.push(blockHeel);

    // Đế trước dày thời trang
    const frontSole = new THREE.CylinderGeometry(0.041 * scale, 0.04 * scale, 0.016, 20);
    frontSole.scale(0.98, 1, 1.55);
    frontSole.translate(cx, -heelH + 0.008, cz + 0.115 * scale);
    soleParts.push(frontSole);
  } else {
    // sneaker trắng đế mềm phẳng
    const soleShape = new THREE.BoxGeometry(0.088 * scale, heelH, 0.232 * scale);
    soleShape.translate(cx, -heelH * 0.5, cz + 0.064 * scale);
    soleParts.push(soleShape);

    const toeCap = new THREE.CylinderGeometry(0.044 * scale, 0.044 * scale, heelH, 20);
    toeCap.scale(1, 1, 0.85);
    toeCap.translate(cx, -heelH * 0.5, cz + 0.172 * scale);
    soleParts.push(toeCap);

    const heelCap = new THREE.CylinderGeometry(0.042 * scale, 0.042 * scale, heelH, 20);
    heelCap.scale(1, 1, 0.78);
    heelCap.translate(cx, -heelH * 0.5, cz - 0.042 * scale);
    soleParts.push(heelCap);

    // Thân giày ôm gọn mềm mại
    const upperCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx, 0.025, cz - 0.042 * scale),
      new THREE.Vector3(cx, 0.022, cz + 0.05 * scale),
      new THREE.Vector3(cx, 0.012, cz + 0.135 * scale),
      new THREE.Vector3(cx, 0.002, cz + 0.18 * scale),
    ]);
    upperParts.push(createTaperedTube(upperCurve, 22, 18, 0.044 * scale, 0.032 * scale, true, 0.72));

    // Cổ giày đệm êm
    const collar = new THREE.TorusGeometry(0.042 * scale, 0.01, 10, 26);
    collar.rotateX(Math.PI / 2);
    collar.scale(0.95, 1.15, 1);
    collar.translate(cx, 0.058 * scale, cz - 0.004);
    upperParts.push(collar);

    // 3 vạch dây giày trắng/nhấn
    for (let k = 0; k < 3; k++) {
      const lace = new THREE.CylinderGeometry(0.0032, 0.0032, 0.046 * scale, 8);
      lace.rotateZ(Math.PI / 2);
      lace.translate(cx, (0.046 - k * 0.008) * scale, cz + (0.058 + k * 0.024) * scale);
      soleParts.push(lace);
    }
  }

  const upper = mergeSimpleGeometries(upperParts);
  const sole = mergeSimpleGeometries(soleParts);
  upperParts.forEach((g) => g.dispose());
  soleParts.forEach((g) => g.dispose());
  return { upper, sole };
}
