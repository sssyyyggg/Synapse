import React, { useEffect, useState } from 'react';
import { useConfirmStore } from '../store/confirmStore';
import './GlobalAlert.css'; // Reusing animation logic

const GlobalConfirm: React.FC = () => {
  const { isOpen, message, confirm, cancel } = useConfirmStore();
  const [render, setRender] = useState(isOpen);

  useEffect(() => {
    if (isOpen) setRender(true);
  }, [isOpen]);

  const onAnimationEnd = () => {
    if (!isOpen) setRender(false);
  };

  if (!render) return null;

  const hex = '#fbbf24'; // yellow-400 equivalent for warnings/confirms
  const tw = 'text-yellow-400';

  return (
    <div className={`fixed inset-0 z-[10000] flex items-center justify-center pointer-events-auto bg-[#030712]/50 backdrop-blur-sm transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0'}`}>
      <div 
        className={`px-12 py-8 flex justify-center ${isOpen ? 'alert-enter' : 'alert-exit'}`}
        onAnimationEnd={onAnimationEnd}
      >
        <div className="relative flex flex-col min-w-[380px] max-w-[500px] group">
          
          {/* Sleek Modern Glass Background */}
          <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-xl border border-white/10 rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.6)] overflow-hidden">
             {/* Subtle gradient glow inside */}
             <div className="absolute inset-0 opacity-10" style={{ background: `linear-gradient(135deg, rgba(255,255,255,0.1), ${hex})` }} />
          </div>

          {/* Elegant top & bottom edge highlight */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[50%] h-[1px] opacity-80" style={{ background: `linear-gradient(90deg, transparent, ${hex}, transparent)` }} />
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[30%] h-[1px] opacity-40" style={{ background: `linear-gradient(90deg, transparent, ${hex}, transparent)` }} />

          {/* Thinner horiz line glow - elevated to top 35% */}
          <div className="absolute top-[35%] -left-6 w-6 h-[1px] -translate-y-1/2" style={{ backgroundColor: hex, boxShadow: `0 0 8px ${hex}` }} />
          <div className="absolute top-[35%] -right-6 w-6 h-[1px] -translate-y-1/2" style={{ backgroundColor: hex, boxShadow: `0 0 8px ${hex}` }} />

          {/* Content */}
          <div className="relative z-10 w-full px-10 py-8 text-center flex flex-col items-center">
              <div className={`text-[12px] font-medium tracking-[0.25em] mb-6 uppercase ${tw} opacity-90`}>
                  System Confirmation
              </div>
              <div className="w-12 h-[1px] mb-6 bg-white/10" />
              
              <p className="font-medium tracking-wide text-[16px] whitespace-pre-wrap leading-relaxed text-slate-100 drop-shadow-sm mb-10 w-full break-keep">
                {message}
              </p>

              <div className="flex space-x-6 w-full justify-center">
                 <button onClick={cancel} className="px-6 py-2.5 border border-slate-600 text-slate-300 hover:bg-slate-800 hover:text-white transition-all font-medium tracking-widest text-[13px] rounded-lg shadow-sm">
                   취소 (CANCEL)
                 </button>
                 <button onClick={confirm} className="px-6 py-2.5 bg-yellow-500/10 border border-yellow-500/50 text-yellow-300 hover:bg-yellow-500/30 hover:shadow-[0_0_15px_rgba(251,191,36,0.3)] transition-all font-medium tracking-widest text-[13px] rounded-lg">
                   승인 (CONFIRM)
                 </button>
              </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default GlobalConfirm;
