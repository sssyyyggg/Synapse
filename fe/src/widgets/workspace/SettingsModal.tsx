import React, { useEffect, useState } from 'react';
import { useSettingsStore } from '../../shared/store/settingsStore';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  const { 
    repulsionStrength, setRepulsionStrength, 
    pulseFrequency, setPulseFrequency,
    enableEffects, setEnableEffects, // 💡 토글 상태
    linkOpacity, setLinkOpacity // 💡 추가: 선 밝기 상태
  } = useSettingsStore();

  const [localRepulsion, setLocalRepulsion] = useState(repulsionStrength);
  const [localPulse, setLocalPulse] = useState(pulseFrequency);
  const [localEffects, setLocalEffects] = useState(enableEffects);
  const [localLinkOpacity, setLocalLinkOpacity] = useState(linkOpacity); // 💡 로컬 상태 추가

  useEffect(() => {
    if (isOpen) {
      setLocalRepulsion(repulsionStrength);
      setLocalPulse(pulseFrequency);
      setLocalEffects(enableEffects);
      setLocalLinkOpacity(linkOpacity); // 💡 동기화
    }
  }, [isOpen, repulsionStrength, pulseFrequency, enableEffects, linkOpacity]);

  useEffect(() => { setRepulsionStrength(localRepulsion); }, [localRepulsion, setRepulsionStrength]);
  useEffect(() => { setPulseFrequency(localPulse); }, [localPulse, setPulseFrequency]);
  useEffect(() => { setEnableEffects(localEffects); }, [localEffects, setEnableEffects]);
  useEffect(() => { setLinkOpacity(localLinkOpacity); }, [localLinkOpacity, setLinkOpacity]); // 💡 실시간 반영

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-sm bg-[#0f172a] border border-slate-700 rounded-xl shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#1e293b]/50">
          <h2 className="text-lg font-bold text-slate-200 tracking-wide flex items-center gap-2">
            <svg className="w-5 h-5 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
            </svg>
            은하계 설정
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-md hover:bg-slate-700 transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-7">
          
          {/* 💡 Setting 1: 시각 효과 토글 */}
          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm font-semibold text-slate-300">시각 효과 (Glow)</label>
              <p className="text-[11px] text-slate-500 leading-tight mt-1">
                버벅거림이 심할 경우 효과를 끄면 쾌적해집니다.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" checked={localEffects} onChange={(e) => setLocalEffects(e.target.checked)} />
              <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500"></div>
            </label>
          </div>

          <hr className="border-slate-800" />

          {/* 💡 추가된 설정: 선 밝기 조절 */}
          <div className="space-y-3">
            <div className="flex justify-between items-end">
              <label className="text-sm font-semibold text-slate-300">선 밝기 (Opacity)</label>
              <span className="text-xs font-mono text-purple-400 bg-purple-950/50 px-2 py-0.5 rounded border border-purple-900/50">
                {Math.round(localLinkOpacity * 100)}%
              </span>
            </div>
            <input 
              type="range" 
              min="0"  
              max="1" 
              step="0.05"
              value={localLinkOpacity}
              onChange={(e) => setLocalLinkOpacity(Number(e.target.value))}
              className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-purple-400"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-medium">
              <span>투명하게</span>
              <span>진하게</span>
            </div>
          </div>

          {/* 💡 Setting 2: Repulsion Strength (척력) */}
          <div className="space-y-3">
            <div className="flex justify-between items-end">
              <label className="text-sm font-semibold text-slate-300">별들의 거리 (척력)</label>
              <span className="text-xs font-mono text-cyan-400 bg-cyan-950/50 px-2 py-0.5 rounded border border-cyan-900/50">
                {Math.abs(localRepulsion)}
              </span>
            </div>
            <input 
              type="range" 
              min="200"  /* 좌측(50) = 약한 척력 */
              max="3000" /* 우측(1000) = 강한 척력 */
              step="20"
              value={Math.abs(localRepulsion)} // 절대값으로 표시
              onChange={(e) => setLocalRepulsion(-Number(e.target.value))} // 저장할 땐 마이너스로
              className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-400"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-medium">
              <span>약하게 (모임)</span>
              <span>강하게 (퍼짐)</span>
            </div>
          </div>

          {/* 💡 Setting 3: Pulse Frequency (맥박 강도/속도) */}
          <div className="space-y-3">
            <div className="flex justify-between items-end">
              <label className="text-sm font-semibold text-slate-300">별의 맥박 (Pulse)</label>
              <span className="text-xs font-mono text-pink-400 bg-pink-950/50 px-2 py-0.5 rounded border border-pink-900/50">
                {localPulse.toFixed(1)}s
              </span>
            </div>
            <input 
              type="range" 
              min="-4.0" /* 좌측(-4.0) = 느리고 약함 */
              max="-0.5" /* 우측(-0.5) = 빠르고 강함 */
              step="0.1"
              value={-localPulse} // 마이너스로 렌더링해서 방향 뒤집기
              onChange={(e) => setLocalPulse(Math.abs(Number(e.target.value)))} // 저장할 땐 다시 절대값(초)으로
              className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-pink-400"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-medium">
              <span>약하게 (느림)</span>
              <span>강하게 (빠름)</span>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#1e293b]/30 flex justify-end">
          <button onClick={onClose} className="px-6 py-2 text-sm font-semibold text-slate-200 bg-slate-700 hover:bg-slate-600 rounded-md transition-colors">
            확인
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;