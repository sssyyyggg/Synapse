import React, { useEffect, useRef } from 'react';

const StarryBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = canvas.offsetWidth;
    let height = canvas.offsetHeight;
    
    // Set internal canvas resolution to match pixel density for sharpness
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const stars: { x: number; y: number; r: number; alpha: number; speed: number; color: string }[] = [];
    const numStars = width < 768 ? 400 : 900; // Responsive star count
    
    // Subtle star color variations
    const colors = ['#ffffff', '#f8fafc', '#e2e8f0', '#cbd5e1', '#dbeafe', '#fef08a'];

    for (let i = 0; i < numStars; i++) {
        stars.push({
            x: Math.random() * width,
            y: Math.random() * height,
            r: Math.random() * 1.5 + 0.1, // Radius between 0.1 and 1.6
            alpha: Math.random(),
            speed: (Math.random() * 0.004) + 0.001, // Slower Twinkle speed
            color: colors[Math.floor(Math.random() * colors.length)]
        });
    }

    let animationFrameId: number;

    const render = () => {
        ctx.clearRect(0, 0, width, height);
        
        stars.forEach(star => {
            ctx.globalAlpha = star.alpha;
            ctx.fillStyle = star.color;
            ctx.beginPath();
            ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
            ctx.fill();

            // Twinkle effect: oscillate alpha
            star.alpha += star.speed;
            if (star.alpha > 1 || star.alpha < 0.1) {
                star.speed = -star.speed;
            }
        });

        animationFrameId = window.requestAnimationFrame(render);
    };

    render();

    const handleResize = () => {
        width = canvas.offsetWidth;
        height = canvas.offsetHeight;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.scale(dpr, dpr);
    };

    window.addEventListener('resize', handleResize);
    
    return () => {
        window.removeEventListener('resize', handleResize);
        window.cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <div className="absolute inset-0 pointer-events-none z-[-2] overflow-hidden bg-[#030712]">
       {/* Nebula / Milky Way Glow Masks to emulate deep space texturing */}
       <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-blue-900/15 rounded-full blur-[140px] mix-blend-screen" />
       <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-indigo-900/15 rounded-full blur-[140px] mix-blend-screen" />
       <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80%] h-[40%] bg-slate-800/20 rounded-full blur-[150px] mix-blend-screen transform -rotate-12" />
       
       {/* Crisp Canvas Stars */}
       <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />
    </div>
  );
};

export default StarryBackground;
