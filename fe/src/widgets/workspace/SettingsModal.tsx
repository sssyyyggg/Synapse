import React, { useEffect, useState } from 'react';
import { useSettingsStore } from '../../shared/store/settingsStore';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  // 전역 상태에서 값과 설정 함수를 가져옵니다.
  const { repulsionStrength, setRepulsionStrength, pulseFrequency, setPulseFrequency } = useSettingsStore();

  // 슬라이더를 부드럽게 드래그하기 위한 로컬 상태
  const [localRepulsion, setLocalRepulsion] = useState(repulsionStrength);
  const [localPulse, setLocalPulse] = useState(pulseFrequency);

  // 모달이 열릴 때마다 전역 상태를 로컬에 동기화
  useEffect(() => {
    if (isOpen) {
      setLocalRepulsion(repulsionStrength);
      setLocalPulse(pulseFrequency);
    }
  }, [isOpen, repulsionStrength, pulseFrequency]);

  // 로컬 상태가 바뀔 때마다 전역 상태에 즉각 반영 (그래프 실시간 반영)
  useEffect(() => {
    setRepulsionStrength(localRepulsion);
  }, [localRepulsion, setRepulsionStrength]);

  useEffect(() => {
    setPulseFrequency(localPulse);
  }, [localPulse, setPulseFrequency]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      {/* Modal Content */}
      <div 
        className="w-full max-w-sm bg-[#0f172a] border border-slate-700 rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()} // 모달 내부 클릭 시 닫히지 않게
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#1e293b]/50">
          <h2 className="text-lg font-bold text-slate-200 tracking-wide flex items-center gap-2">
            <svg className="w-5 h-5 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
            </svg>
            은하계 설정
          </h2>
          <button 
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-md hover:bg-slate-700 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-8">
          
          {/* Setting 1: Repulsion Strength (척력) */}
          <div className="space-y-3">
            <div className="flex justify-between items-end">
              <label className="text-sm font-semibold text-slate-300">별들의 거리 (척력)</label>
              <span className="text-xs font-mono text-cyan-400 bg-cyan-950/50 px-2 py-0.5 rounded border border-cyan-900/50">
                {Math.abs(localRepulsion)}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-tight">
              값이 클수록 별들이 서로 강하게 밀어내어 은하계가 넓어집니다.
            </p>
            <input 
              type="range" 
              min="-1000" 
              max="-50" 
              step="10"
              value={localRepulsion}
              // D3는 마이너스 값이 척력이므로, 사용자는 숫자를 올리는 느낌을 받도록 역방향 매핑 적용 시킬 수도 있지만 일단 그대로 사용
              onChange={(e) => setLocalRepulsion(Number(e.target.value))}
              className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-400"
            />
            <div className="flex justify-between text-[10px] text-slate-600 font-medium">
              <span>좁게</span>
              <span>넓게</span>
            </div>
          </div>

          <hr className="border-slate-800" />

          {/* Setting 2: Pulse Frequency (맥박) */}
          <div className="space-y-3">
            <div className="flex justify-between items-end">
              <label className="text-sm font-semibold text-slate-300">별의 맥박 주기</label>
              <span className="text-xs font-mono text-pink-400 bg-pink-950/50 px-2 py-0.5 rounded border border-pink-900/50">
                {localPulse.toFixed(1)}s
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-tight">
              별이 숨쉬듯 빛나는 속도를 조절합니다. (시간이 짧을수록 빠름)
            </p>
            <input 
              type="range" 
              min="0.5" 
              max="4.0" 
              step="0.1"
              value={localPulse}
              // 사용자가 슬라이더를 오른쪽으로 밀면 숫자가 작아지도록(빨라지도록) 역방향 디자인을 하려면 아래 로직을 사용합니다.
              // 현재는 직관적으로 숫자가 커질수록 느려지는 디자인입니다.
              onChange={(e) => setLocalPulse(Number(e.target.value))}
              className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-pink-400"
            />
            <div className="flex justify-between text-[10px] text-slate-600 font-medium">
              <span>빠르게 (0.5s)</span>
              <span>느리게 (4.0s)</span>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#1e293b]/30 flex justify-end">
          <button 
            onClick={onClose}
            className="px-6 py-2 text-sm font-semibold text-slate-200 bg-slate-700 hover:bg-slate-600 rounded-md transition-colors"
          >
            확인
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;