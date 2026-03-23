import React from 'react';

const TelescopeIllustration: React.FC = () => {
  return (
    <svg viewBox="0 0 500 500" className="w-full h-full drop-shadow-[0_0_20px_rgba(56,189,248,0.2)]">
      <defs>
        {/* Gradients to simulate 3D metal and glass */}
        <linearGradient id="tripodLight" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#4a5568" />
          <stop offset="50%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        
        <linearGradient id="tripodDark" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="50%" stopColor="#334155" />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>

        <linearGradient id="whiteTube" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="20%" stopColor="#f1f5f9" />
          <stop offset="80%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#64748b" />
        </linearGradient>

        <linearGradient id="blackTube" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="30%" stopColor="#1e293b" />
          <stop offset="70%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>
        
        <radialGradient id="lensGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="70%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="transparent" />
        </radialGradient>
      </defs>

      {/* Floating animation group */}
      <g className="animate-[pulse_6s_ease-in-out_infinite]" transform="translate(0, 30)">
        
        {/* --- Tripod --- */}
        {/* Back Leg */}
        <polygon points="250,280 260,280 320,490 305,490" fill="url(#tripodDark)" />
        {/* Left Leg */}
        <polygon points="235,290 245,290 130,490 110,490" fill="url(#tripodLight)" />
        {/* Right Leg */}
        <polygon points="265,290 275,290 390,490 370,490" fill="url(#tripodLight)" />
        
        {/* Leg Braces (Center Connector) */}
        <polygon points="205,390 295,390 290,400 210,400" fill="url(#tripodDark)" />
        <circle cx="250" cy="395" r="10" fill="url(#blackTube)" />
        
        {/* Mount Base */}
        <path d="M 230,270 L 270,270 L 285,300 L 215,300 Z" fill="url(#tripodLight)" />
        
        {/* Mount Swivel (Circles) */}
        <circle cx="250" cy="250" r="30" fill="url(#blackTube)" />
        <circle cx="250" cy="250" r="18" fill="url(#tripodLight)" />
        <circle cx="250" cy="250" r="8" fill="url(#blackTube)" />

        {/* --- The Telescope Assembly (Slanted 35 degrees) --- */}
        <g transform="rotate(-35, 250, 250)">
          
          {/* Main White Tube */}
          <rect x="110" y="215" width="280" height="70" rx="4" fill="url(#whiteTube)" />
          
          {/* Secondary Layering on Tube for 3D Specular Highlight effect */}
          <rect x="110" y="220" width="280" height="15" fill="rgba(255,255,255,0.7)" />
          
          {/* Front Dew Shield (Black) */}
          <rect x="390" y="210" width="60" height="80" rx="3" fill="url(#blackTube)" />
          
          {/* Inner Lens Depth */}
          <ellipse cx="450" cy="250" rx="6" ry="38" fill="#020617" />
          <ellipse cx="450" cy="250" rx="3" ry="34" fill="url(#lensGlow)" className="animate-[pulse_2s_infinite]" />
          
          {/* Back End Base (Black) */}
          <rect x="70" y="220" width="40" height="60" rx="2" fill="url(#blackTube)" />
          
          {/* Diagonal Mirror Housing */}
          <polygon points="70,250 40,250 30,270 70,270" fill="url(#tripodLight)" />
          
          {/* Eyepiece Attachment */}
          <rect x="35" y="220" width="15" height="30" rx="2" fill="url(#blackTube)" />
          {/* Eyepiece Lens */}
          <rect x="30" y="215" width="25" height="5" fill="url(#lensGlow)" opacity="0.8" />

          {/* Finder Scope */}
          <rect x="250" y="180" width="90" height="18" rx="2" fill="url(#blackTube)" />
          <rect x="340" y="175" width="15" height="28" rx="2" fill="url(#blackTube)" />
          {/* Finder Scope mounts */}
          <rect x="270" y="198" width="6" height="17" fill="url(#tripodLight)" />
          <rect x="310" y="198" width="6" height="17" fill="url(#tripodLight)" />
          
          {/* Decorative Tube Rings & Mount Plate */}
          <rect x="160" y="210" width="10" height="80" fill="url(#blackTube)" />
          <rect x="330" y="210" width="10" height="80" fill="url(#blackTube)" />
          
          {/* Plate connecting rings to the swivel base */}
          <rect x="165" y="285" width="170" height="10" fill="url(#tripodLight)" />
        </g>
      </g>
    </svg>
  );
};

export default TelescopeIllustration;
