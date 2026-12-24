export type BodyPresetId = 'balanced' | 'hourglass' | 'slim' | 'athletic';

export type SkinPresetId =
  | 'trang-hong'
  | 'vang-sang'
  | 'trung-tinh'
  | 'ngam-mat-ong';

export type HairStyleId = 'long-wavy' | 'bob' | 'ponytail' | 'low-bun';

export type TopStyleId =
  | 'crop-top'
  | 'v-blouse'
  | 'turtleneck'
  | 'off-shoulder';

export type BottomStyleId =
  | 'pencil-skirt'
  | 'pleated-skirt'
  | 'wide-trousers'
  | 'fitted-shorts';

export type DressStyleId = 'bodycon' | 'evening-gown' | 'maxi-flare';

export type ShoeStyleId = 'stiletto' | 'ankle-boot' | 'sneaker';

export type AccessoryId = 'necklace' | 'earrings' | 'sunglasses' | 'mini-bag';

export type FabricId =
  | 'silk'
  | 'knit'
  | 'denim'
  | 'lace'
  | 'leather'
  | 'chiffon';

export type EditableSlot = 'top' | 'bottom' | 'dress' | 'shoes' | 'accessories';

export type CameraPresetId = 'full' | 'upper' | 'face' | 'shoes';

export type ControlTab = 'body' | 'wardrobe' | 'material';

export interface BodyParams {
  /** Chiều cao tính bằng cm (150–182) */
  height: number;
  /** Cân nặng / độ đẫy đà (0–1) */
  weight: number;
  /** Tỉ lệ chiều dài chân (0–1) */
  legRatio: number;
  /** Độ rộng vai (0–1) */
  shoulderWidth: number;
  /** Cỡ ngực (0–1) */
  bustSize: number;
  /** Độ nâng / dáng ngực (0–1) */
  bustLift: number;
  /** Vòng eo (0–1) */
  waist: number;
  /** Vòng hông & độ nở mông (0–1) */
  hips: number;
  /** Độ lớn đùi (0–1) */
  thighs: number;
  /** Độ lớn bắp tay (0–1) */
  arms: number;
  /** Tông da cơ bản */
  skinPresetId: SkinPresetId;
  /** Tinh chỉnh sắc độ da (-1 tối/ấm hơn, +1 sáng/hồng hơn) */
  skinToneShift: number;
}

export interface ItemAppearance {
  color: string;
  fabric: FabricId;
}

export interface EquippedState {
  hair: HairStyleId;
  hairColor: string;
  hairSheen: number;
  top: TopStyleId | null;
  bottom: BottomStyleId | null;
  dress: DressStyleId | null;
  shoes: ShoeStyleId | null;
  accessories: AccessoryId[];
}

export interface AvatarMeasurements {
  heightCm: number;
  bustCm: number;
  waistCm: number;
  hipCm: number;
}

/**
 * Độ lệch bán kính nghiêm ngặt theo lớp (đơn vị: mét)
 * Đảm bảo đơn điệu: Da < Nội y < Quần/Váy < Áo < Đầm < Phụ kiện
 */
export const LAYER_OFFSETS = {
  skin: 0.0,
  basewear: 0.0038,
  bottom: 0.0115,
  top: 0.016,
  dress: 0.0225,
  accessory: 0.0305,
} as const;

export interface SliderMeta {
  key: keyof Pick<
    BodyParams,
    | 'height'
    | 'weight'
    | 'legRatio'
    | 'shoulderWidth'
    | 'bustSize'
    | 'bustLift'
    | 'waist'
    | 'hips'
    | 'thighs'
    | 'arms'
  >;
  label: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
  group: 'overall' | 'curves';
}

export const BODY_SLIDERS: SliderMeta[] = [
  {
    key: 'height',
    label: 'Chiều cao',
    min: 150,
    max: 182,
    step: 0.5,
    unit: 'cm',
    group: 'overall',
  },
  {
    key: 'weight',
    label: 'Cân nặng / Độ đẫy đà',
    min: 0,
    max: 1,
    step: 0.01,
    group: 'overall',
  },
  {
    key: 'legRatio',
    label: 'Tỉ lệ chiều dài chân',
    min: 0,
    max: 1,
    step: 0.01,
    group: 'overall',
  },
  {
    key: 'shoulderWidth',
    label: 'Độ rộng vai',
    min: 0,
    max: 1,
    step: 0.01,
    group: 'overall',
  },
  {
    key: 'bustSize',
    label: 'Cỡ ngực',
    min: 0,
    max: 1,
    step: 0.01,
    group: 'curves',
  },
  {
    key: 'bustLift',
    label: 'Độ nâng / Dáng ngực',
    min: 0,
    max: 1,
    step: 0.01,
    group: 'curves',
  },
  {
    key: 'waist',
    label: 'Vòng eo',
    min: 0,
    max: 1,
    step: 0.01,
    group: 'curves',
  },
  {
    key: 'hips',
    label: 'Vòng hông & Độ nở mông',
    min: 0,
    max: 1,
    step: 0.01,
    group: 'curves',
  },
  {
    key: 'thighs',
    label: 'Độ lớn đùi',
    min: 0,
    max: 1,
    step: 0.01,
    group: 'curves',
  },
  {
    key: 'arms',
    label: 'Độ lớn bắp tay',
    min: 0,
    max: 1,
    step: 0.01,
    group: 'curves',
  },
];

export interface SkinPresetMeta {
  id: SkinPresetId;
  label: string;
  hex: string;
  lipHex: string;
  blushHex: string;
}

export const SKIN_PRESETS: SkinPresetMeta[] = [
  {
    id: 'trang-hong',
    label: 'Trắng hồng',
    hex: '#f2d3c4',
    lipHex: '#c97472',
    blushHex: '#e4a49d',
  },
  {
    id: 'vang-sang',
    label: 'Vàng sáng',
    hex: '#ead0b3',
    lipHex: '#c26f64',
    blushHex: '#de9d8d',
  },
  {
    id: 'trung-tinh',
    label: 'Trung tính',
    hex: '#d9b194',
    lipHex: '#b25e57',
    blushHex: '#c88773',
  },
  {
    id: 'ngam-mat-ong',
    label: 'Ngăm mật ong',
    hex: '#b98360',
    lipHex: '#944a45',
    blushHex: '#aa6853',
  },
];

export interface BodyPresetMeta {
  id: BodyPresetId;
  label: string;
  description: string;
  params: Partial<BodyParams>;
}

export const BODY_PRESETS: BodyPresetMeta[] = [
  {
    id: 'balanced',
    label: 'Cân đối',
    description: 'Tỉ lệ thanh lịch chuẩn mẫu studio',
    params: {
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
    },
  },
  {
    id: 'hourglass',
    label: 'Đồng hồ cát',
    description: 'Eo thon rõ nét, ngực và hông đầy đặn',
    params: {
      height: 166,
      weight: 0.46,
      legRatio: 0.52,
      shoulderWidth: 0.5,
      bustSize: 0.82,
      bustLift: 0.72,
      waist: 0.14,
      hips: 0.86,
      thighs: 0.68,
      arms: 0.44,
    },
  },
  {
    id: 'slim',
    label: 'Mảnh mai',
    description: 'Cao ráo, đường nét mảnh nhẹ thời trang',
    params: {
      height: 174,
      weight: 0.14,
      legRatio: 0.68,
      shoulderWidth: 0.36,
      bustSize: 0.28,
      bustLift: 0.68,
      waist: 0.18,
      hips: 0.28,
      thighs: 0.2,
      arms: 0.2,
    },
  },
  {
    id: 'athletic',
    label: 'Thể thao',
    description: 'Vai săn chắc, đùi gọn khoẻ khoắn',
    params: {
      height: 171,
      weight: 0.4,
      legRatio: 0.58,
      shoulderWidth: 0.68,
      bustSize: 0.42,
      bustLift: 0.78,
      waist: 0.38,
      hips: 0.56,
      thighs: 0.58,
      arms: 0.56,
    },
  },
];

export interface WardrobeOption<T extends string = string> {
  id: T;
  label: string;
  subtitle?: string;
  heelHeight?: number;
}

export const HAIR_OPTIONS: WardrobeOption<HairStyleId>[] = [
  { id: 'long-wavy', label: 'Tóc dài uốn sóng', subtitle: 'Nhiều lớp mềm mại' },
  { id: 'bob', label: 'Tóc bob ngang vai', subtitle: 'Cụp ôm khuôn mặt' },
  { id: 'ponytail', label: 'Đuôi ngựa cao', subtitle: 'Gọn gàng năng động' },
  { id: 'low-bun', label: 'Búi thấp thanh lịch', subtitle: 'Quý phái cổ điển' },
];

export const TOP_OPTIONS: WardrobeOption<TopStyleId>[] = [
  { id: 'crop-top', label: 'Áo crop top ôm dáng', subtitle: 'Cổ vuông tinh tế' },
  { id: 'v-blouse', label: 'Áo sơ mi cổ V chiết eo', subtitle: 'Tay ngắn thanh lịch' },
  { id: 'turtleneck', label: 'Áo len dệt kim cổ lọ', subtitle: 'Tay dài ôm dáng' },
  { id: 'off-shoulder', label: 'Áo trễ vai quyến rũ', subtitle: 'Khoe xương quai xanh' },
];

export const BOTTOM_OPTIONS: WardrobeOption<BottomStyleId>[] = [
  { id: 'pencil-skirt', label: 'Chân váy bút chì xẻ nhẹ', subtitle: 'Dáng midi ôm hông' },
  { id: 'pleated-skirt', label: 'Chân váy xếp ly chữ A', subtitle: 'Xoè nhịp sóng mềm' },
  { id: 'wide-trousers', label: 'Quần âu ống suông cạp cao', subtitle: 'Kéo dài đôi chân' },
  { id: 'fitted-shorts', label: 'Quần short ôm', subtitle: 'Cạp cao trẻ trung' },
];

export const DRESS_OPTIONS: WardrobeOption<DressStyleId>[] = [
  { id: 'bodycon', label: 'Đầm bodycon ôm sát', subtitle: 'Tôn đường cong S-line' },
  { id: 'evening-gown', label: 'Đầm dạ hội cúp ngực xẻ tà', subtitle: 'Dài chấm gót sang trọng' },
  { id: 'maxi-flare', label: 'Đầm maxi xoè nhẹ', subtitle: 'Mềm mại bay bổng' },
];

export const SHOE_OPTIONS: WardrobeOption<ShoeStyleId>[] = [
  {
    id: 'stiletto',
    label: 'Giày cao gót mũi nhọn',
    subtitle: 'Gót 8.8 cm',
    heelHeight: 0.088,
  },
  {
    id: 'ankle-boot',
    label: 'Bốt cổ thấp',
    subtitle: 'Gót vuông 4.8 cm',
    heelHeight: 0.048,
  },
  {
    id: 'sneaker',
    label: 'Sneaker trắng đế mềm',
    subtitle: 'Đế 2.4 cm',
    heelHeight: 0.024,
  },
];

export const ACCESSORY_OPTIONS: WardrobeOption<AccessoryId>[] = [
  { id: 'necklace', label: 'Dây chuyền mảnh mặt đá', subtitle: 'Ôm xương quai xanh' },
  { id: 'earrings', label: 'Khuyên tai dài', subtitle: 'Mặt ngọc thả nhẹ' },
  { id: 'sunglasses', label: 'Kính mát thời trang', subtitle: 'Gọng mắt mèo' },
  { id: 'mini-bag', label: 'Túi xách cầm tay mini', subtitle: 'Quai kim loại' },
];

export interface FabricMeta {
  id: FabricId;
  label: string;
  description: string;
}

export const FABRIC_OPTIONS: FabricMeta[] = [
  { id: 'silk', label: 'Lụa Satin', description: 'Bóng mịn, ánh phản chiếu sâu' },
  { id: 'knit', label: 'Cotton / Dệt kim', description: 'Gân mịn, mềm mại lì nhẹ' },
  { id: 'denim', label: 'Denim (Jean)', description: 'Dệt chéo twill bền chắc' },
  { id: 'lace', label: 'Ren', description: 'Hoa văn xuyên thấu tinh xảo' },
  { id: 'leather', label: 'Da bóng', description: 'Hạt da mịn, phủ bóng nhẹ' },
  { id: 'chiffon', label: 'Voan mỏng', description: 'Rủ nhẹ bán trong suốt' },
];

export const FABRIC_COLOR_SWATCHES = [
  { label: 'Đen tuyền', hex: '#1c1a1d' },
  { label: 'Trắng kem', hex: '#ece5dc' },
  { label: 'Sâm panh', hex: '#d8c2a6' },
  { label: 'Be ấm', hex: '#bfa58e' },
  { label: 'Đỏ rượu', hex: '#6e2130' },
  { label: 'Hồng đất', hex: '#b57b7a' },
  { label: 'Xanh navy', hex: '#222d42' },
  { label: 'Xanh cổ vịt', hex: '#294c4d' },
  { label: 'Xanh denim', hex: '#435a73' },
  { label: 'Nâu espresso', hex: '#4a352c' },
  { label: 'Xám tro', hex: '#716e72' },
  { label: 'Vàng đồng', hex: '#a98a5b' },
];

export const HAIR_COLOR_SWATCHES = [
  { label: 'Đen tự nhiên', hex: '#1d1917' },
  { label: 'Nâu espresso', hex: '#3a271f' },
  { label: 'Nâu hạt dẻ', hex: '#5f3f2d' },
  { label: 'Nâu mật ong', hex: '#8b623f' },
  { label: 'Vàng sâm panh', hex: '#bfa17c' },
  { label: 'Đỏ đồng', hex: '#7a3326' },
  { label: 'Bạch kim ấm', hex: '#cfc4b6' },
];

export const CAMERA_PRESETS: { id: CameraPresetId; label: string }[] = [
  { id: 'full', label: 'Toàn thân' },
  { id: 'upper', label: 'Thân trên' },
  { id: 'face', label: 'Gương mặt' },
  { id: 'shoes', label: 'Giày' },
];

export function getShoeHeelHeight(shoeId: ShoeStyleId | null): number {
  if (!shoeId) return 0;
  return SHOE_OPTIONS.find((s) => s.id === shoeId)?.heelHeight ?? 0;
}

/**
 * Giao diện seam cho tương lai: khi thay thế procedural mesh bằng mô hình GLB/VRM morph-target,
 * chỉ cần triển khai một adapter mới nhận đúng props này bên trong AvatarModel.tsx.
 */
export interface AvatarModelProps {
  bodyParams: BodyParams;
  equipped: EquippedState;
  appearances: Record<EditableSlot, ItemAppearance>;
}
