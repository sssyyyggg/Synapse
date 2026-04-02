import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import './BigBangTransition.css';

interface BigBangTransitionProps {
  phase: 'hidden' | 'gathering' | 'exploding' | 'scattering';
  originX?: number; // X coordinate on screen
  originY?: number; // Y coordinate on screen
  onAnimationTriggerNavigate?: () => void;
  onAnimationComplete?: () => void;
}

export default function BigBangTransition({ 
  phase, 
  originX, 
  originY, 
  onAnimationTriggerNavigate,
  onAnimationComplete 
}: BigBangTransitionProps) {
  const [particles, setParticles] = useState<{ x: number, y: number, delay: number }[]>([]);

  // Generate particles once when it starts gathering
  useEffect(() => {
    if (phase === 'gathering' && particles.length === 0) {
      const newParticles = Array.from({ length: 60 }).map(() => {
        const radius = Math.random() * 400 + 100; // 100px to 500px away
        const angle = Math.random() * Math.PI * 2;
        return {
          x: Math.cos(angle) * radius,
          y: Math.sin(angle) * radius,
          delay: Math.random() * 0.8, // staggered starts
        };
      });
      setParticles(newParticles);
    }
  }, [phase]);

  // Handle Exploding Lifecycle
  useEffect(() => {
    if (phase === 'exploding') {
      // White screen peak is at ~0.45s 
      const navTimer = setTimeout(() => {
        onAnimationTriggerNavigate?.();
      }, 450); 

      // Animation finishes
      const finishTimer = setTimeout(() => {
        onAnimationComplete?.();
      }, 1500);

      return () => {
        clearTimeout(navTimer);
        clearTimeout(finishTimer);
      };
    }
  }, [phase, onAnimationTriggerNavigate, onAnimationComplete]);

  // Handle Scattering (Failure) Lifecycle
  useEffect(() => {
    if (phase === 'scattering') {
      const finishTimer = setTimeout(() => {
        onAnimationComplete?.();
      }, 1000); // Wait for scatter animation

      return () => clearTimeout(finishTimer);
    }
  }, [phase, onAnimationComplete]);

  if (phase === 'hidden') return null;

  // Center on screen if no coords provided
  const cx = originX !== undefined ? originX : window.innerWidth / 2;
  const cy = originY !== undefined ? originY : window.innerHeight / 2;

  const overlay = (
    <div className={`bigbang-overlay ${phase}`}>
      <div className="bigbang-center" style={{ left: cx, top: cy }}>
        
        {/* Core pulsing (웅웅웅) */}
        <div className={`bigbang-core ${phase}`} />
        
        {/* Particles flying in or scattering out */}
        {(phase === 'gathering' || phase === 'scattering') && particles.map((p, i) => (
          <div 
            key={i} 
            className={`bigbang-particle ${phase}`} 
            style={{ 
              ['--tx-start' as any]: `${p.x}px`, 
              ['--ty-start' as any]: `${p.y}px`, 
              animationDelay: phase === 'gathering' ? `${p.delay}s` : '0s' // scatter immediately
            }} 
          />
        ))}

        {/* Shockwaves (Rings) at blast time */}
        {phase === 'exploding' && (
          <>
            <div className="bigbang-shockwave exploding" style={{ animationDelay: '0s' }} />
            <div className="bigbang-shockwave exploding" style={{ animationDelay: '0.15s' }} />
            <div className="bigbang-shockwave exploding" style={{ animationDelay: '0.3s' }} />
          </>
        )}

        {/* Massive White Flash (폭발 빛무리) */}
        {phase === 'exploding' && (
          <div className="bigbang-flash exploding" />
        )}
      </div>
    </div>
  );

  if (typeof document === 'undefined') {
    return overlay;
  }

  return createPortal(overlay, document.body);
}
