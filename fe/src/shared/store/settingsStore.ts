import { create } from 'zustand';

interface SettingsState {
  repulsionStrength: number;
  setRepulsionStrength: (strength: number) => void;
  pulseFrequency: number;
  setPulseFrequency: (frequency: number) => void;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  // D3 forceManyBody의 기본 척력 값 (기존 코드에서 사용하던 -400 기준)
  // 마이너스 값이 커질수록 별들이 서로 강하게 밀어냅니다.
  repulsionStrength: -400, 
  setRepulsionStrength: (strength) => set({ repulsionStrength: strength }),
  
  // 별(Core 또는 일반 노드)이 웅웅거리는 애니메이션의 기본 주기 (1.5초)
  // 숫자가 작아질수록 맥박이 빨라집니다.
  pulseFrequency: 1.5, 
  setPulseFrequency: (frequency) => set({ pulseFrequency: frequency }),
}));