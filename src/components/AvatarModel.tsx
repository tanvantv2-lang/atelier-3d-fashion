import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { AvatarModelProps, SKIN_PRESETS, getShoeHeelHeight } from '../types/avatar';
import { computeLandmarks } from '../three/bodyMath';
import {
  ARM_RADIAL,
  ARM_VERTICAL,
  HEAD_RADIAL,
  HEAD_VERTICAL,
  LEG_RADIAL,
  LEG_VERTICAL,
  TORSO_RADIAL,
  TORSO_VERTICAL,
  buildEarGeometry,
  buildFootGeometry,
  buildHandGeometry,
  createGridGeometry,
  updateArmGeometry,
  updateHeadGeometry,
  updateLegGeometry,
  updateTorsoGeometry,
} from '../three/bodyGeometry';
import {
  buildBasewearGeometry,
  buildBottomGeometry,
  buildDressGeometry,
  buildShoeGeometries,
  buildTopGeometry,
} from '../three/garmentGeometry';
import { buildHairGeometries } from '../three/hairGeometry';
import {
  buildEarringsGeometries,
  buildMiniBagGeometries,
  buildNecklaceGeometries,
  buildSunglassesGeometries,
} from '../three/accessoryGeometry';
import {
  applyFabricToMaterial,
  getHairTextures,
  getIrisTexture,
  getSkinTextures,
  resolveSkinColor,
} from '../three/materials';

/**
 * AvatarModel.tsx — Cầu nối hiển thị nhân vật 3D tuân thủ nghiêm ngặt interface AvatarModelProps.
 * Seam thay thế tương lai: để nâng cấp lên mô hình .glb/.vrm có morph targets,
 * chỉ cần thay thế nội dung component này mà KHÔNG phải chỉnh sửa UI hay Zustand store.
 */
export function AvatarModel({ bodyParams, equipped, appearances }: AvatarModelProps) {
  const heelHeight = getShoeHeelHeight(equipped.shoes);
  // Sneaker phẳng: bàn chân không dốc xuống mà chỉ nâng độ cao theo đế
  const footArchDrop =
    equipped.shoes === 'stiletto'
      ? heelHeight - 0.008
      : equipped.shoes === 'ankle-boot'
      ? Math.max(0, heelHeight - 0.016)
      : 0;

  const lm = useMemo(
    () => computeLandmarks(bodyParams, heelHeight),
    [bodyParams, heelHeight]
  );

  // --- Geometry cố định của cơ thể (cập nhật in-place để đạt 60fps không nhấp nháy) ---
  const bodyGeos = useMemo(() => {
    return {
      torso: createGridGeometry(TORSO_RADIAL, TORSO_VERTICAL, false),
      head: createGridGeometry(HEAD_RADIAL, HEAD_VERTICAL, false),
      armL: createGridGeometry(ARM_RADIAL, ARM_VERTICAL, false),
      armR: createGridGeometry(ARM_RADIAL, ARM_VERTICAL, false),
      legL: createGridGeometry(LEG_RADIAL, LEG_VERTICAL, true),
      legR: createGridGeometry(LEG_RADIAL, LEG_VERTICAL, true),
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(bodyGeos).forEach((g) => g.dispose());
    };
  }, [bodyGeos]);

  // Cập nhật vertex buffer tại chỗ mỗi khi slider kéo
  useEffect(() => {
    updateTorsoGeometry(bodyGeos.torso, bodyParams, lm, 0);
    updateHeadGeometry(bodyGeos.head, bodyParams, lm);
    updateArmGeometry(bodyGeos.armL, 1, lm, 0);
    updateArmGeometry(bodyGeos.armR, -1, lm, 0);
    updateLegGeometry(bodyGeos.legL, 1, bodyParams, lm, 0);
    updateLegGeometry(bodyGeos.legR, -1, bodyParams, lm, 0);
  }, [bodyGeos, bodyParams, lm]);

  // Tay, chân, tai tái dựng nhẹ theo landmark (rất nhẹ, <0.5ms)
  const handLGeo = useMemo(() => buildHandGeometry(1, lm), [lm]);
  const handRGeo = useMemo(() => buildHandGeometry(-1, lm), [lm]);
  const earLGeo = useMemo(() => buildEarGeometry(1, lm), [lm]);
  const earRGeo = useMemo(() => buildEarGeometry(-1, lm), [lm]);
  const footLm = useMemo(
    () => (footArchDrop === lm.heelHeight ? lm : { ...lm, heelHeight: footArchDrop }),
    [lm, footArchDrop]
  );
  const footLGeo = useMemo(() => buildFootGeometry(1, bodyParams, footLm), [bodyParams, footLm]);
  const footRGeo = useMemo(() => buildFootGeometry(-1, bodyParams, footLm), [bodyParams, footLm]);

  useEffect(() => {
    return () => {
      handLGeo.dispose();
      handRGeo.dispose();
      earLGeo.dispose();
      earRGeo.dispose();
      footLGeo.dispose();
      footRGeo.dispose();
    };
  }, [handLGeo, handRGeo, earLGeo, earRGeo, footLGeo, footRGeo]);

  // --- Geometry trang phục (luôn khớp đồng bộ bodyMath + offset đơn điệu) ---
  const basewearGeo = useMemo(() => buildBasewearGeometry(bodyParams, lm), [bodyParams, lm]);
  const topGeo = useMemo(
    () => (equipped.top ? buildTopGeometry(equipped.top, bodyParams, lm) : null),
    [equipped.top, bodyParams, lm]
  );
  const bottomGeo = useMemo(
    () => (equipped.bottom ? buildBottomGeometry(equipped.bottom, bodyParams, lm) : null),
    [equipped.bottom, bodyParams, lm]
  );
  const dressGeo = useMemo(
    () => (equipped.dress ? buildDressGeometry(equipped.dress, bodyParams, lm) : null),
    [equipped.dress, bodyParams, lm]
  );
  const shoeL = useMemo(
    () => (equipped.shoes ? buildShoeGeometries(equipped.shoes, 1, bodyParams, lm) : null),
    [equipped.shoes, bodyParams, lm]
  );
  const shoeR = useMemo(
    () => (equipped.shoes ? buildShoeGeometries(equipped.shoes, -1, bodyParams, lm) : null),
    [equipped.shoes, bodyParams, lm]
  );

  // --- Hair ---
  const hairBundle = useMemo(
    () => buildHairGeometries(equipped.hair, bodyParams, lm),
    [equipped.hair, bodyParams, lm]
  );

  // --- Accessories ---
  const hasNecklace = equipped.accessories.includes('necklace');
  const hasEarrings = equipped.accessories.includes('earrings');
  const hasSunglasses = equipped.accessories.includes('sunglasses');
  const hasMiniBag = equipped.accessories.includes('mini-bag');

  const necklaceGeo = useMemo(
    () => (hasNecklace ? buildNecklaceGeometries(bodyParams, lm) : null),
    [hasNecklace, bodyParams, lm]
  );
  const earringsGeo = useMemo(
    () => (hasEarrings ? buildEarringsGeometries(lm) : null),
    [hasEarrings, lm]
  );
  const sunglassesGeo = useMemo(
    () => (hasSunglasses ? buildSunglassesGeometries(lm) : null),
    [hasSunglasses, lm]
  );
  const miniBagGeo = useMemo(
    () => (hasMiniBag ? buildMiniBagGeometries(lm) : null),
    [hasMiniBag, lm]
  );

  // Cleanup dynamic geometries when swapped
  useEffect(() => () => basewearGeo.dispose(), [basewearGeo]);
  useEffect(() => () => topGeo?.dispose(), [topGeo]);
  useEffect(() => () => bottomGeo?.dispose(), [bottomGeo]);
  useEffect(() => () => dressGeo?.dispose(), [dressGeo]);
  useEffect(() => () => { shoeL?.upper.dispose(); shoeL?.sole.dispose(); }, [shoeL]);
  useEffect(() => () => { shoeR?.upper.dispose(); shoeR?.sole.dispose(); }, [shoeR]);
  useEffect(() => () => {
    hairBundle.strands.dispose();
    hairBundle.scalp.dispose();
    hairBundle.tie?.dispose();
  }, [hairBundle]);
  useEffect(() => () => { necklaceGeo?.chain.dispose(); necklaceGeo?.gem.dispose(); }, [necklaceGeo]);
  useEffect(() => () => { earringsGeo?.metal.dispose(); earringsGeo?.pearl.dispose(); }, [earringsGeo]);
  useEffect(() => () => { sunglassesGeo?.frame.dispose(); sunglassesGeo?.lens.dispose(); }, [sunglassesGeo]);
  useEffect(() => () => { miniBagGeo?.body.dispose(); miniBagGeo?.hardware.dispose(); }, [miniBagGeo]);

  // --- PBR Materials ---
  const skinTex = useMemo(() => getSkinTextures(), []);
  const hairTex = useMemo(() => getHairTextures(), []);
  const irisTex = useMemo(() => getIrisTexture('#4a3525'), []);
  const skinColor = useMemo(
    () => resolveSkinColor(bodyParams.skinPresetId, bodyParams.skinToneShift),
    [bodyParams.skinPresetId, bodyParams.skinToneShift]
  );
  const skinPresetMeta = useMemo(
    () => SKIN_PRESETS.find((p) => p.id === bodyParams.skinPresetId) ?? SKIN_PRESETS[0],
    [bodyParams.skinPresetId]
  );

  // Vật liệu từng slot được cập nhật trực tiếp qua applyFabricToMaterial
  const topMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const bottomMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const dressMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const shoeLMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const shoeRMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const accMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);

  useEffect(() => {
    if (topMatRef.current) {
      applyFabricToMaterial(topMatRef.current, appearances.top.fabric, appearances.top.color);
    }
  }, [appearances.top, equipped.top]);

  useEffect(() => {
    if (bottomMatRef.current) {
      applyFabricToMaterial(bottomMatRef.current, appearances.bottom.fabric, appearances.bottom.color);
    }
  }, [appearances.bottom, equipped.bottom]);

  useEffect(() => {
    if (dressMatRef.current) {
      applyFabricToMaterial(dressMatRef.current, appearances.dress.fabric, appearances.dress.color);
    }
  }, [appearances.dress, equipped.dress]);

  useEffect(() => {
    if (shoeLMatRef.current) {
      applyFabricToMaterial(shoeLMatRef.current, appearances.shoes.fabric, appearances.shoes.color);
    }
    if (shoeRMatRef.current) {
      applyFabricToMaterial(shoeRMatRef.current, appearances.shoes.fabric, appearances.shoes.color);
    }
  }, [appearances.shoes, equipped.shoes]);

  useEffect(() => {
    if (accMatRef.current) {
      applyFabricToMaterial(accMatRef.current, appearances.accessories.fabric, appearances.accessories.color);
    }
  }, [appearances.accessories, equipped.accessories]);

  // Vật liệu da người (ấm mịn, sheen mềm, clearcoat rất nhẹ không bóng nhựa)
  const skinMat = (
    <meshPhysicalMaterial
      color={skinColor}
      roughness={0.56}
      roughnessMap={skinTex.roughnessMap}
      bumpMap={skinTex.bumpMap}
      bumpScale={0.0012}
      metalness={0}
      sheen={0.28}
      sheenRoughness={0.78}
      sheenColor="#f2c4b6"
      clearcoat={0.08}
      clearcoatRoughness={0.68}
    />
  );

  const eyeZ = 0.075;
  const eyeX = 0.029;
  const browColor = useMemo(() => {
    const c = new THREE.Color(equipped.hairColor);
    c.multiplyScalar(0.75);
    return c;
  }, [equipped.hairColor]);

  const rootHairColor = useMemo(() => {
    const c = new THREE.Color(equipped.hairColor);
    c.multiplyScalar(0.62);
    return c;
  }, [equipped.hairColor]);

  return (
    <group name="avatar-root" position={[0, heelHeight, 0]}>
      {/* === 1. CƠ THỂ HỮU CƠ LIỀN KHỐI (LAYER 0) === */}
      <group name="body-skin">
        <mesh geometry={bodyGeos.torso} castShadow receiveShadow>
          {skinMat}
        </mesh>
        <mesh geometry={bodyGeos.head} castShadow receiveShadow>
          {skinMat}
        </mesh>
        <mesh geometry={earLGeo} castShadow receiveShadow>
          {skinMat}
        </mesh>
        <mesh geometry={earRGeo} castShadow receiveShadow>
          {skinMat}
        </mesh>
        <mesh geometry={bodyGeos.armL} castShadow receiveShadow>
          {skinMat}
        </mesh>
        <mesh geometry={bodyGeos.armR} castShadow receiveShadow>
          {skinMat}
        </mesh>
        <mesh geometry={handLGeo} castShadow receiveShadow>
          {skinMat}
        </mesh>
        <mesh geometry={handRGeo} castShadow receiveShadow>
          {skinMat}
        </mesh>
        <mesh geometry={bodyGeos.legL} castShadow receiveShadow>
          {skinMat}
        </mesh>
        <mesh geometry={bodyGeos.legR} castShadow receiveShadow>
          {skinMat}
        </mesh>
        <mesh geometry={footLGeo} castShadow receiveShadow>
          {skinMat}
        </mesh>
        <mesh geometry={footRGeo} castShadow receiveShadow>
          {skinMat}
        </mesh>

        {/* Đôi mắt, giác mạc bóng nhẹ & chân mày thanh tú */}
        {[1, -1].map((side) => (
          <group key={side} position={[side * eyeX, lm.eyeY, eyeZ]}>
            {/* Nhãn cầu */}
            <mesh rotation={[0, Math.PI * -0.5, 0]}>
              <sphereGeometry args={[0.0112, 24, 24]} />
              <meshPhysicalMaterial
                map={irisTex}
                roughness={0.08}
                metalness={0}
                clearcoat={1}
                clearcoatRoughness={0.05}
              />
            </mesh>
            {/* Viền mi trên mảnh tạo hồn cho gương mặt */}
            <mesh position={[0, 0.0045, 0.0055]} rotation={[0.22, side * -0.18, side * 0.14]}>
              <torusGeometry args={[0.0108, 0.0014, 8, 20, Math.PI * 0.92]} />
              <meshStandardMaterial color="#231a18" roughness={0.65} />
            </mesh>
            {/* Chân mày cong tự nhiên */}
            <mesh
              position={[side * 0.002, 0.021, 0.0085]}
              rotation={[0.08, side * -0.22, side * -0.16]}
            >
              <torusGeometry args={[0.022, 0.0022, 8, 20, Math.PI * 0.65]} />
              <meshStandardMaterial color={browColor} roughness={0.82} />
            </mesh>
          </group>
        ))}

        {/* Môi hồng ấm tự nhiên nhẹ nhàng ôm sát contour miệng */}
        <group position={[0, lm.mouthY - 0.001, 0.084]}>
          <mesh position={[0, 0.0032, 0.0045]} rotation={[0.1, 0, 0]} scale={[1.5, 0.45, 0.55]}>
            <sphereGeometry args={[0.012, 20, 14]} />
            <meshPhysicalMaterial
              color={skinPresetMeta.lipHex}
              roughness={0.34}
              clearcoat={0.28}
              clearcoatRoughness={0.38}
              sheen={0.3}
              sheenColor="#f5c4c4"
            />
          </mesh>
          <mesh position={[0, -0.0038, 0.0048]} rotation={[-0.1, 0, 0]} scale={[1.38, 0.52, 0.62]}>
            <sphereGeometry args={[0.012, 20, 14]} />
            <meshPhysicalMaterial
              color={skinPresetMeta.lipHex}
              roughness={0.3}
              clearcoat={0.36}
              clearcoatRoughness={0.32}
            />
          </mesh>
        </group>
      </group>

      {/* === 2. NỘI Y STUDIO MẶC ĐỊNH (LAYER 1 — luôn nằm dưới đồ ngoài & đồ ren/voan) === */}
      <mesh name="layer-basewear" geometry={basewearGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#2c2628"
          roughness={0.82}
          metalness={0}
          sheen={0.45}
          sheenRoughness={0.75}
          sheenColor="#706266"
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* === 3. QUẦN / VÁY (LAYER 2 — +0.0115m) === */}
      {bottomGeo && (
        <mesh name="layer-bottom" geometry={bottomGeo} castShadow receiveShadow>
          <meshPhysicalMaterial ref={bottomMatRef} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* === 4. ÁO (LAYER 2 — +0.0160m) === */}
      {topGeo && (
        <mesh name="layer-top" geometry={topGeo} castShadow receiveShadow>
          <meshPhysicalMaterial ref={topMatRef} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* === 5. ĐẦM LIỀN (LAYER 3 — +0.0225m) === */}
      {dressGeo && (
        <mesh name="layer-dress" geometry={dressGeo} castShadow receiveShadow>
          <meshPhysicalMaterial ref={dressMatRef} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* === 6. GIÀY (tự động nâng theo heelHeight, đế chạm y=0) === */}
      {shoeL && shoeR && (
        <group name="layer-shoes">
          <mesh geometry={shoeL.upper} castShadow receiveShadow>
            <meshPhysicalMaterial ref={shoeLMatRef} side={THREE.DoubleSide} />
          </mesh>
          <mesh geometry={shoeR.upper} castShadow receiveShadow>
            <meshPhysicalMaterial ref={shoeRMatRef} side={THREE.DoubleSide} />
          </mesh>
          <mesh geometry={shoeL.sole} castShadow receiveShadow>
            <meshStandardMaterial
              color={equipped.shoes === 'sneaker' ? '#f2eee8' : '#181416'}
              roughness={equipped.shoes === 'sneaker' ? 0.68 : 0.36}
              metalness={0.05}
            />
          </mesh>
          <mesh geometry={shoeR.sole} castShadow receiveShadow>
            <meshStandardMaterial
              color={equipped.shoes === 'sneaker' ? '#f2eee8' : '#181416'}
              roughness={equipped.shoes === 'sneaker' ? 0.68 : 0.36}
              metalness={0.05}
            />
          </mesh>
        </group>
      )}

      {/* === 7. TÓC NHIỀU LỚP RIBBON === */}
      <group name="layer-hair">
        <mesh geometry={hairBundle.scalp} receiveShadow>
          <meshPhysicalMaterial
            color={rootHairColor}
            roughness={0.78}
            metalness={0}
          />
        </mesh>
        <mesh geometry={hairBundle.strands} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={equipped.hairColor}
            bumpMap={hairTex.bumpMap}
            bumpScale={0.0028}
            roughnessMap={hairTex.roughnessMap}
            roughness={Math.max(0.22, 0.72 - equipped.hairSheen * 0.42)}
            metalness={0.08}
            sheen={0.28 + equipped.hairSheen * 0.62}
            sheenRoughness={0.38}
            sheenColor={equipped.hairColor}
            clearcoat={equipped.hairSheen * 0.46}
            clearcoatRoughness={0.36}
            side={THREE.DoubleSide}
          />
        </mesh>
        {hairBundle.tie && (
          <mesh geometry={hairBundle.tie} castShadow>
            <meshStandardMaterial
              color={equipped.hair === 'low-bun' ? '#cbb079' : '#261e20'}
              metalness={equipped.hair === 'low-bun' ? 0.85 : 0.05}
              roughness={equipped.hair === 'low-bun' ? 0.25 : 0.72}
            />
          </mesh>
        )}
      </group>

      {/* === 8. PHỤ KIỆN (LAYER 4 — +0.0305m+) === */}
      <group name="layer-accessories">
        {necklaceGeo && (
          <group>
            <mesh geometry={necklaceGeo.chain} castShadow>
              <meshStandardMaterial
                color={appearances.accessories.color}
                metalness={0.9}
                roughness={0.2}
              />
            </mesh>
            <mesh geometry={necklaceGeo.gem} castShadow>
              <meshPhysicalMaterial
                color="#d8e9f2"
                roughness={0.06}
                metalness={0.1}
                transmission={0.62}
                thickness={0.015}
                ior={1.65}
              />
            </mesh>
          </group>
        )}

        {earringsGeo && (
          <group>
            <mesh geometry={earringsGeo.metal} castShadow>
              <meshStandardMaterial
                color={appearances.accessories.color}
                metalness={0.9}
                roughness={0.2}
              />
            </mesh>
            <mesh geometry={earringsGeo.pearl} castShadow>
              <meshPhysicalMaterial
                color="#f7f1e8"
                roughness={0.14}
                clearcoat={0.9}
                clearcoatRoughness={0.12}
                sheen={0.4}
                sheenColor="#ffffff"
              />
            </mesh>
          </group>
        )}

        {sunglassesGeo && (
          <group>
            <mesh geometry={sunglassesGeo.frame} castShadow>
              <meshPhysicalMaterial
                color="#1c191a"
                roughness={0.18}
                clearcoat={0.85}
                clearcoatRoughness={0.15}
              />
            </mesh>
            <mesh geometry={sunglassesGeo.lens}>
              <meshPhysicalMaterial
                color="#191b22"
                roughness={0.06}
                metalness={0.45}
                transparent
                opacity={0.78}
                clearcoat={1}
              />
            </mesh>
          </group>
        )}

        {miniBagGeo && (
          <group>
            <mesh geometry={miniBagGeo.body} castShadow receiveShadow>
              <meshPhysicalMaterial ref={accMatRef} side={THREE.DoubleSide} />
            </mesh>
            <mesh geometry={miniBagGeo.hardware} castShadow>
              <meshStandardMaterial
                color="#cbb079"
                metalness={0.88}
                roughness={0.22}
              />
            </mesh>
          </group>
        )}
      </group>
    </group>
  );
}
