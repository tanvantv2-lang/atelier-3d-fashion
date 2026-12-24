import { AvatarMeasurements, BodyParams } from '../types/avatar';

/**
 * bodyMath.ts — Nguồn chân lý toán học duy nhất cho toàn bộ hình thể nữ 3D.
 * Hệ tọa độ: Right-handed, Y-up, mét.
 *   +Z: phía trước (ngực, mặt, mũi chân)
 *   -Z: phía sau (lưng, mông, gót chân)
 *   +X: bên trái nhân vật
 *   -X: bên phải nhân vật
 */

export interface BodyLandmarks {
  totalH: number;
  headH: number;
  neckH: number;
  crownY: number;
  eyeY: number;
  noseTipY: number;
  mouthY: number;
  chinY: number;
  jawY: number;
  neckTopY: number;
  neckMidY: number;
  neckBaseY: number;
  shoulderY: number;
  armpitY: number;
  bustApexY: number;
  underbustY: number;
  waistY: number;
  navelY: number;
  highHipY: number;
  hipApexY: number;
  gluteApexY: number;
  crotchY: number;
  pelvisBottomY: number;
  kneeY: number;
  calfY: number;
  ankleY: number;
  /** Chiều rộng vai (nửa vai từ tâm tới đỉnh acromion) */
  shoulderHalfW: number;
  /** Khoảng cách từ tâm tới khớp hông/đùi */
  hipSocketX: number;
  /** Chiều cao bàn chân tối thiểu / độ nâng gót hiện tại */
  heelHeight: number;
  /** Nửa chiều rộng eo, hông, ngực để tính số đo & phụ kiện */
  bustHalfW: number;
  waistHalfW: number;
  hipHalfW: number;
  bustForwardProj: number;
  bustSpreadAngle: number;
  gluteBackProj: number;
  /** Bán kính bắp tay & đùi cơ sở */
  armBaseR: number;
  thighBaseR: number;
  /** Chiều dài cánh tay trên & cẳng tay */
  upperArmLen: number;
  forearmLen: number;
  handLen: number;
  /** Tọa độ tâm khớp vai */
  shoulderJointY: number;
  shoulderJointZ: number;
}

export const clamp = (x: number, lo: number, hi: number): number =>
  x < lo ? lo : x > hi ? hi : x;

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
};

export const gauss = (x: number, mu: number, sigma: number): number => {
  const d = (x - mu) / (sigma || 1e-6);
  return Math.exp(-0.5 * d * d);
};

/** Khoảng cách góc có dấu ngắn nhất trong [-π, π] */
export const angleDiff = (a: number, b: number): number => {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

/** Nội suy spline Hermite trơn (dùng cho biên dạng giải phẫu) */
function evalCurve(y: number, pts: readonly [number, number][]): number {
  const n = pts.length;
  if (y <= pts[0][0]) return pts[0][1];
  if (y >= pts[n - 1][0]) return pts[n - 1][1];
  let i = 0;
  while (i < n - 2 && y > pts[i + 1][0]) i++;
  const [x0, y0] = pts[i];
  const [x1, y1] = pts[i + 1];
  const t = (y - x0) / (x1 - x0 || 1e-6);
  // Tangents (Catmull-Rom)
  const m0 =
    i === 0
      ? (y1 - y0) / (x1 - x0 || 1e-6)
      : ((y1 - pts[i - 1][1]) / (x1 - pts[i - 1][0] || 1e-6));
  const m1 =
    i === n - 2
      ? (y1 - y0) / (x1 - x0 || 1e-6)
      : ((pts[i + 2][1] - y0) / (pts[i + 2][0] - x0 || 1e-6));
  const dx = x1 - x0;
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * y0 +
    (t3 - 2 * t2 + t) * m0 * dx +
    (-2 * t3 + 3 * t2) * y1 +
    (t3 - t2) * m1 * dx
  );
}

/** Tính toàn bộ mốc giải phẫu dựa trên BodyParams + heelHeight */
export function computeLandmarks(
  params: BodyParams,
  heelHeight = 0
): BodyLandmarks {
  const totalH = clamp(params.height, 150, 182) / 100;
  const hScale = totalH / 1.68;

  // Đầu thay đổi rất nhẹ theo chiều cao để giữ tỷ lệ thời trang 7.6–8.1 đầu
  const headH = 0.214 + (totalH - 1.68) * 0.08;
  const neckH = 0.082 + (totalH - 1.68) * 0.035;
  const bodyCore = totalH - headH - neckH;

  // Tỉ lệ chiều dài chân
  const legFrac = 0.548 + (params.legRatio - 0.5) * 0.075;
  const crotchY = bodyCore * legFrac;
  const pelvisBottomY = crotchY - 0.036 * hScale;

  const crownY = totalH;
  const chinY = crownY - headH;
  const eyeY = chinY + headH * 0.505;
  const noseTipY = chinY + headH * 0.345;
  const mouthY = chinY + headH * 0.215;
  const jawY = chinY + headH * 0.14;
  const neckTopY = chinY + 0.038;
  const neckBaseY = chinY - neckH + 0.008;
  const neckMidY = lerp(neckBaseY, chinY, 0.48);

  const torsoSpan = neckBaseY - crotchY;
  const shoulderY = neckBaseY - torsoSpan * 0.035;
  const armpitY = crotchY + torsoSpan * 0.835;
  // Độ nâng ngực dịch chuyển apex từ thấp lên cao
  const bustApexY =
    crotchY + torsoSpan * lerp(0.685, 0.742, params.bustLift);
  const underbustY = crotchY + torsoSpan * 0.61;
  const waistY = crotchY + torsoSpan * 0.435;
  const navelY = crotchY + torsoSpan * 0.355;
  const highHipY = crotchY + torsoSpan * 0.265;
  const hipApexY = crotchY + torsoSpan * 0.14;
  const gluteApexY = crotchY + torsoSpan * 0.125;

  const kneeY = crotchY * 0.562;
  const calfY = crotchY * 0.39;
  const ankleY = 0.078 * (0.94 + hScale * 0.06);

  const w = params.weight;
  const softScale = 0.96 + 0.08 * hScale;

  const shoulderHalfW =
    lerp(0.156, 0.194, params.shoulderWidth) * softScale + w * 0.012;

  const bustHalfW =
    (lerp(0.12, 0.142, w) + params.bustSize * 0.016) * softScale;
  const waistHalfW =
    lerp(0.094, 0.142, params.waist * 0.72 + w * 0.28) * softScale;
  const hipHalfW =
    lerp(0.138, 0.194, params.hips * 0.75 + w * 0.25) * softScale;

  const bustForwardProj = lerp(0.028, 0.092, params.bustSize) * (0.96 + w * 0.1);
  const bustSpreadAngle = lerp(0.49, 0.41, params.bustSize * 0.6 + params.bustLift * 0.4);
  const gluteBackProj = lerp(0.02, 0.072, params.hips * 0.8 + w * 0.2);

  const hipSocketX = lerp(0.068, 0.094, params.hips * 0.5 + w * 0.2 + params.thighs * 0.3) * softScale;
  const armBaseR = lerp(0.028, 0.044, params.arms * 0.72 + w * 0.28) * softScale;
  const thighBaseR = lerp(0.056, 0.092, params.thighs * 0.7 + w * 0.22 + params.hips * 0.08) * softScale;

  const upperArmLen = torsoSpan * 0.485;
  const forearmLen = torsoSpan * 0.41;
  const handLen = 0.158 * (0.92 + hScale * 0.08);
  const shoulderJointY = shoulderY - 0.028;
  const shoulderJointZ = -0.018;

  return {
    totalH,
    headH,
    neckH,
    crownY,
    eyeY,
    noseTipY,
    mouthY,
    chinY,
    jawY,
    neckTopY,
    neckMidY,
    neckBaseY,
    shoulderY,
    armpitY,
    bustApexY,
    underbustY,
    waistY,
    navelY,
    highHipY,
    hipApexY,
    gluteApexY,
    crotchY,
    pelvisBottomY,
    kneeY,
    calfY,
    ankleY,
    shoulderHalfW,
    hipSocketX,
    heelHeight,
    bustHalfW,
    waistHalfW,
    hipHalfW,
    bustForwardProj,
    bustSpreadAngle,
    gluteBackProj,
    armBaseR,
    thighBaseR,
    upperArmLen,
    forearmLen,
    handLen,
    shoulderJointY,
    shoulderJointZ,
  };
}

/**
 * Đường cong cột sống S-curve nhẹ (trục Z theo chiều cao y).
 * Tạo tư thế đứng thanh thoát: ưỡn ngực nhẹ, thắt lưng hơi võng, mông cong ra sau.
 */
export function torsoSpineZ(y: number, lm: BodyLandmarks): number {
  const s = [
    [lm.pelvisBottomY, -0.004],
    [lm.hipApexY, -0.014],
    [lm.highHipY, -0.006],
    [lm.waistY, 0.012],
    [lm.underbustY, 0.004],
    [lm.bustApexY, -0.012],
    [lm.shoulderY, -0.018],
    [lm.neckBaseY, -0.008],
    [lm.neckTopY, 0.006],
  ] as [number, number][];
  return evalCurve(y, s);
}

export interface TorsoCrossSection {
  y: number;
  cx: number;
  cz: number;
  rx: number;
  rzFront: number;
  rzBack: number;
  /** Số mũ superellipse (gần 2 = elip mềm; >2 hơi phẳng; <2 hơi nhọn) */
  exp: number;
}

/**
 * Lấy biên dạng tiết diện cơ bản của thân-hông-ngực-vai-cổ tại cao độ y.
 */
export function sampleTorsoSection(
  y: number,
  params: BodyParams,
  lm: BodyLandmarks
): TorsoCrossSection {
  const w = params.weight;
  const hScale = lm.totalH / 1.68;

  const neckR = lerp(0.044, 0.056, w * 0.7 + params.arms * 0.3) * (0.94 + hScale * 0.06);
  const ribRx = lerp(0.116, 0.142, w * 0.65 + params.shoulderWidth * 0.35) * (0.95 + hScale * 0.05);
  const ribRzF = lerp(0.08, 0.102, w);
  const ribRzB = lerp(0.082, 0.104, w);

  const waistRx = lm.waistHalfW;
  const waistRzF = lerp(0.058, 0.096, params.waist * 0.65 + w * 0.35);
  const waistRzB = lerp(0.062, 0.092, params.waist * 0.6 + w * 0.4);

  const hipRx = lm.hipHalfW;
  const hipRzF = lerp(0.072, 0.108, params.hips * 0.45 + w * 0.55);
  const hipRzB = lerp(0.088, 0.118, params.hips * 0.5 + w * 0.5);

  const pelvisRx = hipRx * 0.84;
  const pelvisRzF = hipRzF * 0.76;
  const pelvisRzB = hipRzB * 0.72;

  const shHalfW = lm.shoulderHalfW * 0.91;

  const rxPts: [number, number][] = [
    [lm.pelvisBottomY, pelvisRx * 0.44],
    [lm.crotchY, pelvisRx],
    [lm.hipApexY, hipRx],
    [lm.highHipY, lerp(hipRx, waistRx, 0.48)],
    [lm.waistY, waistRx],
    [lm.underbustY, lerp(waistRx, ribRx, 0.72)],
    [lm.bustApexY, ribRx * 1.04],
    [lm.armpitY, lerp(ribRx * 1.06, shHalfW, 0.5)],
    [lm.shoulderY, shHalfW * 0.93],
    [lm.neckBaseY, neckR * 1.48],
    [lm.neckBaseY + 0.025, neckR * 1.04],
    [lm.neckMidY, neckR * 0.95],
    [lm.neckTopY, neckR * 1.03],
  ];

  const rzFPts: [number, number][] = [
    [lm.pelvisBottomY, pelvisRzF * 0.5],
    [lm.crotchY, pelvisRzF],
    [lm.hipApexY, hipRzF],
    [lm.highHipY, lerp(hipRzF, waistRzF, 0.38)],
    [lm.waistY, waistRzF],
    [lm.underbustY, lerp(waistRzF, ribRzF, 0.65)],
    [lm.bustApexY, ribRzF * 1.06],
    [lm.armpitY, ribRzF * 0.94],
    [lm.shoulderY, lerp(ribRzF * 0.76, neckR * 1.15, 0.45)],
    [lm.neckBaseY, neckR * 1.1],
    [lm.neckBaseY + 0.025, neckR * 0.98],
    [lm.neckMidY, neckR * 0.95],
    [lm.neckTopY, neckR * 1.05],
  ];

  const rzBPts: [number, number][] = [
    [lm.pelvisBottomY, pelvisRzB * 0.48],
    [lm.crotchY, pelvisRzB],
    [lm.hipApexY, hipRzB],
    [lm.highHipY, lerp(hipRzB, waistRzB, 0.42)],
    [lm.waistY, waistRzB],
    [lm.underbustY, lerp(waistRzB, ribRzB, 0.65)],
    [lm.bustApexY, ribRzB * 1.05],
    [lm.armpitY, ribRzB * 0.98],
    [lm.shoulderY, lerp(ribRzB * 0.78, neckR * 1.1, 0.4)],
    [lm.neckBaseY, neckR * 1.12],
    [lm.neckBaseY + 0.025, neckR * 1.0],
    [lm.neckMidY, neckR * 0.98],
    [lm.neckTopY, neckR * 1.06],
  ];

  const expPts: [number, number][] = [
    [lm.pelvisBottomY, 2.0],
    [lm.hipApexY, 2.18],
    [lm.waistY, 2.08],
    [lm.bustApexY, 2.16],
    [lm.shoulderY, 2.28],
    [lm.neckBaseY + 0.02, 2.0],
    [lm.neckTopY, 2.0],
  ];

  return {
    y,
    cx: 0,
    cz: torsoSpineZ(y, lm),
    rx: Math.max(0.015, evalCurve(y, rxPts)),
    rzFront: Math.max(0.015, evalCurve(y, rzFPts)),
    rzBack: Math.max(0.015, evalCurve(y, rzBPts)),
    exp: clamp(evalCurve(y, expPts), 1.85, 2.45),
  };
}

/**
 * Chuyển tham số v ∈ [0, 1] thành cao độ y trên thân-cổ.
 */
export function torsoVToY(v: number, lm: BodyLandmarks): number {
  return lerp(lm.pelvisBottomY, lm.neckTopY, clamp(v, 0, 1));
}

export function torsoYToV(y: number, lm: BodyLandmarks): number {
  return clamp(
    (y - lm.pelvisBottomY) / (lm.neckTopY - lm.pelvisBottomY || 1e-6),
    0,
    1
  );
}

/**
 * Lấy điểm 3D trên bề mặt thân-hông-ngực-vai-cổ.
 * - u ∈ [0, 1] (u=0 & u=1 ở chính giữa lưng θ = π để seam hoàn toàn giấu sau lưng).
 * - y: cao độ mét.
 * - radialOffset: độ lệch bán kính đơn điệu (m), đảm bảo trang phục không xuyên thấu da.
 */
export function sampleTorsoAtY(
  u: number,
  y: number,
  params: BodyParams,
  lm: BodyLandmarks,
  radialOffset = 0,
  out: [number, number, number] = [0, 0, 0]
): [number, number, number] {
  const theta = Math.PI + u * Math.PI * 2;
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);

  const sec = sampleTorsoSection(y, params, lm);
  const rz = cosT >= 0 ? sec.rzFront : sec.rzBack;

  // Superellipse radius
  const p = sec.exp;
  const ax = Math.pow(Math.abs(sinT) / sec.rx, p);
  const az = Math.pow(Math.abs(cosT) / rz, p);
  const baseR = 1 / Math.pow(Math.max(ax + az, 1e-8), 1 / p);

  let x = sec.cx + sinT * baseR;
  let z = sec.cz + cosT * baseR;
  let vy = y;

  // Hệ số làm mềm giải phẫu cho trang phục ôm rộng (váy/đầm không bị lõm sâu quá mức ở khe ngực/khe mông)
  const reliefDamp = 1 - smoothstep(0.004, 0.024, radialOffset) * 0.72;

  // --- 1. Khuôn ngực mềm mại (blended Gaussian/cosine lobes, KHÔNG phải 2 khối cầu rời) ---
  const bustZone = smoothstep(lm.underbustY - 0.055, lm.underbustY + 0.01, y) *
    (1 - smoothstep(lm.shoulderY - 0.02, lm.neckBaseY, y));
  if (bustZone > 0.001 && cosT > 0.02) {
    const spread = lm.bustSpreadAngle;
    const dL = angleDiff(theta, spread);
    const dR = angleDiff(theta, -spread);
    const sigmaAng = lerp(0.37, 0.45, params.bustSize);

    // Dáng giọt nước tự nhiên: nửa trên thoai thoải, nửa dưới đầy đặn theo bustLift
    const dy = y - lm.bustApexY;
    const sigmaUp = lerp(0.072, 0.064, params.bustLift);
    const sigmaDown = lerp(0.05, 0.044, params.bustLift);
    const vProfile = dy >= 0 ? gauss(dy, 0, sigmaUp) : gauss(dy, 0, sigmaDown);

    const lobeL = Math.exp(-0.5 * (dL / sigmaAng) ** 2);
    const lobeR = Math.exp(-0.5 * (dR / sigmaAng) ** 2);
    // Phối hợp 2 bầu ngực + nền ức êm để chuyển tiếp liên tục vào lồng ngực
    const twinLobe = Math.max(lobeL, lobeR) * 0.88 + (lobeL + lobeR) * 0.14;
    const cleavageBridge = Math.exp(-0.5 * (angleDiff(theta, 0) / 0.19) ** 2);
    const proj = lm.bustForwardProj * vProfile * bustZone *
      (twinLobe - cleavageBridge * (0.28 + 0.16 * params.bustSize) * reliefDamp);

    // Đẩy hướng chếch nhẹ ra ngoài cho dáng tự nhiên
    const fwdFactor = smoothstep(0.08, 0.72, cosT);
    const latSign = sinT >= 0 ? 1 : -1;
    const latPush = proj * 0.22 * (1 - cleavageBridge) * latSign * Math.abs(sinT);
    // Trọng lực nhẹ xuống dưới khi bustLift thấp
    const droopY = -proj * lerp(0.22, 0.04, params.bustLift) * smoothstep(0.01, -0.05, dy);

    z += Math.max(0, proj * fwdFactor);
    x += latPush;
    vy += droopY;
  }

  // --- 2. Mông nở & khe mông nhẹ phía sau ---
  const gluteZone = smoothstep(lm.pelvisBottomY - 0.01, lm.crotchY + 0.015, y) *
    (1 - smoothstep(lm.highHipY + 0.01, lm.waistY + 0.02, y));
  if (gluteZone > 0.001 && cosT < -0.05) {
    const spreadG = 0.42;
    const dGL = angleDiff(theta, Math.PI - spreadG);
    const dGR = angleDiff(theta, Math.PI + spreadG);
    const dyG = y - lm.gluteApexY;
    const vG = dyG >= 0 ? gauss(dyG, 0, 0.072) : gauss(dyG, 0, 0.062);

    const gL = Math.exp(-0.5 * (dGL / 0.46) ** 2);
    const gR = Math.exp(-0.5 * (dGR / 0.46) ** 2);
    const twinG = Math.max(gL, gR) * 0.85 + (gL + gR) * 0.16;
    const cleft = Math.exp(-0.5 * (angleDiff(theta, Math.PI) / 0.12) ** 2);

    const gProj = lm.gluteBackProj * vG * gluteZone *
      (twinG - cleft * 0.22 * reliefDamp);
    const backFactor = smoothstep(-0.08, -0.7, cosT);
    z -= Math.max(0, gProj * backFactor);
  }

  // --- 3. Xương quai xanh & hõm ức nhẹ ---
  const clavY = lm.neckBaseY - 0.018;
  const clavV = gauss(y, clavY, 0.014);
  if (clavV > 0.01 && cosT > 0.1) {
    const dAbs = Math.abs(angleDiff(theta, 0));
    const ridge = gauss(dAbs, 0.72, 0.36) * clavV * 0.005 * reliefDamp;
    const hollow = gauss(dAbs, 0, 0.16) * gauss(y, lm.neckBaseY - 0.012, 0.016) * 0.0055 * reliefDamp;
    z += ridge - hollow;
  }

  // --- 4. Rãnh lưng & thắt lưng sau tinh tế ---
  if (cosT < -0.5) {
    const spineZone = smoothstep(lm.highHipY, lm.waistY + 0.02, y) *
      (1 - smoothstep(lm.shoulderY - 0.02, lm.neckBaseY, y));
    const dBack = Math.abs(angleDiff(theta, Math.PI));
    const groove = gauss(dBack, 0, 0.14) * spineZone * 0.006 * reliefDamp;
    z += groove;
    // Bả vai nhẹ phía trên lưng
    const scap = gauss(dBack, 0.56, 0.26) * gauss(y, lm.armpitY - 0.01, 0.055) * 0.0055 * reliefDamp;
    z -= scap;
  }

  // --- 5. Bụng dưới rất mềm mại (áp dụng mọi lớp để KHÔNG bao giờ xuyên thấu) + rốn khẽ lõm (chỉ lớp da) ---
  if (cosT > 0.5) {
    const lowerBelly = gauss(y, lerp(lm.hipApexY, lm.navelY, 0.45), 0.055) *
      gauss(angleDiff(theta, 0), 0, 0.42) * (0.004 + params.weight * 0.011);
    z += lowerBelly;
    if (radialOffset < 0.005) {
      const navel = gauss(y, lm.navelY, 0.012) * gauss(angleDiff(theta, 0), 0, 0.08) * 0.0038;
      z -= navel;
    }
  }

  // --- 6. Rãnh hông/đáy mềm dưới bụng khi nối đùi ---
  if (y < lm.crotchY + 0.025) {
    const tLow = smoothstep(lm.crotchY + 0.025, lm.pelvisBottomY, y);
    const frontBackClose = Math.pow(Math.abs(cosT), 1.4);
    z = lerp(z, sec.cz, tLow * 0.18 * frontBackClose);
  }

  // --- 7. Cộng radialOffset dọc theo hướng xuyên tâm từ trục cột sống ---
  if (radialOffset !== 0) {
    const dx = x - sec.cx;
    const dz = z - sec.cz;
    const len = Math.hypot(dx, dz) || 1;
    x += (dx / len) * radialOffset;
    z += (dz / len) * radialOffset;
  }

  out[0] = x;
  out[1] = vy;
  out[2] = z;
  return out;
}

export function sampleTorsoPoint(
  u: number,
  v: number,
  params: BodyParams,
  lm: BodyLandmarks,
  radialOffset = 0,
  out: [number, number, number] = [0, 0, 0]
): [number, number, number] {
  return sampleTorsoAtY(u, torsoVToY(v, lm), params, lm, radialOffset, out);
}

/**
 * Lấy điểm trên bề mặt đầu & khuôn mặt bán tả thực.
 * v ∈ [0, 1] từ dưới cằm (0) lên đỉnh đầu (1).
 * u ∈ [0, 1], seam ở sau gáy (θ = π).
 */
export function sampleHeadPoint(
  u: number,
  v: number,
  params: BodyParams,
  lm: BodyLandmarks,
  radialOffset = 0,
  out: [number, number, number] = [0, 0, 0]
): [number, number, number] {
  const theta = Math.PI + u * Math.PI * 2;
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);

  // phi: -π/2 (dưới cằm) -> +π/2 (đỉnh đầu)
  const phi = lerp(-Math.PI * 0.5, Math.PI * 0.5, clamp(v, 0, 1));
  const cosP = Math.cos(phi);
  const sinP = Math.sin(phi);

  const halfH = lm.headH * 0.52;
  const centerY = lm.chinY + halfH * 0.96;

  // Chiều rộng sọ & khuôn mặt trái xoan
  const faceW = (0.072 + params.weight * 0.006) * (0.95 + (lm.totalH / 1.68) * 0.05);
  const faceDepth = 0.092 + params.weight * 0.005;

  // Thon dần ở cằm & mở rộng nhẹ ở thái dương/sau sọ
  const jawTaper = smoothstep(-0.98, 0.12, sinP);
  const craniumBack = cosT < 0 ? 1 + smoothstep(-0.1, 0.5, sinP) * 0.13 * Math.abs(cosT) : 1;
  const rxBase = faceW * lerp(0.56, 1.0, Math.pow(jawTaper, 0.55));
  const rzBase = faceDepth * lerp(0.76, 1.02, jawTaper) * craniumBack;

  let x = sinT * cosP * rxBase;
  let y = centerY + sinP * halfH;
  let z = cosT * cosP * rzBase + 0.008;

  // Hộp sọ sau hơi tròn thấp
  if (cosT < 0 && sinP < -0.15) {
    const tuck = smoothstep(-0.15, -0.82, sinP) * Math.abs(cosT);
    z += tuck * 0.018;
    y += tuck * 0.006;
  }

  // --- Tinh chỉnh ngũ quan (mặt trước) ---
  if (cosT > -0.1 && radialOffset < 0.008) {
    const dFront = angleDiff(theta, 0);
    const ad = Math.abs(dFront);
    const faceMask = smoothstep(-0.1, 0.45, cosT);

    // 1. Cằm V-line mềm mại
    const chinPush = gauss(y, lm.chinY + 0.012, 0.018) * gauss(ad, 0, 0.24) * 0.012;
    z += chinPush * faceMask;

    // 2. Xương hàm thon hai bên
    const jawPinch = gauss(y, lm.chinY + 0.048, 0.028) * gauss(ad, 0.72, 0.26) * 0.0055;
    x *= 1 - jawPinch * 6;

    // 3. Gò má cao thanh tú
    const cheek = gauss(y, lm.eyeY - 0.026, 0.022) * gauss(ad, 0.56, 0.24) * 0.0072;
    z += cheek * faceMask;
    x += (sinT >= 0 ? 1 : -1) * cheek * 0.45;

    // 4. Hốc mắt dịu nhẹ
    const eyeSocket =
      (gauss(dFront, 0.35, 0.145) + gauss(dFront, -0.35, 0.145)) *
      gauss(y, lm.eyeY, 0.0135) *
      0.0085;
    z -= eyeSocket * faceMask;

    // 5. Gờ chân mày nhẹ
    const browRidge =
      (gauss(dFront, 0.36, 0.17) + gauss(dFront, -0.36, 0.17)) *
      gauss(y, lm.eyeY + 0.019, 0.008) *
      0.0038;
    z += browRidge * faceMask;

    // 6. Sống mũi & đầu mũi cao thanh thoát
    const noseBridge =
      gauss(y, lerp(lm.noseTipY + 0.008, lm.eyeY + 0.002, 0.5), 0.02) *
      gauss(ad, 0, 0.085) *
      0.0125;
    const noseTip = gauss(y, lm.noseTipY, 0.009) * gauss(ad, 0, 0.075) * 0.014;
    const nostril =
      (gauss(dFront, 0.115, 0.045) + gauss(dFront, -0.115, 0.045)) *
      gauss(y, lm.noseTipY - 0.004, 0.0065) *
      0.0045;
    z += (noseBridge + noseTip + nostril) * faceMask;
    y += noseTip * 0.08;

    // 7. Nhân trung nhẹ
    const philtrum =
      gauss(y, lerp(lm.mouthY + 0.008, lm.noseTipY - 0.008, 0.5), 0.007) *
      gauss(ad, 0, 0.045) *
      0.0022;
    z -= philtrum * faceMask;

    // 8. Đôi môi cong tự nhiên (môi trên cung Cupid, môi dưới đầy)
    const upperLip =
      gauss(y, lm.mouthY + 0.0045, 0.0052) *
      gauss(ad, 0, 0.205) *
      (0.0062 - gauss(ad, 0, 0.04) * 0.0012);
    const lipLine =
      gauss(y, lm.mouthY - 0.0005, 0.0022) * gauss(ad, 0, 0.22) * 0.0038;
    const lowerLip =
      gauss(y, lm.mouthY - 0.0062, 0.006) * gauss(ad, 0, 0.185) * 0.0072;
    z += (upperLip + lowerLip - lipLine) * faceMask;
  }

  // Tai ẩn gọn gàng bên hông (hoặc dựng riêng để rõ nét)
  if (radialOffset !== 0) {
    const dx = x;
    const dy = y - centerY;
    const dz = z - 0.008;
    const len = Math.hypot(dx, dy, dz) || 1;
    x += (dx / len) * radialOffset;
    y += (dy / len) * radialOffset;
    z += (dz / len) * radialOffset;
  }

  out[0] = x;
  out[1] = y;
  out[2] = z;
  return out;
}

/**
 * Trục tâm của cánh tay (t ∈ [0, 1] từ sâu trong khớp vai -> cổ tay).
 * Tư thế A-pose duyên dáng hơi nghiêng xuống ~14° và hơi đưa nhẹ về trước.
 */
export function sampleArmAxis(
  side: 1 | -1,
  t: number,
  lm: BodyLandmarks
): { p: [number, number, number]; dir: [number, number, number]; radius: number } {
  const sX = side * (lm.shoulderHalfW - 0.012);
  const sY = lm.shoulderJointY;
  const sZ = lm.shoulderJointZ;

  // Khớp khuỷu hơi cong tự nhiên
  const eX = side * (lm.shoulderHalfW + lm.upperArmLen * 0.245);
  const eY = sY - lm.upperArmLen * 0.968;
  const eZ = sZ - 0.022;

  // Cổ tay hơi đưa ra trước và nhẹ hướng vào thân
  const wX = side * (lm.shoulderHalfW + lm.upperArmLen * 0.245 + lm.forearmLen * 0.255);
  const wY = eY - lm.forearmLen * 0.955;
  const wZ = eZ + 0.056;

  // Đáy sâu vào vai để tránh hở khớp ở bất kỳ slider vai nào
  const startX = sX - side * 0.036;
  const startY = sY + 0.006;
  const startZ = sZ;

  let x: number;
  let y: number;
  let z: number;
  if (t <= 0.1) {
    const k = t / 0.1;
    x = lerp(startX, sX, k);
    y = lerp(startY, sY, k);
    z = lerp(startZ, sZ, k);
  } else if (t <= 0.56) {
    const k = (t - 0.1) / 0.46;
    x = lerp(sX, eX, k);
    y = lerp(sY, eY, k);
    z = lerp(sZ, eZ, k);
  } else {
    const k = (t - 0.56) / 0.44;
    x = lerp(eX, wX, k);
    y = lerp(eY, wY, k);
    z = lerp(eZ, wZ, k);
  }

  // Tiếp tuyến dọc cánh tay
  const dx = t <= 0.56 ? eX - sX : wX - eX;
  const dy = t <= 0.56 ? eY - sY : wY - eY;
  const dz = t <= 0.56 ? eZ - sZ : wZ - eZ;
  const dLen = Math.hypot(dx, dy, dz) || 1;

  // Bán kính giải phẫu: cơ delta -> bắp tay -> khuỷu -> cẳng tay -> cổ tay thon
  const rBase = lm.armBaseR;
  const rPts: [number, number][] = [
    [0.0, rBase * 1.18],
    [0.09, rBase * 1.3],
    [0.2, rBase * 1.06],
    [0.42, rBase * 0.96],
    [0.56, rBase * 0.85],
    [0.67, rBase * 0.9],
    [0.84, rBase * 0.68],
    [1.0, rBase * 0.57],
  ];
  const radius = evalCurve(t, rPts);

  return {
    p: [x, y, z],
    dir: [dx / dLen, dy / dLen, dz / dLen],
    radius,
  };
}

/**
 * Lấy điểm bề mặt cánh tay (dùng chung cho cả da và tay áo -> zero clipping).
 */
export function sampleArmPoint(
  side: 1 | -1,
  u: number,
  t: number,
  lm: BodyLandmarks,
  radialOffset = 0,
  out: [number, number, number] = [0, 0, 0]
): [number, number, number] {
  const { p, dir, radius } = sampleArmAxis(side, t, lm);
  // Frame ổn định quanh trục cánh tay
  const ref: [number, number, number] = [0, 0, 1];
  // n1 = normalize(ref × dir)
  let n1x = ref[1] * dir[2] - ref[2] * dir[1];
  let n1y = ref[2] * dir[0] - ref[0] * dir[2];
  let n1z = ref[0] * dir[1] - ref[1] * dir[0];
  const n1L = Math.hypot(n1x, n1y, n1z) || 1;
  n1x /= n1L;
  n1y /= n1L;
  n1z /= n1L;
  // n2 = dir × n1
  const n2x = dir[1] * n1z - dir[2] * n1y;
  const n2y = dir[2] * n1x - dir[0] * n1z;
  const n2z = dir[0] * n1y - dir[1] * n1x;

  const theta = u * Math.PI * 2;
  const c = Math.cos(theta);
  const s = Math.sin(theta);

  // Tiết diện hơi bầu dục tự nhiên
  const r = radius + radialOffset;
  const rx = r * 1.04;
  const rz = r * 0.96;

  out[0] = p[0] + n1x * c * rx + n2x * s * rz;
  out[1] = p[1] + n1y * c * rx + n2y * s * rz;
  out[2] = p[2] + n1z * c * rx + n2z * s * rz;
  return out;
}

/**
 * Lấy điểm tâm khớp chân (t ∈ [0, 1] từ sâu trong hông -> mắt cá chân).
 */
export function sampleLegAxis(
  side: 1 | -1,
  t: number,
  params: BodyParams,
  lm: BodyLandmarks
): { cx: number; y: number; cz: number; rx: number; rzF: number; rzB: number; innerPinch: number } {
  const yStart = lm.hipApexY - 0.015;
  const yEnd = lm.ankleY;
  const y = lerp(yStart, yEnd, clamp(t, 0, 1));

  // Dáng đứng thanh lịch: đùi trên hơi tách, đầu gối & mắt cá gần nhau tự nhiên
  const topX = side * lm.hipSocketX;
  const kneeX = side * lerp(0.056, 0.072, params.thighs * 0.4 + params.weight * 0.3);
  const ankleX = side * 0.052;

  const tKnee = (yStart - lm.kneeY) / (yStart - yEnd || 1e-6);
  const tCalf = (yStart - lm.calfY) / (yStart - yEnd || 1e-6);

  const cx = evalCurve(t, [
    [0.0, topX * 0.9],
    [0.14, topX],
    [tKnee, kneeX],
    [tCalf, lerp(kneeX, ankleX, 0.46)],
    [1.0, ankleX],
  ]);

  const cz = evalCurve(t, [
    [0.0, -0.012],
    [0.2, 0.008],
    [tKnee, 0.012],
    [tCalf, -0.008],
    [1.0, -0.004],
  ]);

  const rThigh = lm.thighBaseR;
  const rKnee = lerp(0.044, 0.056, params.thighs * 0.4 + params.weight * 0.6);
  const rCalf = lerp(0.048, 0.064, params.thighs * 0.38 + params.weight * 0.62);
  const rAnkle = lerp(0.029, 0.036, params.weight * 0.7 + params.thighs * 0.3);

  const rx = evalCurve(t, [
    [0.0, rThigh * 1.06],
    [0.12, rThigh * 1.08],
    [0.28, rThigh * 0.94],
    [tKnee - 0.06, rKnee * 1.06],
    [tKnee, rKnee * 0.98],
    [tCalf, rCalf * 0.98],
    [0.84, rAnkle * 1.24],
    [1.0, rAnkle * 0.96],
  ]);

  const rzF = evalCurve(t, [
    [0.0, rThigh * 0.94],
    [0.14, rThigh * 1.02],
    [0.32, rThigh * 0.9],
    [tKnee, rKnee * 1.04],
    [tCalf, rCalf * 0.88],
    [0.84, rAnkle * 1.15],
    [1.0, rAnkle * 1.08],
  ]);

  const rzB = evalCurve(t, [
    [0.0, rThigh * 1.04],
    [0.14, rThigh * 1.1],
    [0.32, rThigh * 0.96],
    [tKnee, rKnee * 0.98],
    [tCalf, rCalf * 1.16],
    [0.84, rAnkle * 1.28],
    [1.0, rAnkle * 1.14],
  ]);

  // Giữ khe hở tinh tế giữa hai đùi trong tránh chồng lấn (z-fighting)
  const innerPinch = smoothstep(0.06, 0.25, t) * (1 - smoothstep(0.32, 0.56, t)) * 0.008;

  return { cx, y, cz, rx, rzF, rzB, innerPinch };
}

/**
 * Lấy điểm bề mặt chân (t ∈ [0, 1] từ hông xuống mắt cá chân).
 * Dùng chung cho da chân, quần âu, quần short -> zero clipping.
 */
export function sampleLegPoint(
  side: 1 | -1,
  u: number,
  t: number,
  params: BodyParams,
  lm: BodyLandmarks,
  radialOffset = 0,
  out: [number, number, number] = [0, 0, 0]
): [number, number, number] {
  const { cx, y, cz, rx, rzF, rzB, innerPinch } = sampleLegAxis(side, t, params, lm);
  const theta = Math.PI + u * Math.PI * 2;
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);

  const rz = cosT >= 0 ? rzF : rzB;
  const dx0 = sinT * (rx + radialOffset);
  const dz0 = cosT * (rz + radialOffset);

  let x = cx + dx0;
  // Cắt phẳng cực nhẹ phía đùi trong nếu quá sát x=0 để hai chân không giao cắt nhau
  if (radialOffset < 0.004) {
    const isInner = (side === 1 && sinT < -0.1) || (side === -1 && sinT > 0.1);
    if (isInner) {
      x += side * innerPinch * Math.abs(sinT);
    }
    const minSep = 0.0025;
    if (side === 1 && x < minSep) x = lerp(x, minSep, 0.85);
    if (side === -1 && x > -minSep) x = lerp(x, -minSep, 0.85);
  }

  out[0] = x;
  out[1] = y;
  out[2] = cz + dz0;
  return out;
}

/**
 * Lấy bán kính xấp xỉ váy/đầm xoè mượt mà từ eo hoặc hông xuống gấu váy.
 * Đảm bảo luôn bao ngoài hoàn toàn cả 2 chân và mông.
 */
export function sampleSkirtPoint(
  u: number,
  y: number,
  params: BodyParams,
  lm: BodyLandmarks,
  radialOffset: number,
  flareAmount: number,
  pleatCount = 0,
  pleatDepth = 0,
  out: [number, number, number] = [0, 0, 0]
): [number, number, number] {
  const theta = Math.PI + u * Math.PI * 2;
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);

  if (y >= lm.hipApexY - 0.02) {
    sampleTorsoAtY(u, y, params, lm, radialOffset, out);
    // Mở thêm nếp ly nhẹ nếu là váy xếp ly chữ A gần eo
    if (pleatCount > 0 && pleatDepth > 0) {
      const topFade = smoothstep(lm.waistY + 0.02, lm.hipApexY - 0.02, y);
      const wave = Math.sin(theta * pleatCount) * pleatDepth * topFade * 0.3;
      out[0] += sinT * wave;
      out[2] += cosT * wave;
    }
    return out;
  }

  // Bên dưới hông: nội suy từ hình dáng hông xuống váy xoè bao toàn bộ đôi chân
  const hipPt: [number, number, number] = [0, 0, 0];
  sampleTorsoAtY(u, lm.hipApexY, params, lm, radialOffset, hipPt);

  const drop = lm.hipApexY - y;
  const dropNorm = clamp(drop / Math.max(0.25, lm.hipApexY), 0, 1);

  // Độ rộng tối thiểu để hai bắp đùi/bắp chân không bao giờ chọc qua gấu váy
  const legMaxR = lm.hipSocketX + lm.thighBaseR * 1.12 + radialOffset + 0.014;
  const rxTarget = Math.max(hipPt[0] === 0 ? 0.14 : lm.hipHalfW + radialOffset, legMaxR) + flareAmount * dropNorm;
  const rzTarget = Math.max(lm.hipHalfW * 0.68 + radialOffset, lm.thighBaseR * 1.15 + radialOffset) + flareAmount * dropNorm * 0.92;

  const hipSec = sampleTorsoSection(lm.hipApexY, params, lm);
  const cz = lerp(hipSec.cz, 0.0, smoothstep(0, 0.45, drop));

  const targetX = sinT * rxTarget;
  const targetZ = cz + cosT * rzTarget;

  const blend = smoothstep(0, 0.14, drop);
  let x = lerp(hipPt[0], targetX, blend);
  let z = lerp(hipPt[2], targetZ, blend);

  if (pleatCount > 0 && pleatDepth > 0) {
    const pleatGrow = smoothstep(0.0, 0.55, dropNorm + 0.25);
    const wave = Math.sin(theta * pleatCount) * pleatDepth * pleatGrow;
    // Nếp ly hơi sắc cạnh kiểu váy xếp ly thật (pha thêm sóng bậc 3 nhẹ)
    const crispWave = wave + Math.sin(theta * pleatCount * 3) * pleatDepth * 0.16 * pleatGrow;
    x += sinT * crispWave;
    z += cosT * crispWave;
  }

  out[0] = x;
  out[1] = y;
  out[2] = z;
  return out;
}

/** Tính chu vi ước tính một lát cắt ngang torso tại cao độ y (bằng tích phân dây cung) */
function measureCircumferenceCm(
  y: number,
  params: BodyParams,
  lm: BodyLandmarks
): number {
  const N = 64;
  let perim = 0;
  const p0: [number, number, number] = [0, 0, 0];
  const p1: [number, number, number] = [0, 0, 0];
  sampleTorsoAtY(0, y, params, lm, 0, p0);
  for (let i = 1; i <= N; i++) {
    sampleTorsoAtY(i / N, y, params, lm, 0, p1);
    perim += Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
    p0[0] = p1[0];
    p0[1] = p1[1];
    p0[2] = p1[2];
  }
  return Math.round(perim * 100);
}

/** Tính nhanh bộ số đo trực tiếp hiển thị trên badge góc trên bên trái */
export function computeMeasurements(
  params: BodyParams,
  lm: BodyLandmarks
): AvatarMeasurements {
  const bustCm = measureCircumferenceCm(lm.bustApexY, params, lm);
  const waistCm = measureCircumferenceCm(lm.waistY, params, lm);
  const hipCm = measureCircumferenceCm(lm.hipApexY, params, lm);
  return {
    heightCm: Math.round(params.height),
    bustCm,
    waistCm,
    hipCm,
  };
}
