import { RotateCcw, RefreshCw, Shuffle } from 'lucide-react';
import { useAvatarStore } from '../store/useAvatarStore';
import { CAMERA_PRESETS } from '../types/avatar';

export function BottomBar() {
  const cameraPreset = useAvatarStore((s) => s.cameraPreset);
  const setCameraPreset = useAvatarStore((s) => s.setCameraPreset);
  const autoRotate = useAvatarStore((s) => s.autoRotate);
  const toggleAutoRotate = useAvatarStore((s) => s.toggleAutoRotate);
  const randomizeOutfit = useAvatarStore((s) => s.randomizeOutfit);
  const resetAll = useAvatarStore((s) => s.resetAll);

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 rounded-2xl border border-white/15 bg-[#161315]/78 px-2.5 py-2 shadow-2xl shadow-black/40 backdrop-blur-2xl max-w-[calc(100vw-2rem)] overflow-x-auto">
      {/* Camera angle pills */}
      <div className="flex items-center gap-1 pr-2 border-r border-white/12">
        {CAMERA_PRESETS.map((preset) => {
          const active = cameraPreset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => setCameraPreset(preset.id)}
              className={`whitespace-nowrap rounded-xl px-3 py-1.5 text-[12px] font-medium transition-all ${
                active
                  ? 'bg-[#d4be98] text-[#171415] shadow-sm'
                  : 'text-[#e3dbd0]/85 hover:bg-white/[0.08] hover:text-[#f4efe7]'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Turntable toggle */}
      <button
        type="button"
        onClick={toggleAutoRotate}
        className={`flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-[12px] font-medium border transition-all ${
          autoRotate
            ? 'border-[#d4be98] bg-[#d4be98]/18 text-[#f4efe7]'
            : 'border-white/10 bg-white/[0.03] text-[#dcd3c8] hover:border-white/25 hover:text-[#f4efe7]'
        }`}
      >
        <RefreshCw className={`w-3.5 h-3.5 ${autoRotate ? 'animate-spin' : ''}`} style={{ animationDuration: '6s' }} />
        Xoay chậm
      </button>

      {/* Randomize outfit */}
      <button
        type="button"
        onClick={randomizeOutfit}
        className="flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#d4be98]/35 bg-[#d4be98]/12 px-3 py-1.5 text-[12px] font-medium text-[#f4efe7] hover:bg-[#d4be98]/22 transition-colors"
      >
        <Shuffle className="w-3.5 h-3.5 text-[#d4be98]" />
        Phối ngẫu nhiên
      </button>

      {/* Reset */}
      <button
        type="button"
        onClick={resetAll}
        title="Đặt lại toàn bộ về mặc định"
        className="flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[12px] font-medium text-[#d6cdc2] hover:border-white/25 hover:text-[#f4efe7] transition-colors"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        Đặt lại
      </button>
    </div>
  );
}
