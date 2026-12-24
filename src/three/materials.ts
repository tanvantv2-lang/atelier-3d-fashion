import * as THREE from 'three';
import { FabricId, SKIN_PRESETS, SkinPresetId } from '../types/avatar';

/**
 * materials.ts — Trình sinh CanvasTexture PBR hoàn toàn cục bộ (zero external URLs).
 * Tự động tạo và lưu đệm albedo variation, bump, roughness, alphaMap để đảm bảo 60fps.
 */

interface TextureSet {
  map?: THREE.CanvasTexture;
  bumpMap?: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
  alphaMap?: THREE.CanvasTexture;
}

const textureCache = new Map<string, TextureSet>();

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 2,
  repeatY = 2,
  isColor = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** PRNG tất định cho texture mượt không nhấp nháy */
function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 1. Da người bán tả thực (lỗ chân lông siêu mịn + sắc ấm nhẹ) */
export function getSkinTextures(): TextureSet {
  const key = 'skin';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const [bCanvas, bCtx] = makeCanvas(size);
  const [rCanvas, rCtx] = makeCanvas(size);
  const rand = seededRand(101);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#929292'; // roughness ~0.57
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 0.5 + rand() * 1.4;
    const v = Math.floor(118 + rand() * 20);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(x, y, rad, rad);

    const rv = Math.floor(134 + rand() * 28);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, y, rad * 1.8, rad * 1.8);
  }

  // Soft blotches mô phỏng ánh sắc dưới da (micro-roughness variation)
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 34;
    const g = rCtx.createRadialGradient(x, y, 0, x, y, r);
    const tone = rand() > 0.5 ? 'rgba(116,116,116,0.16)' : 'rgba(168,168,168,0.14)';
    g.addColorStop(0, tone);
    g.addColorStop(1, 'rgba(146,146,146,0)');
    rCtx.fillStyle = g;
    rCtx.beginPath();
    rCtx.arc(x, y, r, 0, Math.PI * 2);
    rCtx.fill();
  }

  const set: TextureSet = {
    bumpMap: finalizeTexture(bCanvas, 4, 4, false),
    roughnessMap: finalizeTexture(rCanvas, 3, 3, false),
  };
  textureCache.set(key, set);
  return set;
}

/** Tính màu da sau khi pha sắc độ skinToneShift (-1..1) */
export function resolveSkinColor(
  presetId: SkinPresetId,
  shift: number
): THREE.Color {
  const preset =
    SKIN_PRESETS.find((p) => p.id === presetId) ?? SKIN_PRESETS[0];
  const base = new THREE.Color(preset.hex);
  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);
  const newL = Math.min(0.92, Math.max(0.32, hsl.l + shift * 0.085));
  const newS = Math.min(0.55, Math.max(0.14, hsl.s - shift * 0.04));
  const newH = hsl.h - shift * 0.008;
  return new THREE.Color().setHSL(newH, newS, newL);
}

/** 2. Tóc: dải sợi song song tạo vệt sáng anisotropic tự nhiên */
export function getHairTextures(): TextureSet {
  const key = 'hair';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const [bCanvas, bCtx] = makeCanvas(size);
  const [rCanvas, rCtx] = makeCanvas(size);
  const rand = seededRand(202);

  bCtx.fillStyle = '#7c7c7c';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#707070';
  rCtx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 1) {
    const streak = 95 + Math.sin(x * 0.45) * 26 + (rand() - 0.5) * 44;
    const v = Math.max(25, Math.min(240, Math.round(streak)));
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(x, 0, 1, size);

    const rv = Math.max(55, Math.min(185, Math.round(105 + (rand() - 0.5) * 42)));
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, 0, 1, size);
  }

  const set: TextureSet = {
    bumpMap: finalizeTexture(bCanvas, 2, 1, false),
    roughnessMap: finalizeTexture(rCanvas, 2, 1, false),
  };
  textureCache.set(key, set);
  return set;
}

/** 3. Mống mắt bán tả thực */
export function getIrisTexture(colorHex = '#4b3626'): THREE.CanvasTexture {
  const key = `iris-${colorHex}`;
  if (textureCache.has(key) && textureCache.get(key)!.map) {
    return textureCache.get(key)!.map!;
  }
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#f6f1eb';
  ctx.fillRect(0, 0, size, size);

  // Vòng mống mắt
  const irisR = size * 0.31;
  const grad = ctx.createRadialGradient(cx, cy, irisR * 0.25, cx, cy, irisR);
  grad.addColorStop(0, '#18100c');
  grad.addColorStop(0.32, '#2a1c14');
  grad.addColorStop(0.55, colorHex);
  grad.addColorStop(0.86, '#36261d');
  grad.addColorStop(1, '#1b130f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.fill();

  // Tia vân mống mắt
  const rand = seededRand(303);
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    ctx.strokeStyle =
      rand() > 0.45 ? 'rgba(204,162,118,0.22)' : 'rgba(28,16,12,0.35)';
    ctx.lineWidth = 1 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * irisR * 0.32, Math.sin(a) * irisR * 0.32);
    ctx.lineTo(Math.cos(a) * irisR * 0.9, Math.sin(a) * irisR * 0.9);
    ctx.stroke();
  }
  ctx.restore();

  // Đồng tử
  ctx.fillStyle = '#090809';
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 0.42, 0, Math.PI * 2);
  ctx.fill();

  // Đốm bắt sáng catchlight dịu nhẹ
  ctx.fillStyle = 'rgba(255,252,246,0.92)';
  ctx.beginPath();
  ctx.arc(cx - irisR * 0.3, cy - irisR * 0.28, irisR * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,252,246,0.5)';
  ctx.beginPath();
  ctx.arc(cx + irisR * 0.22, cy + irisR * 0.2, irisR * 0.06, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  textureCache.set(key, { map: tex });
  return tex;
}

/** 4. Texture các loại vải: silk, knit, denim, lace, leather, chiffon */
export function getFabricTextures(fabric: FabricId): TextureSet {
  const key = `fabric-${fabric}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const rand = seededRand(400 + fabric.length * 17);

  if (fabric === 'silk') {
    const [bC, bCtx] = makeCanvas(size);
    const [rC, rCtx] = makeCanvas(size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#404040';
    rCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      const wave = 122 + Math.sin(y * 0.65) * 8 + (rand() - 0.5) * 6;
      bCtx.fillStyle = `rgb(${wave | 0},${wave | 0},${wave | 0})`;
      bCtx.fillRect(0, y, size, 1);
      const rv = 52 + Math.sin(y * 0.3) * 14;
      rCtx.fillStyle = `rgb(${rv | 0},${rv | 0},${rv | 0})`;
      rCtx.fillRect(0, y, size, 1);
    }
    const set = {
      bumpMap: finalizeTexture(bC, 4, 4),
      roughnessMap: finalizeTexture(rC, 3, 3),
    };
    textureCache.set(key, set);
    return set;
  }

  if (fabric === 'knit') {
    const [bC, bCtx] = makeCanvas(size);
    const [rC, rCtx] = makeCanvas(size);
    bCtx.fillStyle = '#707070';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#d4d4d4';
    rCtx.fillRect(0, 0, size, size);

    // Gân dệt kim dọc + mũi V nhỏ
    for (let x = 0; x < size; x += 8) {
      const g = bCtx.createLinearGradient(x, 0, x + 8, 0);
      g.addColorStop(0, '#444');
      g.addColorStop(0.5, '#c4c4c4');
      g.addColorStop(1, '#444');
      bCtx.fillStyle = g;
      bCtx.fillRect(x, 0, 8, size);

      bCtx.strokeStyle = 'rgba(235,235,235,0.4)';
      bCtx.lineWidth = 1.2;
      for (let y = 0; y < size; y += 8) {
        bCtx.beginPath();
        bCtx.moveTo(x + 1, y + 2);
        bCtx.lineTo(x + 4, y + 6);
        bCtx.lineTo(x + 7, y + 2);
        bCtx.stroke();
      }
    }
    const set = {
      bumpMap: finalizeTexture(bC, 6, 6),
      roughnessMap: finalizeTexture(rC, 6, 6),
    };
    textureCache.set(key, set);
    return set;
  }

  if (fabric === 'denim') {
    const [bC, bCtx] = makeCanvas(size);
    const [rC, rCtx] = makeCanvas(size);
    const [mC, mCtx] = makeCanvas(size);

    mCtx.fillStyle = '#e8e8e8';
    mCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#787878';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#dadada';
    rCtx.fillRect(0, 0, size, size);

    // Dệt chéo twill 45 độ
    for (let i = -size; i < size * 2; i += 4) {
      bCtx.strokeStyle = i % 8 === 0 ? '#b6b6b6' : '#585858';
      bCtx.lineWidth = 2;
      bCtx.beginPath();
      bCtx.moveTo(i, 0);
      bCtx.lineTo(i + size, size);
      bCtx.stroke();

      mCtx.strokeStyle =
        i % 8 === 0 ? 'rgba(255,255,255,0.92)' : 'rgba(208,214,222,0.88)';
      mCtx.lineWidth = 2;
      mCtx.beginPath();
      mCtx.moveTo(i, 0);
      mCtx.lineTo(i + size, size);
      mCtx.stroke();
    }

    // Sợi ngang nhạt nhẹ
    for (let y = 0; y < size; y += 6) {
      mCtx.fillStyle = 'rgba(245,245,245,0.18)';
      mCtx.fillRect(0, y, size, 1);
    }

    const set = {
      map: finalizeTexture(mC, 5, 5, true),
      bumpMap: finalizeTexture(bC, 5, 5),
      roughnessMap: finalizeTexture(rC, 5, 5),
    };
    textureCache.set(key, set);
    return set;
  }

  if (fabric === 'lace') {
    const [aC, aCtx] = makeCanvas(size);
    const [bC, bCtx] = makeCanvas(size);
    aCtx.fillStyle = '#000000';
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#303030';
    bCtx.fillRect(0, 0, size, size);

    // Lưới thoi ren
    aCtx.strokeStyle = '#d4d4d4';
    aCtx.lineWidth = 2.6;
    bCtx.strokeStyle = '#bcbcbc';
    bCtx.lineWidth = 2.6;
    const step = 32;
    for (let i = -size; i < size * 2; i += step) {
      aCtx.beginPath();
      aCtx.moveTo(i, 0);
      aCtx.lineTo(i + size, size);
      aCtx.moveTo(i + size, 0);
      aCtx.lineTo(i, size);
      aCtx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(i, 0);
      bCtx.lineTo(i + size, size);
      bCtx.moveTo(i + size, 0);
      bCtx.lineTo(i, size);
      bCtx.stroke();
    }

    // Hoa thêu ren ở tâm mỗi ô
    for (let y = 0; y <= size; y += 64) {
      for (let x = 0; x <= size; x += 64) {
        for (const [ox, oy] of [
          [x, y],
          [x + 32, y + 32],
        ]) {
          // Cánh hoa
          for (let p = 0; p < 6; p++) {
            const ang = (p / 6) * Math.PI * 2;
            const px = ox + Math.cos(ang) * 11;
            const py = oy + Math.sin(ang) * 11;
            aCtx.fillStyle = '#f8f8f8';
            aCtx.beginPath();
            aCtx.arc(px, py, 6.2, 0, Math.PI * 2);
            aCtx.fill();
            bCtx.fillStyle = '#eeeeee';
            bCtx.beginPath();
            bCtx.arc(px, py, 6.2, 0, Math.PI * 2);
            bCtx.fill();
          }
          // Nhụy hoa hở tinh xảo
          aCtx.fillStyle = '#202020';
          aCtx.beginPath();
          aCtx.arc(ox, oy, 4.2, 0, Math.PI * 2);
          aCtx.fill();
          // Vòng chỉ thêu quanh tâm
          aCtx.strokeStyle = '#ffffff';
          aCtx.lineWidth = 2.4;
          aCtx.beginPath();
          aCtx.arc(ox, oy, 6, 0, Math.PI * 2);
          aCtx.stroke();
        }
      }
    }

    const set = {
      alphaMap: finalizeTexture(aC, 5, 5),
      bumpMap: finalizeTexture(bC, 5, 5),
    };
    textureCache.set(key, set);
    return set;
  }

  if (fabric === 'leather') {
    const [bC, bCtx] = makeCanvas(size);
    const [rC, rCtx] = makeCanvas(size);
    bCtx.fillStyle = '#6e6e6e';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#5c5c5c';
    rCtx.fillRect(0, 0, size, size);

    // Vân hạt da pebble
    for (let i = 0; i < 1400; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 2 + rand() * 3.8;
      const g = bCtx.createRadialGradient(x, y, 0.2, x, y, r);
      g.addColorStop(0, '#c8c8c8');
      g.addColorStop(0.7, '#888888');
      g.addColorStop(1, 'rgba(65,65,65,0)');
      bCtx.fillStyle = g;
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();

      const rv = 72 + Math.floor(rand() * 44);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.beginPath();
      rCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
      rCtx.fill();
    }
    const set = {
      bumpMap: finalizeTexture(bC, 4, 4),
      roughnessMap: finalizeTexture(rC, 4, 4),
    };
    textureCache.set(key, set);
    return set;
  }

  // chiffon
  const [bC, bCtx] = makeCanvas(size);
  const [rC, rCtx] = makeCanvas(size);
  bCtx.fillStyle = '#7d7d7d';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#a8a8a8';
  rCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < size; i += 3) {
    bCtx.fillStyle = 'rgba(180,180,180,0.45)';
    bCtx.fillRect(i, 0, 1, size);
    bCtx.fillRect(0, i, size, 1);
  }
  const set = {
    bumpMap: finalizeTexture(bC, 8, 8),
    roughnessMap: finalizeTexture(rC, 6, 6),
  };
  textureCache.set(key, set);
  return set;
}

/** Cấu hình vật liệu MeshPhysicalMaterial chuẩn cho từng loại vải */
export function applyFabricToMaterial(
  mat: THREE.MeshPhysicalMaterial,
  fabric: FabricId,
  colorHex: string
): void {
  const tex = getFabricTextures(fabric);
  mat.color.set(colorHex);
  mat.map = tex.map ?? null;
  mat.bumpMap = tex.bumpMap ?? null;
  mat.roughnessMap = tex.roughnessMap ?? null;
  mat.alphaMap = tex.alphaMap ?? null;
  mat.side = THREE.DoubleSide;

  switch (fabric) {
    case 'silk':
      mat.metalness = 0.08;
      mat.roughness = 0.28;
      mat.bumpScale = 0.0012;
      mat.sheen = 0.92;
      mat.sheenRoughness = 0.3;
      mat.sheenColor.set(colorHex).offsetHSL(0, -0.05, 0.28);
      mat.clearcoat = 0.22;
      mat.clearcoatRoughness = 0.32;
      mat.transparent = false;
      mat.opacity = 1;
      mat.alphaTest = 0;
      mat.depthWrite = true;
      break;
    case 'knit':
      mat.metalness = 0;
      mat.roughness = 0.88;
      mat.bumpScale = 0.0045;
      mat.sheen = 0.52;
      mat.sheenRoughness = 0.82;
      mat.sheenColor.set(colorHex).offsetHSL(0, -0.1, 0.16);
      mat.clearcoat = 0;
      mat.transparent = false;
      mat.opacity = 1;
      mat.alphaTest = 0;
      mat.depthWrite = true;
      break;
    case 'denim':
      mat.metalness = 0;
      mat.roughness = 0.9;
      mat.bumpScale = 0.004;
      mat.sheen = 0.28;
      mat.sheenRoughness = 0.88;
      mat.sheenColor.set('#c9d4e3');
      mat.clearcoat = 0;
      mat.transparent = false;
      mat.opacity = 1;
      mat.alphaTest = 0;
      mat.depthWrite = true;
      break;
    case 'lace':
      mat.metalness = 0;
      mat.roughness = 0.72;
      mat.bumpScale = 0.0038;
      mat.sheen = 0.45;
      mat.sheenRoughness = 0.6;
      mat.sheenColor.set(colorHex).offsetHSL(0, -0.08, 0.2);
      mat.clearcoat = 0;
      mat.transparent = false;
      mat.opacity = 1;
      mat.alphaTest = 0.36;
      mat.depthWrite = true;
      break;
    case 'leather':
      mat.metalness = 0.06;
      mat.roughness = 0.34;
      mat.bumpScale = 0.0026;
      mat.sheen = 0.18;
      mat.sheenRoughness = 0.4;
      mat.sheenColor.set('#ffffff');
      mat.clearcoat = 0.64;
      mat.clearcoatRoughness = 0.24;
      mat.transparent = false;
      mat.opacity = 1;
      mat.alphaTest = 0;
      mat.depthWrite = true;
      break;
    case 'chiffon':
      mat.metalness = 0;
      mat.roughness = 0.66;
      mat.bumpScale = 0.0012;
      mat.sheen = 0.65;
      mat.sheenRoughness = 0.52;
      mat.sheenColor.set(colorHex).offsetHSL(0, -0.08, 0.25);
      mat.clearcoat = 0;
      mat.transparent = true;
      mat.opacity = 0.78;
      mat.alphaTest = 0;
      mat.depthWrite = false;
      break;
  }
  mat.needsUpdate = true;
}

/** Texture sàn studio mịn có grain siêu nhẹ để không nhìn phẳng giả */
export function getStudioFloorTexture(): TextureSet {
  const key = 'studio-floor';
  if (textureCache.has(key)) return textureCache.get(key)!;
  const size = 256;
  const [bC, bCtx] = makeCanvas(size);
  const [rC, rCtx] = makeCanvas(size);
  const rand = seededRand(909);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#787878';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 120 + Math.floor(rand() * 18);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(x, y, 2, 2);
    const rv = 100 + Math.floor(rand() * 44);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, y, 3, 3);
  }
  const set = {
    bumpMap: finalizeTexture(bC, 8, 8),
    roughnessMap: finalizeTexture(rC, 6, 6),
  };
  textureCache.set(key, set);
  return set;
}
