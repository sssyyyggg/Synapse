import { create } from 'zustand';

interface SettingsState {
  repulsionStrength: number;
  setRepulsionStrength: (strength: number) => void;
  pulseFrequency: number;
  setPulseFrequency: (frequency: number) => void;
  enableEffects: boolean; // 💡 SVG 효과(후광, 빛 번짐) 토글
  setEnableEffects: (enable: boolean) => void;
  
  // 💡 추가: 선 밝기(투명도) 조절 상태
  linkOpacity: number;
  setLinkOpacity: (opacity: number) => void;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  repulsionStrength: -850,
  setRepulsionStrength: (strength) => set({ repulsionStrength: strength }),
  
  pulseFrequency: 1.5,
  setPulseFrequency: (frequency) => set({ pulseFrequency: frequency }),

  enableEffects: false, // 💡 기본값은 효과 켜짐
  setEnableEffects: (enable) => set({ enableEffects: enable }),

  // 💡 추가: 기본 선 밝기를 0.4 (40%) 정도로 설정
  linkOpacity: 0.2,
  setLinkOpacity: (opacity) => set({ linkOpacity: opacity }),
}));