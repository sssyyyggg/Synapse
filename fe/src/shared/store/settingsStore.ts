import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface SettingsState {
  repulsionStrength: number;
  setRepulsionStrength: (strength: number) => void;
  enableEffects: boolean; // 💡 SVG 효과(후광, 빛 번짐) 토글
  setEnableEffects: (enable: boolean) => void;
  
  // 💡 추가: 선 밝기(투명도) 조절 상태
  linkOpacity: number;
  setLinkOpacity: (opacity: number) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      repulsionStrength: -850,
      setRepulsionStrength: (strength) => set({ repulsionStrength: strength }),
      
      enableEffects: true, // 💡 기본값은 효과 켜짐
      setEnableEffects: (enable) => set({ enableEffects: enable }),

      // 💡 추가: 기본 선 밝기를 0.4 (40%) 정도로 설정
      linkOpacity: 0.2,
      setLinkOpacity: (opacity) => set({ linkOpacity: opacity }),
    }),
    {
      name: 'galaxy-settings-storage', // 은하계 설정 로컬 스토리지 키
      storage: createJSONStorage(() => localStorage),
    }
  )
);