export const ObservatorySvg = ({ className }: { className?: string }) => {
  return (
    <svg
      viewBox="0 0 400 400"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      shapeRendering="geometricPrecision"
    >
      <defs>
        <linearGradient id="dome-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="50%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>

        <linearGradient id="slit-gradient" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#0ea5e9" />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>

        <radialGradient id="lens-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(56, 189, 248, 0.8)" />
          <stop offset="100%" stopColor="rgba(56, 189, 248, 0)" />
        </radialGradient>

        <filter id="observatory-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="8" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Decorative Starscape around the observatory */}
      <circle cx="50" cy="50" r="2.5" fill="#bae6fd" opacity="0.8" className="observatory-detail" />
      <circle cx="350" cy="80" r="1.5" fill="#bae6fd" opacity="0.6" className="observatory-detail" />
      <circle cx="80" cy="180" r="2" fill="#bae6fd" opacity="0.5" className="observatory-detail" />
      <circle cx="150" cy="80" r="1" fill="#bae6fd" opacity="0.4" className="observatory-detail" />
      <circle cx="320" cy="150" r="2.5" fill="#bae6fd" opacity="0.7" className="observatory-detail" />

      {/* Base Building Structure */}
      <rect x="50" y="250" width="300" height="150" fill="url(#dome-gradient)" />
      
      {/* Observatory Door */}
      <rect x="170" y="320" width="60" height="80" rx="4" fill="#020617" />
      <rect x="175" y="325" width="50" height="75" rx="2" fill="url(#slit-gradient)" />
      <rect x="198" y="325" width="4" height="75" fill="#0f172a" />
      <circle cx="192" cy="365" r="2" fill="#38bdf8" />
      <circle cx="208" cy="365" r="2" fill="#38bdf8" />
      
      {/* Dome Base Ring */}
      <rect x="30" y="240" width="340" height="20" rx="4" fill="#0f172a" />
      <rect x="40" y="245" width="320" height="10" fill="#334155" opacity="0.3" />

      {/* The Dome Sphere */}
      <path d="M 50 240 A 150 150 0 0 1 350 240 Z" fill="url(#dome-gradient)" />

      {/* Opening Slit / Outer Window */}
      <path d="M 120 240 A 80 150 0 0 1 280 240 Z" fill="#020617" />
      
      {/* Internal Lens / Aperture inside the slit */}
      <circle cx="200" cy="150" r="60" fill="url(#lens-glow)" filter="url(#observatory-glow)" className="observatory-lens-core opacity-80" />
      <circle cx="200" cy="150" r="20" fill="#ffffff" filter="url(#observatory-glow)" className="observatory-lens-center" />
      <circle cx="200" cy="150" r="45" stroke="#38bdf8" strokeWidth="2" fill="none" opacity="0.5" className="observatory-lens-ring" />
      
      {/* Slit Doors (Partially open) */}
      <path d="M 100 240 A 100 150 0 0 1 180 95 L 180 240 Z" fill="#0f172a" opacity="0.9" />
      <path d="M 300 240 A 100 150 0 0 0 220 95 L 220 240 Z" fill="#0f172a" opacity="0.9" />

      {/* Reflection Highlight on Dome */}
      <path d="M 70 240 A 130 130 0 0 1 150 120" stroke="#ffffff" strokeWidth="4" fill="none" opacity="0.15" strokeLinecap="round" />

      {/* Lights / Details on base */}
      <circle cx="80" cy="270" r="3" fill="#38bdf8" filter="url(#observatory-glow)" />
      <circle cx="320" cy="270" r="3" fill="#ef4444" filter="url(#observatory-glow)" />
      
      <rect x="100" y="280" width="200" height="4" rx="2" fill="#334155" opacity="0.5" />
      <rect x="120" y="300" width="160" height="4" rx="2" fill="#334155" opacity="0.5" />
      <rect x="140" y="320" width="120" height="4" rx="2" fill="#334155" opacity="0.5" />
    </svg>
  );
};
