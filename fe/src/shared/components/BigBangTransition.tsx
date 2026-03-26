import { useEffect, useState } from 'react';
import './BigBangTransition.css';

interface BigBangTransitionProps {
  isActive: boolean;
  originX?: number; // X coordinate on screen
  originY?: number; // Y coordinate on screen
  onAnimationTriggerNavigate: () => void;
  onAnimationComplete: () => void;
}

export default function BigBangTransition({ 
  isActive, 
  originX, 
  originY, 
  onAnimationTriggerNavigate,
  onAnimationComplete 
}: BigBangTransitionProps) {
  const [particles, setParticles] = useState<{ x: number, y: number, delay: number }[]>([]);

  useEffect(() => {
    if (isActive) {
      // 1. Generate random particles around the central point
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

      // 2. The explosion reaches peak brightness/fully white around 1.85s (1.4s delay + 30% of 1.5s flash duration).
      // We trigger the navigation/data loading right when the screen is completely white (so the DOM swap is hidden).
      const navTimer = setTimeout(() => {
        onAnimationTriggerNavigate();
      }, 1900); 

      // 3. Animation fully ends (white fades out) at 2.9s (1.4s delay + 1.5s flash). Unmount the overlay.
      const finishTimer = setTimeout(() => {
        onAnimationComplete();
      }, 2900);

      return () => {
        clearTimeout(navTimer);
        clearTimeout(finishTimer);
      };
    }
  }, [isActive, onAnimationTriggerNavigate, onAnimationComplete]);

  if (!isActive) return null;

  // Center on screen if no coords provided
  const cx = originX !== undefined ? originX : window.innerWidth / 2;
  const cy = originY !== undefined ? originY : window.innerHeight / 2;

  return (
    <div className="bigbang-overlay">
      <div className="bigbang-center" style={{ left: cx, top: cy }}>
        
        {/* Core pulsing (웅웅웅) */}
        <div className="bigbang-core" />
        
        {/* Particles flying in */}
        {particles.map((p, i) => (
          <div 
            key={i} 
            className="bigbang-particle" 
            style={{ 
              ['--tx-start' as any]: `${p.x}px`, 
              ['--ty-start' as any]: `${p.y}px`, 
              animationDelay: `${p.delay}s` 
            }} 
          />
        ))}

        {/* Shockwaves (Rings) at blast time (1.4s) */}
        <div className="bigbang-shockwave" style={{ animationDelay: '1.4s' }} />
        <div className="bigbang-shockwave" style={{ animationDelay: '1.55s' }} />
        <div className="bigbang-shockwave" style={{ animationDelay: '1.7s' }} />

        {/* Massive White Flash (폭발 빛무리) */}
        <div className="bigbang-flash" />
      </div>
    </div>
  );
}
