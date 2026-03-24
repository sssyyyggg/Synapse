export const TelescopeSvg = ({ className }: { className?: string }) => {
  return (
    <svg
      viewBox="0 0 400 400"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      shapeRendering="geometricPrecision"
    >
      <defs>
        <linearGradient id="silver-tube" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#cbd5e1" />
          <stop offset="20%" stopColor="#f8fafc" />
          <stop offset="50%" stopColor="#94a3b8" />
          <stop offset="80%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>

        <linearGradient id="dark-metal" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="30%" stopColor="#64748b" />
          <stop offset="70%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>

        <linearGradient id="lens-glow" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7dd3fc" />
          <stop offset="50%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>

        <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Decorative Stars */}
      <circle cx="50" cy="50" r="2.5" fill="#bae6fd" opacity="0.8" filter="url(#glow)" className="telescope-detail" />
      <circle cx="350" cy="80" r="1.5" fill="#bae6fd" opacity="0.6" className="telescope-detail" />
      <circle cx="80" cy="340" r="2" fill="#bae6fd" opacity="0.5" className="telescope-detail" />
      <circle cx="150" cy="80" r="1" fill="#bae6fd" opacity="0.4" className="telescope-detail" />

      {/* Tripod */}
      <g transform="translate(200, 270)">

        {/* Center post / Base */}
        <path d="M-18,-15 L18,-15 L15,25 L-15,25 Z" fill="url(#dark-metal)" />

        {/* Mount Axis */}
        <circle cx="0" cy="-20" r="24" fill="url(#silver-tube)" />
        <circle cx="0" cy="-20" r="14" fill="#0f172a" />
        <circle cx="0" cy="-20" r="8" fill="url(#dark-metal)" />
      </g>

      {/* Equatorial Mount & Counterweights */}
      <g transform="translate(200, 250)">
        {/* Rotated to point downwards-right */}
        <g transform="rotate(35)">
          {/* Shaft */}
          <rect x="-6" y="0" width="12" height="80" rx="2" fill="url(#silver-tube)" />
          {/* Counterweight 1 */}
          <rect x="-35" y="35" width="70" height="18" rx="4" fill="url(#dark-metal)" />
          {/* Counterweight 2 */}
          <rect x="-35" y="55" width="70" height="18" rx="4" fill="url(#dark-metal)" />
          {/* Shaft End cap */}
          <path d="M-8,80 L8,80 L10,85 L-10,85 Z" fill="url(#dark-metal)" />
        </g>
      </g>

      {/* Main Telescope Assembly */}
      {/* Rotated to point top-left */}
      <g transform="translate(200, 230) rotate(-42)">

        {/* Cradle / Ring connecting tube to mount */}
        <rect x="-40" y="-40" width="80" height="80" rx="6" fill="url(#dark-metal)" />
        {/* Ring details */}
        <rect x="-42" y="-30" width="84" height="10" rx="2" fill="#334155" />
        <rect x="-42" y="20" width="84" height="10" rx="2" fill="#334155" />

        {/* Main Tube */}
        {/* From y=-160 to y=80 */}
        <rect x="-34" y="-160" width="68" height="240" rx="2" fill="url(#silver-tube)" />

        {/* Reflection Highlight on Tube */}
        <rect x="-15" y="-158" width="8" height="236" fill="#ffffff" opacity="0.4" filter="url(#glow)" />

        {/* Dew shield (Top part) */}
        <path d="M-36,-160 L36,-160 L38,-200 L-38,-200 Z" fill="url(#dark-metal)" />
        <rect x="-39" y="-210" width="78" height="10" rx="2" fill="url(#dark-metal)" />

        {/* Lens Aperture inside Dew Shield */}
        <ellipse cx="0" cy="-210" rx="36" ry="6" fill="url(#lens-glow)" />
        <ellipse cx="0" cy="-210" rx="30" ry="3" fill="#020617" opacity="0.7" />

        {/* Bottom Cap */}
        <rect x="-36" y="80" width="72" height="25" rx="3" fill="url(#dark-metal)" />
        <rect x="-20" y="105" width="40" height="10" fill="url(#dark-metal)" />

        {/* Focuser & Eyepiece Setup */}
        <g transform="translate(0, 115)">
          <path d="M-15,0 L15,0 L12,25 L-12,25 Z" fill="url(#silver-tube)" />
          <rect x="-14" y="25" width="28" height="15" fill="url(#dark-metal)" />

          {/* Diagonal Mirror and Eyepiece angled out */}
          <g transform="translate(0, 40)">
            <polygon points="-10,0 10,0 15,20 -15,20" fill="url(#dark-metal)" />
            <g transform="translate(-10, 10) rotate(50)">
              <rect x="-12" y="-20" width="24" height="20" fill="url(#silver-tube)" />
              <rect x="-14" y="-30" width="28" height="10" rx="2" fill="url(#dark-metal)" />
              <ellipse cx="0" cy="-30" rx="12" ry="4" fill="#020617" className="eyepiece-hole opacity-100" />
            </g>
          </g>
        </g>

        {/* Finder Scope */}
        <g transform="translate(-38, -90)" className="telescope-detail">
          {/* Finder Mount Bracket 1 */}
          <path d="M0,10 L-20,20 L-20,0 Z" fill="url(#dark-metal)" />
          {/* Finder Mount Bracket 2 */}
          <path d="M0,70 L-20,80 L-20,60 Z" fill="url(#dark-metal)" />

          {/* Mini Tube */}
          <rect x="-34" y="-15" width="20" height="110" rx="3" fill="url(#silver-tube)" />
          {/* Objective Lens */}
          <rect x="-36" y="-25" width="24" height="10" rx="2" fill="url(#dark-metal)" />
          <ellipse cx="-24" cy="-25" rx="10" ry="2" fill="url(#lens-glow)" />
          {/* Eyepiece */}
          <rect x="-34" y="95" width="20" height="15" rx="2" fill="url(#dark-metal)" />
          <rect x="-36" y="110" width="24" height="8" rx="2" fill="url(#dark-metal)" />
        </g>
      </g>

      {/* Subtle Lens Flare Effect */}
      <polygon points="95,95 20,20 60,0" fill="#38bdf8" opacity="0.15" filter="url(#glow)" className="telescope-detail" />
      <polygon points="95,95 0,60 20,20" fill="#0ea5e9" opacity="0.1" filter="url(#glow)" className="telescope-detail" />
 
      {/* Light Glints */}
      <circle cx="85" cy="85" r="4" fill="#ffffff" opacity="0.8" filter="url(#glow)" className="telescope-detail" />
      <circle cx="180" cy="220" r="3" fill="#ffffff" opacity="0.6" filter="url(#glow)" className="telescope-detail" />
    </svg>
  );
};
