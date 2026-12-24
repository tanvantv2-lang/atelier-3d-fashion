import { ChevronLeft, ChevronRight, Palette, Shirt, User } from 'lucide-react';
import { useAvatarStore } from '../store/useAvatarStore';
import {
  ACCESSORY_OPTIONS,
  BODY_PRESETS,
  BODY_SLIDERS,
  BOTTOM_OPTIONS,
  ControlTab,
  DRESS_OPTIONS,
  EditableSlot,
  FABRIC_COLOR_SWATCHES,
  FABRIC_OPTIONS,
  HAIR_COLOR_SWATCHES,
  HAIR_OPTIONS,
  SHOE_OPTIONS,
  SKIN_PRESETS,
  TOP_OPTIONS,
} from '../types/avatar';

const TABS: { id: ControlTab; label: string; icon: typeof User }[] = [
  { id: 'body', label: 'Nhân vật', icon: User },
  { id: 'wardrobe', label: 'Trang phục', icon: Shirt },
  { id: 'material', label: 'Chất liệu', icon: Palette },
];

const SLOT_LABELS: { id: EditableSlot; label: string }[] = [
  { id: 'top', label: 'Áo' },
  { id: 'bottom', label: 'Quần / Váy' },
  { id: 'dress', label: 'Đầm liền' },
  { id: 'shoes', label: 'Giày' },
  { id: 'accessories', label: 'Phụ kiện' },
];

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (val: number) => void;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[12px]">
        <span className="text-[#e8e1d7]/90 tracking-[0.01em]">{label}</span>
        <span className="font-mono text-[11px] text-[#d4be98] tabular-nums">{display}</span>
      </div>
      <div className="relative flex items-center h-4">
        <div className="w-full h-[2px] bg-white/15 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#d4be98] rounded-full"
            style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
          />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="atelier-range absolute inset-0 w-full cursor-pointer"
          aria-label={label}
        />
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#b4a89a] mb-2.5">
      {children}
    </h3>
  );
}

export function ControlPanel() {
  const panelOpen = useAvatarStore((s) => s.panelOpen);
  const setPanelOpen = useAvatarStore((s) => s.setPanelOpen);
  const activeTab = useAvatarStore((s) => s.activeTab);
  const setActiveTab = useAvatarStore((s) => s.setActiveTab);

  const bodyParams = useAvatarStore((s) => s.bodyParams);
  const activeBodyPreset = useAvatarStore((s) => s.activeBodyPreset);
  const setBodyParam = useAvatarStore((s) => s.setBodyParam);
  const applyBodyPreset = useAvatarStore((s) => s.applyBodyPreset);

  const equipped = useAvatarStore((s) => s.equipped);
  const setHair = useAvatarStore((s) => s.setHair);
  const setHairColor = useAvatarStore((s) => s.setHairColor);
  const setHairSheen = useAvatarStore((s) => s.setHairSheen);
  const equipTop = useAvatarStore((s) => s.equipTop);
  const equipBottom = useAvatarStore((s) => s.equipBottom);
  const equipDress = useAvatarStore((s) => s.equipDress);
  const equipShoes = useAvatarStore((s) => s.equipShoes);
  const toggleAccessory = useAvatarStore((s) => s.toggleAccessory);

  const appearances = useAvatarStore((s) => s.appearances);
  const selectedMaterialSlot = useAvatarStore((s) => s.selectedMaterialSlot);
  const setSelectedMaterialSlot = useAvatarStore((s) => s.setSelectedMaterialSlot);
  const setItemColor = useAvatarStore((s) => s.setItemColor);
  const setItemFabric = useAvatarStore((s) => s.setItemFabric);

  const overallSliders = BODY_SLIDERS.filter((sl) => sl.group === 'overall');
  const curveSliders = BODY_SLIDERS.filter((sl) => sl.group === 'curves');

  const isSlotEquipped = (slot: EditableSlot): boolean => {
    if (slot === 'top') return equipped.top !== null;
    if (slot === 'bottom') return equipped.bottom !== null;
    if (slot === 'dress') return equipped.dress !== null;
    if (slot === 'shoes') return equipped.shoes !== null;
    return equipped.accessories.length > 0;
  };

  const activeAppearance = appearances[selectedMaterialSlot];

  return (
    <aside
      className={`fixed top-4 right-4 bottom-20 z-20 flex items-start transition-transform duration-300 ease-out ${
        panelOpen ? 'translate-x-0' : 'translate-x-[calc(100%-36px)]'
      }`}
    >
      {/* Nút thu gọn/mở rộng */}
      <button
        type="button"
        onClick={() => setPanelOpen(!panelOpen)}
        title={panelOpen ? 'Thu gọn bảng điều khiển' : 'Mở bảng điều khiển'}
        aria-label={panelOpen ? 'Thu gọn bảng điều khiển' : 'Mở bảng điều khiển'}
        className="mt-4 -mr-[1px] flex h-10 w-9 items-center justify-center rounded-l-xl border border-r-0 border-white/15 bg-[#181517]/80 text-[#d4be98] backdrop-blur-xl hover:bg-[#231f21]/90 transition-colors"
      >
        {panelOpen ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
      </button>

      {/* Thân panel kính mờ */}
      <div className="flex h-full w-[308px] flex-col rounded-2xl border border-white/12 bg-[#161315]/78 shadow-2xl shadow-black/40 backdrop-blur-2xl overflow-hidden">
        {/* Header + Tab bar */}
        <div className="border-b border-white/10 px-4 pt-4 pb-3">
          <div className="flex items-baseline justify-between mb-3">
            <h1 className="font-display text-[20px] font-medium tracking-[0.04em] text-[#f4efe7]">
              Atelier 3D
            </h1>
            <span className="text-[10px] uppercase tracking-[0.18em] text-[#d4be98]/85">
              Phòng thử đồ
            </span>
          </div>
          <nav className="grid grid-cols-3 gap-1 rounded-xl bg-white/[0.05] p-1">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11.5px] font-medium transition-all ${
                    active
                      ? 'bg-[#d4be98] text-[#171415] shadow-sm'
                      : 'text-[#d8d0c6]/75 hover:text-[#f4efe7] hover:bg-white/[0.05]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Nội dung cuộn */}
        <div className="atelier-scroll flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {/* TAB 1: NHÂN VẬT */}
          {activeTab === 'body' && (
            <>
              <section>
                <SectionTitle>Dáng mẫu nhanh</SectionTitle>
                <div className="grid grid-cols-2 gap-2">
                  {BODY_PRESETS.map((p) => {
                    const active = activeBodyPreset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyBodyPreset(p.id)}
                        title={p.description}
                        className={`rounded-xl border px-3 py-2 text-left transition-all ${
                          active
                            ? 'border-[#d4be98] bg-[#d4be98]/15 text-[#f4efe7]'
                            : 'border-white/10 bg-white/[0.03] text-[#d6cec3] hover:border-white/25 hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="text-[12px] font-medium">{p.label}</div>
                        <div className="text-[10px] text-[#aca093] mt-0.5 line-clamp-1">
                          {p.description}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-3">
                <SectionTitle>Tổng thể</SectionTitle>
                {overallSliders.map((sl) => (
                  <SliderRow
                    key={sl.key}
                    label={sl.label}
                    value={bodyParams[sl.key]}
                    min={sl.min}
                    max={sl.max}
                    step={sl.step}
                    display={
                      sl.unit
                        ? `${Math.round(bodyParams[sl.key])} ${sl.unit}`
                        : `${Math.round(bodyParams[sl.key] * 100)}%`
                    }
                    onChange={(v) => setBodyParam(sl.key, v)}
                  />
                ))}
              </section>

              <section className="space-y-3">
                <SectionTitle>Số đo &amp; Đường cong</SectionTitle>
                {curveSliders.map((sl) => (
                  <SliderRow
                    key={sl.key}
                    label={sl.label}
                    value={bodyParams[sl.key]}
                    min={sl.min}
                    max={sl.max}
                    step={sl.step}
                    display={`${Math.round(bodyParams[sl.key] * 100)}%`}
                    onChange={(v) => setBodyParam(sl.key, v)}
                  />
                ))}
              </section>

              <section className="space-y-3">
                <SectionTitle>Sắc diện làn da</SectionTitle>
                <div className="grid grid-cols-2 gap-2">
                  {SKIN_PRESETS.map((skin) => {
                    const active = bodyParams.skinPresetId === skin.id;
                    return (
                      <button
                        key={skin.id}
                        type="button"
                        onClick={() => setBodyParam('skinPresetId', skin.id)}
                        className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-2 text-[11.5px] transition-all ${
                          active
                            ? 'border-[#d4be98] bg-[#d4be98]/15 text-[#f4efe7]'
                            : 'border-white/10 bg-white/[0.03] text-[#d6cec3] hover:border-white/25'
                        }`}
                      >
                        <span
                          className="h-5 w-5 shrink-0 rounded-full border border-white/25 shadow-inner"
                          style={{ backgroundColor: skin.hex }}
                        />
                        <span className="truncate">{skin.label}</span>
                      </button>
                    );
                  })}
                </div>
                <SliderRow
                  label="Tinh chỉnh sắc độ"
                  value={bodyParams.skinToneShift}
                  min={-1}
                  max={1}
                  step={0.05}
                  display={
                    bodyParams.skinToneShift > 0
                      ? `+${Math.round(bodyParams.skinToneShift * 100)}%`
                      : `${Math.round(bodyParams.skinToneShift * 100)}%`
                  }
                  onChange={(v) => setBodyParam('skinToneShift', v)}
                />
              </section>
            </>
          )}

          {/* TAB 2: TRANG PHỤC */}
          {activeTab === 'wardrobe' && (
            <>
              <section>
                <SectionTitle>Kiểu tóc</SectionTitle>
                <div className="grid grid-cols-2 gap-2">
                  {HAIR_OPTIONS.map((item) => {
                    const active = equipped.hair === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setHair(item.id)}
                        className={`rounded-xl border px-2.5 py-2 text-left transition-all ${
                          active
                            ? 'border-[#d4be98] bg-[#d4be98]/15 text-[#f4efe7]'
                            : 'border-white/10 bg-white/[0.03] text-[#d6cec3] hover:border-white/25'
                        }`}
                      >
                        <div className="text-[11.5px] font-medium leading-tight">{item.label}</div>
                        <div className="text-[10px] text-[#a79c90] mt-0.5">{item.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 space-y-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {HAIR_COLOR_SWATCHES.map((sw) => {
                      const active = equipped.hairColor.toLowerCase() === sw.hex.toLowerCase();
                      return (
                        <button
                          key={sw.hex}
                          type="button"
                          title={sw.label}
                          aria-label={`Màu tóc ${sw.label}`}
                          onClick={() => setHairColor(sw.hex)}
                          className={`h-6 w-6 rounded-full border transition-transform ${
                            active
                              ? 'scale-110 border-[#d4be98] ring-2 ring-[#d4be98]/40'
                              : 'border-white/25 hover:scale-105'
                          }`}
                          style={{ backgroundColor: sw.hex }}
                        />
                      );
                    })}
                  </div>
                  <SliderRow
                    label="Độ bóng tóc"
                    value={equipped.hairSheen}
                    min={0}
                    max={1}
                    step={0.02}
                    display={`${Math.round(equipped.hairSheen * 100)}%`}
                    onChange={setHairSheen}
                  />
                </div>
              </section>

              <section>
                <div className="flex items-center justify-between mb-2">
                  <SectionTitle>Áo</SectionTitle>
                  {equipped.top && (
                    <button
                      type="button"
                      onClick={() => equipTop(null)}
                      className="text-[10.5px] text-[#d4be98]/80 hover:text-[#d4be98] mb-2"
                    >
                      Tháo áo
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {TOP_OPTIONS.map((item) => {
                    const active = equipped.top === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => equipTop(active ? null : item.id)}
                        className={`rounded-xl border px-2.5 py-2 text-left transition-all ${
                          active
                            ? 'border-[#d4be98] bg-[#d4be98]/15 text-[#f4efe7]'
                            : 'border-white/10 bg-white/[0.03] text-[#d6cec3] hover:border-white/25'
                        }`}
                      >
                        <div className="text-[11.5px] font-medium leading-tight">{item.label}</div>
                        <div className="text-[10px] text-[#a79c90] mt-0.5">{item.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section>
                <div className="flex items-center justify-between mb-2">
                  <SectionTitle>Quần / Váy</SectionTitle>
                  {equipped.bottom && (
                    <button
                      type="button"
                      onClick={() => equipBottom(null)}
                      className="text-[10.5px] text-[#d4be98]/80 hover:text-[#d4be98] mb-2"
                    >
                      Tháo quần/váy
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {BOTTOM_OPTIONS.map((item) => {
                    const active = equipped.bottom === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => equipBottom(active ? null : item.id)}
                        className={`rounded-xl border px-2.5 py-2 text-left transition-all ${
                          active
                            ? 'border-[#d4be98] bg-[#d4be98]/15 text-[#f4efe7]'
                            : 'border-white/10 bg-white/[0.03] text-[#d6cec3] hover:border-white/25'
                        }`}
                      >
                        <div className="text-[11.5px] font-medium leading-tight">{item.label}</div>
                        <div className="text-[10px] text-[#a79c90] mt-0.5">{item.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section>
                <div className="flex items-center justify-between mb-2">
                  <SectionTitle>Đầm liền</SectionTitle>
                  {equipped.dress && (
                    <button
                      type="button"
                      onClick={() => equipDress(null)}
                      className="text-[10.5px] text-[#d4be98]/80 hover:text-[#d4be98] mb-2"
                    >
                      Tháo đầm
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-[#a69b8f] mb-2">
                  Tự động ẩn Áo và Quần/Váy khi mặc đầm liền.
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {DRESS_OPTIONS.map((item) => {
                    const active = equipped.dress === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => equipDress(active ? null : item.id)}
                        className={`rounded-xl border px-3 py-2 text-left transition-all ${
                          active
                            ? 'border-[#d4be98] bg-[#d4be98]/15 text-[#f4efe7]'
                            : 'border-white/10 bg-white/[0.03] text-[#d6cec3] hover:border-white/25'
                        }`}
                      >
                        <div className="text-[12px] font-medium">{item.label}</div>
                        <div className="text-[10px] text-[#a79c90]">{item.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section>
                <div className="flex items-center justify-between mb-2">
                  <SectionTitle>Giày dép</SectionTitle>
                  {equipped.shoes && (
                    <button
                      type="button"
                      onClick={() => equipShoes(null)}
                      className="text-[10.5px] text-[#d4be98]/80 hover:text-[#d4be98] mb-2"
                    >
                      Đi chân trần
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {SHOE_OPTIONS.map((item) => {
                    const active = equipped.shoes === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => equipShoes(active ? null : item.id)}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition-all ${
                          active
                            ? 'border-[#d4be98] bg-[#d4be98]/15 text-[#f4efe7]'
                            : 'border-white/10 bg-white/[0.03] text-[#d6cec3] hover:border-white/25'
                        }`}
                      >
                        <span className="text-[12px] font-medium">{item.label}</span>
                        <span className="text-[10.5px] text-[#d4be98]/85">{item.subtitle}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section>
                <SectionTitle>Phụ kiện (chọn nhiều)</SectionTitle>
                <div className="grid grid-cols-2 gap-2">
                  {ACCESSORY_OPTIONS.map((item) => {
                    const active = equipped.accessories.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleAccessory(item.id)}
                        className={`rounded-xl border px-2.5 py-2 text-left transition-all ${
                          active
                            ? 'border-[#d4be98] bg-[#d4be98]/15 text-[#f4efe7]'
                            : 'border-white/10 bg-white/[0.03] text-[#d6cec3] hover:border-white/25'
                        }`}
                      >
                        <div className="text-[11.5px] font-medium leading-tight">{item.label}</div>
                        <div className="text-[10px] text-[#a79c90] mt-0.5">{item.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {/* TAB 3: CHẤT LIỆU */}
          {activeTab === 'material' && (
            <>
              <section>
                <SectionTitle>Chọn món đang mặc</SectionTitle>
                <div className="flex flex-wrap gap-1.5">
                  {SLOT_LABELS.map((slot) => {
                    const equippedNow = isSlotEquipped(slot.id);
                    const active = selectedMaterialSlot === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={!equippedNow}
                        onClick={() => setSelectedMaterialSlot(slot.id)}
                        className={`rounded-full border px-3 py-1 text-[11.5px] transition-all ${
                          !equippedNow
                            ? 'border-white/5 bg-white/[0.02] text-white/25 cursor-not-allowed'
                            : active
                            ? 'border-[#d4be98] bg-[#d4be98] text-[#171415] font-medium'
                            : 'border-white/15 bg-white/[0.04] text-[#e1d9cf] hover:border-[#d4be98]/60'
                        }`}
                      >
                        {slot.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-3">
                <SectionTitle>Chất liệu vải</SectionTitle>
                <div className="grid grid-cols-2 gap-2">
                  {FABRIC_OPTIONS.map((fab) => {
                    const active = activeAppearance.fabric === fab.id;
                    return (
                      <button
                        key={fab.id}
                        type="button"
                        onClick={() => setItemFabric(selectedMaterialSlot, fab.id)}
                        className={`rounded-xl border px-2.5 py-2 text-left transition-all ${
                          active
                            ? 'border-[#d4be98] bg-[#d4be98]/15 text-[#f4efe7]'
                            : 'border-white/10 bg-white/[0.03] text-[#d6cec3] hover:border-white/25'
                        }`}
                      >
                        <div className="text-[11.5px] font-medium">{fab.label}</div>
                        <div className="text-[10px] text-[#a79c90] mt-0.5 leading-snug">
                          {fab.description}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-3">
                <SectionTitle>Bảng màu chọn lọc</SectionTitle>
                <div className="grid grid-cols-6 gap-2">
                  {FABRIC_COLOR_SWATCHES.map((sw) => {
                    const active =
                      activeAppearance.color.toLowerCase() === sw.hex.toLowerCase();
                    return (
                      <button
                        key={sw.hex}
                        type="button"
                        title={sw.label}
                        aria-label={`Chọn màu ${sw.label}`}
                        onClick={() => setItemColor(selectedMaterialSlot, sw.hex)}
                        className={`h-8 w-full rounded-lg border transition-transform ${
                          active
                            ? 'scale-105 border-[#d4be98] ring-2 ring-[#d4be98]/45'
                            : 'border-white/20 hover:scale-105'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    );
                  })}
                </div>

                {/* Bộ chọn màu Hex tùy chỉnh */}
                <label className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 cursor-pointer hover:border-white/20 transition-colors">
                  <span className="text-[12px] text-[#e5ddd2]">Màu tùy chỉnh (Hex)</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] uppercase text-[#d4be98]">
                      {activeAppearance.color}
                    </span>
                    <input
                      type="color"
                      value={activeAppearance.color}
                      onChange={(e) => setItemColor(selectedMaterialSlot, e.target.value)}
                      className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </div>
                </label>
              </section>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
