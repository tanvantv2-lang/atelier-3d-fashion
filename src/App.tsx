import { useMemo } from 'react';
import { Ruler } from 'lucide-react';
import { Scene } from './components/Scene';
import { ControlPanel } from './components/ControlPanel';
import { BottomBar } from './components/BottomBar';
import { useAvatarStore } from './store/useAvatarStore';
import { computeLandmarks, computeMeasurements } from './three/bodyMath';
import { getShoeHeelHeight } from './types/avatar';

function MeasurementBadge() {
  const bodyParams = useAvatarStore((s) => s.bodyParams);
  const shoes = useAvatarStore((s) => s.equipped.shoes);

  const measurements = useMemo(() => {
    const lm = computeLandmarks(bodyParams, getShoeHeelHeight(shoes));
    return computeMeasurements(bodyParams, lm);
  }, [bodyParams, shoes]);

  return (
    <div
      className="fixed top-4 left-4 z-20 flex items-center gap-3 rounded-2xl border border-white/15 bg-[#161315]/74 px-4 py-2.5 text-[#f4efe7] shadow-xl shadow-black/25 backdrop-blur-2xl"
      title="Số đo ước tính tính từ hình học 3D theo thời gian thực"
    >
      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#d4be98]/15 text-[#d4be98]">
        <Ruler className="w-3.5 h-3.5" />
      </div>
      <div className="flex items-center gap-3.5 text-[12px]">
        <div>
          <div className="text-[9.5px] uppercase tracking-[0.14em] text-[#b4a89a]">
            Chiều cao
          </div>
          <div className="font-mono font-medium text-[#f4efe7] tabular-nums">
            {measurements.heightCm} cm
          </div>
        </div>
        <div className="h-6 w-px bg-white/12" />
        <div>
          <div className="text-[9.5px] uppercase tracking-[0.14em] text-[#b4a89a]">
            3 vòng (Ngực – Eo – Hông)
          </div>
          <div className="font-mono font-medium text-[#d4be98] tabular-nums">
            {measurements.bustCm} – {measurements.waistCm} – {measurements.hipCm} cm
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#b8afa6] select-none">
      {/* Không gian 3D chiếm trọn viewport */}
      <Scene />

      {/* Badge số đo trực tiếp góc trên trái */}
      <MeasurementBadge />

      {/* Panel tùy chỉnh kính mờ bên phải */}
      <ControlPanel />

      {/* Thanh công cụ nổi phía dưới */}
      <BottomBar />

      {/* Gợi ý thao tác nhỏ gọn góc dưới trái */}
      <div className="fixed bottom-4 left-4 z-10 hidden xl:block rounded-xl border border-white/10 bg-[#161315]/48 px-3 py-1.5 text-[10.5px] text-[#e8dfd4]/75 backdrop-blur-md pointer-events-none">
        Kéo chuột để xoay · Cuộn để phóng to / thu nhỏ
      </div>
    </main>
  );
}
