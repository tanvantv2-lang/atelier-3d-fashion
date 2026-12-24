import { create } from 'zustand';
import {
  ACCESSORY_OPTIONS,
  AccessoryId,
  BODY_PRESETS,
  BodyParams,
  BodyPresetId,
  BottomStyleId,
  CameraPresetId,
  ControlTab,
  DRESS_OPTIONS,
  DressStyleId,
  EditableSlot,
  EquippedState,
  FABRIC_COLOR_SWATCHES,
  FABRIC_OPTIONS,
  FabricId,
  HAIR_COLOR_SWATCHES,
  HAIR_OPTIONS,
  HairStyleId,
  ItemAppearance,
  SHOE_OPTIONS,
  ShoeStyleId,
  TOP_OPTIONS,
  TopStyleId,
  BOTTOM_OPTIONS,
} from '../types/avatar';

export const DEFAULT_BODY_PARAMS: BodyParams = {
  height: 168,
  weight: 0.36,
  legRatio: 0.56,
  shoulderWidth: 0.45,
  bustSize: 0.5,
  bustLift: 0.62,
  waist: 0.34,
  hips: 0.52,
  thighs: 0.44,
  arms: 0.38,
  skinPresetId: 'trang-hong',
  skinToneShift: 0,
};

export const DEFAULT_EQUIPPED: EquippedState = {
  hair: 'long-wavy',
  hairColor: '#3a271f',
  hairSheen: 0.68,
  top: 'off-shoulder',
  bottom: 'pleated-skirt',
  dress: null,
  shoes: 'stiletto',
  accessories: ['necklace', 'earrings'],
};

export const DEFAULT_APPEARANCES: Record<EditableSlot, ItemAppearance> = {
  top: { color: '#ece5dc', fabric: 'knit' },
  bottom: { color: '#6e2130', fabric: 'silk' },
  dress: { color: '#222d42', fabric: 'silk' },
  shoes: { color: '#1c1a1d', fabric: 'leather' },
  accessories: { color: '#cbb079', fabric: 'silk' },
};

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export interface AvatarStore {
  bodyParams: BodyParams;
  activeBodyPreset: BodyPresetId | null;
  equipped: EquippedState;
  appearances: Record<EditableSlot, ItemAppearance>;
  activeTab: ControlTab;
  selectedMaterialSlot: EditableSlot;
  cameraPreset: CameraPresetId;
  cameraTrigger: number;
  autoRotate: boolean;
  panelOpen: boolean;

  // Actions
  setBodyParam: <K extends keyof BodyParams>(key: K, value: BodyParams[K]) => void;
  applyBodyPreset: (presetId: BodyPresetId) => void;
  setHair: (hair: HairStyleId) => void;
  setHairColor: (hex: string) => void;
  setHairSheen: (sheen: number) => void;
  equipTop: (top: TopStyleId | null) => void;
  equipBottom: (bottom: BottomStyleId | null) => void;
  equipDress: (dress: DressStyleId | null) => void;
  equipShoes: (shoes: ShoeStyleId | null) => void;
  toggleAccessory: (id: AccessoryId) => void;
  setItemColor: (slot: EditableSlot, hex: string) => void;
  setItemFabric: (slot: EditableSlot, fabric: FabricId) => void;
  setActiveTab: (tab: ControlTab) => void;
  setSelectedMaterialSlot: (slot: EditableSlot) => void;
  setCameraPreset: (preset: CameraPresetId) => void;
  toggleAutoRotate: () => void;
  setPanelOpen: (open: boolean) => void;
  randomizeOutfit: () => void;
  resetAll: () => void;
}

export const useAvatarStore = create<AvatarStore>((set) => ({
  bodyParams: { ...DEFAULT_BODY_PARAMS },
  activeBodyPreset: 'balanced',
  equipped: {
    ...DEFAULT_EQUIPPED,
    accessories: [...DEFAULT_EQUIPPED.accessories],
  },
  appearances: {
    top: { ...DEFAULT_APPEARANCES.top },
    bottom: { ...DEFAULT_APPEARANCES.bottom },
    dress: { ...DEFAULT_APPEARANCES.dress },
    shoes: { ...DEFAULT_APPEARANCES.shoes },
    accessories: { ...DEFAULT_APPEARANCES.accessories },
  },
  activeTab: 'body',
  selectedMaterialSlot: 'top',
  cameraPreset: 'full',
  cameraTrigger: 0,
  autoRotate: false,
  panelOpen: true,

  setBodyParam: (key, value) =>
    set((s) => ({
      bodyParams: { ...s.bodyParams, [key]: value },
      activeBodyPreset:
        key === 'skinPresetId' || key === 'skinToneShift'
          ? s.activeBodyPreset
          : null,
    })),

  applyBodyPreset: (presetId) =>
    set((s) => {
      const preset = BODY_PRESETS.find((p) => p.id === presetId);
      if (!preset) return s;
      return {
        bodyParams: { ...s.bodyParams, ...preset.params },
        activeBodyPreset: presetId,
      };
    }),

  setHair: (hair) =>
    set((s) => ({ equipped: { ...s.equipped, hair } })),

  setHairColor: (hairColor) =>
    set((s) => ({ equipped: { ...s.equipped, hairColor } })),

  setHairSheen: (hairSheen) =>
    set((s) => ({ equipped: { ...s.equipped, hairSheen } })),

  // Xung đột: mặc Áo tự động gỡ Đầm liền
  equipTop: (top) =>
    set((s) => ({
      equipped: {
        ...s.equipped,
        top,
        dress: top !== null ? null : s.equipped.dress,
      },
      selectedMaterialSlot: top !== null ? 'top' : s.selectedMaterialSlot,
    })),

  // Xung đột: mặc Quần/Váy tự động gỡ Đầm liền
  equipBottom: (bottom) =>
    set((s) => ({
      equipped: {
        ...s.equipped,
        bottom,
        dress: bottom !== null ? null : s.equipped.dress,
      },
      selectedMaterialSlot: bottom !== null ? 'bottom' : s.selectedMaterialSlot,
    })),

  // Xung đột: mặc Đầm liền tự động gỡ Áo và Quần/Váy
  equipDress: (dress) =>
    set((s) => ({
      equipped: {
        ...s.equipped,
        dress,
        top: dress !== null ? null : s.equipped.top,
        bottom: dress !== null ? null : s.equipped.bottom,
      },
      selectedMaterialSlot: dress !== null ? 'dress' : s.selectedMaterialSlot,
    })),

  equipShoes: (shoes) =>
    set((s) => ({
      equipped: { ...s.equipped, shoes },
      selectedMaterialSlot: shoes !== null ? 'shoes' : s.selectedMaterialSlot,
    })),

  toggleAccessory: (id) =>
    set((s) => {
      const exists = s.equipped.accessories.includes(id);
      const accessories = exists
        ? s.equipped.accessories.filter((a) => a !== id)
        : [...s.equipped.accessories, id];
      return {
        equipped: { ...s.equipped, accessories },
        selectedMaterialSlot:
          !exists ? 'accessories' : s.selectedMaterialSlot,
      };
    }),

  setItemColor: (slot, color) =>
    set((s) => ({
      appearances: {
        ...s.appearances,
        [slot]: { ...s.appearances[slot], color },
      },
    })),

  setItemFabric: (slot, fabric) =>
    set((s) => ({
      appearances: {
        ...s.appearances,
        [slot]: { ...s.appearances[slot], fabric },
      },
    })),

  setActiveTab: (activeTab) => set({ activeTab }),

  setSelectedMaterialSlot: (selectedMaterialSlot) =>
    set({ selectedMaterialSlot }),

  setCameraPreset: (cameraPreset) =>
    set((s) => ({ cameraPreset, cameraTrigger: s.cameraTrigger + 1 })),

  toggleAutoRotate: () => set((s) => ({ autoRotate: !s.autoRotate })),

  setPanelOpen: (panelOpen) => set({ panelOpen }),

  randomizeOutfit: () =>
    set((s) => {
      const useDress = Math.random() < 0.45;
      const hair = pickRandom(HAIR_OPTIONS).id;
      const hairColor = pickRandom(HAIR_COLOR_SWATCHES).hex;
      const shoes = pickRandom(SHOE_OPTIONS).id;

      // Chọn ngẫu nhiên 1–3 phụ kiện
      const shuffledAcc = [...ACCESSORY_OPTIONS]
        .sort(() => Math.random() - 0.5)
        .slice(0, 1 + Math.floor(Math.random() * 3))
        .map((a) => a.id);

      const c1 = pickRandom(FABRIC_COLOR_SWATCHES).hex;
      const c2 = pickRandom(FABRIC_COLOR_SWATCHES).hex;
      const cShoe = pickRandom(['#1c1a1d', '#ece5dc', '#4a352c', '#bfa58e', '#6e2130']);

      const fMain = pickRandom(FABRIC_OPTIONS).id;
      const fSub = pickRandom(['silk', 'knit', 'denim', 'leather', 'chiffon'] as FabricId[]);

      if (useDress) {
        const dress = pickRandom(DRESS_OPTIONS).id;
        return {
          equipped: {
            hair,
            hairColor,
            hairSheen: 0.55 + Math.random() * 0.3,
            top: null,
            bottom: null,
            dress,
            shoes,
            accessories: shuffledAcc,
          },
          appearances: {
            ...s.appearances,
            dress: { color: c1, fabric: fMain },
            shoes: { color: cShoe, fabric: shoes === 'sneaker' ? 'knit' : 'leather' },
            accessories: {
              color: pickRandom(['#cbb079', '#d2d4d8', '#b88267']),
              fabric: 'silk',
            },
          },
          selectedMaterialSlot: 'dress',
        };
      }

      const top = pickRandom(TOP_OPTIONS).id;
      const bottom = pickRandom(BOTTOM_OPTIONS).id;
      return {
        equipped: {
          hair,
          hairColor,
          hairSheen: 0.55 + Math.random() * 0.3,
          top,
          bottom,
          dress: null,
          shoes,
          accessories: shuffledAcc,
        },
        appearances: {
          ...s.appearances,
          top: { color: c1, fabric: fMain },
          bottom: { color: c2, fabric: bottom === 'wide-trousers' ? fSub : pickRandom(FABRIC_OPTIONS).id },
          shoes: { color: cShoe, fabric: shoes === 'sneaker' ? 'knit' : 'leather' },
          accessories: {
            color: pickRandom(['#cbb079', '#d2d4d8', '#b88267']),
            fabric: 'silk',
          },
        },
        selectedMaterialSlot: 'top',
      };
    }),

  resetAll: () =>
    set((s) => ({
      bodyParams: { ...DEFAULT_BODY_PARAMS },
      activeBodyPreset: 'balanced',
      equipped: {
        ...DEFAULT_EQUIPPED,
        accessories: [...DEFAULT_EQUIPPED.accessories],
      },
      appearances: {
        top: { ...DEFAULT_APPEARANCES.top },
        bottom: { ...DEFAULT_APPEARANCES.bottom },
        dress: { ...DEFAULT_APPEARANCES.dress },
        shoes: { ...DEFAULT_APPEARANCES.shoes },
        accessories: { ...DEFAULT_APPEARANCES.accessories },
      },
      selectedMaterialSlot: 'top',
      cameraPreset: 'full',
      cameraTrigger: s.cameraTrigger + 1,
      autoRotate: false,
    })),
}));
