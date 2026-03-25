import { useEffect, useState, useRef } from 'react';
import './BigBangTransition.css';

interface BigBangTransitionProps {
  isActive: boolean;
  isReady: boolean; // API 로드 완료 신호
  originX?: number;
  originY?: number;
  onAnimationTriggerNavigate: () => void;
  onAnimationComplete: () => void;
}

export default function BigBangTransition({ 
  isActive, 
  isReady,
  originX, 
  originY, 
  onAnimationTriggerNavigate,
  onAnimationComplete 
}: BigBangTransitionProps) {
  const [particles, setParticles] = useState<{ x: number, y: number, delay: number }[]>([]);
  const [internalStatus, setInternalStatus] = useState<'gathering' | 'exploding' | 'idle'>('idle');
  
  const navTimerRef = useRef<NodeJS.Timeout | null>(null);
  const finishTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 1. 활성화 시 무한 응축(Gathering) 시작
  useEffect(() => {
    if (isActive && internalStatus === 'idle') {
      setInternalStatus('gathering');
      const newParticles = Array.from({ length: 80 }).map(() => {
        const radius = Math.random() * 500 + 100;
        const angle = Math.random() * Math.PI * 2;
        return {
          x: Math.cos(angle) * radius,
          y: Math.sin(angle) * radius,
          delay: Math.random() * 1.5, // 입자마다 시작 시간 다르게
        };
      });
      setParticles(newParticles);
    }
  }, [isActive, internalStatus]);

  // 2. API 준비 완료(isReady) 시 폭발(Exploding) 시작
  useEffect(() => {
    if (isActive && isReady && internalStatus === 'gathering') {
      setInternalStatus('exploding');

      // 폭발의 절정(화면이 완전히 하얗게 덮이는 약 0.4초 부근)에 화면 컴포넌트 전환 트리거
      navTimerRef.current = setTimeout(() => {
        onAnimationTriggerNavigate();
      }, 350); 

      // 플래시가 완전히 걷히는 시간(약 1.2초)에 오버레이 완전 제거
      finishTimerRef.current = setTimeout(() => {
        setInternalStatus('idle');
        onAnimationComplete();
      }, 1200);
    }

    return () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
      if (finishTimerRef.current) clearTimeout(finishTimerRef.current);
    };
  }, [isActive, isReady, internalStatus, onAnimationTriggerNavigate, onAnimationComplete]);

  // 비활성화 상태면 아무것도 그리지 않음
  if (!isActive && internalStatus === 'idle') return null;

  // 좌표가 없으면 화면 중앙에서 폭발
  const cx = originX !== undefined ? originX : window.innerWidth / 2;
  const cy = originY !== undefined ? originY : window.innerHeight / 2;

  return (
    <div className={`bigbang-overlay ${internalStatus}`}>
      <div className="bigbang-center" style={{ left: cx, top: cy }}>
        
        {/* Core pulsing */}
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

        {/* Shockwaves & Flash (exploding 상태일 때만 CSS로 애니메이션 작동) */}
        {internalStatus === 'exploding' && (
          <>
            <div className="bigbang-shockwave" style={{ animationDelay: '0s' }} />
            <div className="bigbang-shockwave" style={{ animationDelay: '0.15s' }} />
            <div className="bigbang-flash" />
          </>
        )}
      </div>
    </div>
  );
}