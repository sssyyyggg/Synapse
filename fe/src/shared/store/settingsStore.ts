import { create } from 'zustand';

interface SettingsState {
  repulsionStrength: number;
  setRepulsionStrength: (strength: number) => void;
  pulseFrequency: number;
  setPulseFrequency: (frequency: number) => void;
  enableEffects: boolean; // 💡 SVG 효과(후광, 빛 번짐) 토글
  setEnableEffects: (enable: boolean) => void;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  repulsionStrength: -850,
  setRepulsionStrength: (strength) => set({ repulsionStrength: strength }),
  
  pulseFrequency: 1.5,
  setPulseFrequency: (frequency) => set({ pulseFrequency: frequency }),

  enableEffects: false, // 💡 기본값은 효과 켜짐
  setEnableEffects: (enable) => set({ enableEffects: enable }),
}));