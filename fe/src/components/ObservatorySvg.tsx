export const ObservatorySvg = ({ className }: { className?: string }) => {
  return (
    <svg
      viewBox="0 0 400 300"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      shapeRendering="geometricPrecision"
      preserveAspectRatio="xMidYMax slice"
    >
      <defs>
        <linearGradient id="rim-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#312e81" />
          <stop offset="15%" stopColor="#4338ca" />
          <stop offset="35%" stopColor="#a5b4fc" />
          <stop offset="50%" stopColor="#312e81" />
          <stop offset="85%" stopColor="#a5b4fc" />
          <stop offset="100%" stopColor="#1e1b4b" />
        </linearGradient>
        
        <linearGradient id="base-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#312e81" />
          <stop offset="50%" stopColor="#1e1b4b" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>

        <path id="dome-clip" d="M 50 250 A 150 150 0 0 1 350 250 Z" />
      </defs>

      {/* The base cylinder */}
      <rect x="45" y="262" width="310" height="40" fill="url(#base-gradient)" />
      
      {/* The metallic rim/ring holding the dome */}
      <rect x="35" y="248" width="330" height="14" rx="2" fill="url(#rim-gradient)" />

      {/* The dome body (lighter left side) */}
      <use href="#dome-clip" fill="#3730A3" />

      {/* The dome shadow slice (darker right side) */}
      <clipPath id="dome-mask">
        <use href="#dome-clip" />
      </clipPath>

      <g clipPath="url(#dome-mask)">
        {/* Start bottom center, curve up-right, fill the entire right piece */}
        <path d="M 120 250 A 180 150 0 0 1 250 100 L 400 100 L 400 300 Z" fill="#1E1B4B" />
      </g>
    </svg>
  );
};
