import React, { useEffect, useState } from 'react';
import { useAlertStore } from '../store/alertStore';
import './GlobalAlert.css';

const GlobalAlert: React.FC = () => {
  const { isOpen, message, type } = useAlertStore();
  const [render, setRender] = useState(isOpen);

  useEffect(() => {
    if (isOpen) setRender(true);
  }, [isOpen]);

  const onAnimationEnd = () => {
    if (!isOpen) setRender(false);
  };

  if (!render) return null;

  // Type color mappings
  const colorMap = {
    info: { hex: '#22d3ee', tw: 'text-cyan-400', bg: 'bg-cyan-400/20', border: 'border-cyan-400/50' },
    success: { hex: '#4ade80', tw: 'text-green-400', bg: 'bg-green-400/20', border: 'border-green-400/50' },
    error: { hex: '#f87171', tw: 'text-red-400', bg: 'bg-red-400/20', border: 'border-red-400/50' },
    warning: { hex: '#fbbf24', tw: 'text-yellow-400', bg: 'bg-yellow-400/20', border: 'border-yellow-400/50' },
  };

  const scheme = colorMap[type || 'info'];

  return (
    <div 
      className={`fixed top-8 z-[9999] pointer-events-none flex justify-center ${isOpen ? 'alert-enter' : 'alert-exit'}`}
      style={{ left: '50%', transform: 'translateX(-50%)' }}
      onAnimationEnd={onAnimationEnd}
    >
      <div className="px-12 py-8">
        <div className="relative flex min-w-[350px] max-w-[450px] group">

          {/* Sleek Modern Glass Background */}
          <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-xl border border-white/10 rounded-xl shadow-[0_8px_32px_rgba(0,0,0,0.5)] overflow-hidden">
             {/* Subtle gradient glow inside */}
             <div className="absolute inset-0 opacity-20" style={{ background: `linear-gradient(135deg, rgba(255,255,255,0.1), ${scheme.hex})` }} />
          </div>

          {/* Elegant Top & Bottom Edge Highlights */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[40%] h-[1px] opacity-80" style={{ background: `linear-gradient(90deg, transparent, ${scheme.hex}, transparent)` }} />
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[30%] h-[1px] opacity-50" style={{ background: `linear-gradient(90deg, transparent, ${scheme.hex}, transparent)` }} />

          {/* Thinner, elegant side lines */}
          <div className="absolute top-1/2 -left-6 w-6 h-[1px] -translate-y-1/2" style={{ backgroundColor: scheme.hex, boxShadow: `0 0 8px ${scheme.hex}` }} />
          <div className="absolute top-1/2 -right-6 w-6 h-[1px] -translate-y-1/2" style={{ backgroundColor: scheme.hex, boxShadow: `0 0 8px ${scheme.hex}` }} />

          {/* Content Region */}
          <div className="relative z-10 w-full px-8 py-5 text-center flex flex-col items-center">
              
              <div className={`text-[11px] font-medium tracking-[0.2em] mb-2 uppercase ${scheme.tw} opacity-80`}>
                  System Alert
              </div>
              
              <div className="w-12 h-[1px] mb-4 bg-white/10" />
              
              <p className="font-medium tracking-wide text-[15px] whitespace-pre-wrap leading-relaxed text-slate-100 drop-shadow-sm">
                {message}
              </p>

              {/* Minimal progress decay bar */}
              <div className={`mt-5 w-full h-[1px] overflow-hidden bg-white/5`}>
                  <div className={`h-full animate-[shrink_3s_linear_forwards]`} style={{ backgroundColor: scheme.hex, boxShadow: `0 0 8px ${scheme.hex}` }} />
              </div>

              <style>{`
                @keyframes shrink {
                  from { width: 100%; }
                  to { width: 0%; }
                }
              `}</style>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GlobalAlert;
