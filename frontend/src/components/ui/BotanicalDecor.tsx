import React from "react";

export function BotanicalWatermark({ className = "w-28 h-28" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none opacity-35 ${className}`}
    >
      <g transform="translate(80, 82)">
        {[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((deg) => (
          <ellipse
            key={deg}
            cx="0"
            cy="-28"
            rx="10"
            ry="24"
            fill="currentColor"
            transform={`rotate(${deg})`}
          />
        ))}
        <circle cx="0" cy="0" r="10" fill="white" fillOpacity="0.6" />
      </g>
    </svg>
  );
}

export function FlowerLinesWatermark({ className = "w-24 h-24" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none opacity-25 ${className}`}
    >
      <g transform="translate(72, 74)">
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
          <path
            key={deg}
            d="M0 -8 C6 -22, 6 -36, 0 -46 C-6 -36, -6 -22, 0 -8 Z"
            fill="currentColor"
            transform={`rotate(${deg})`}
          />
        ))}
      </g>
    </svg>
  );
}
