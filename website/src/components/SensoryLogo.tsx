import React from 'react';

interface SensoryLogoProps {
  className?: string;
}

export const SensoryLogo: React.FC<SensoryLogoProps> = ({ className = 'h-9 w-9' }) => (
  <div
    className={`overflow-hidden rounded-xl border border-[#DCE5F2] bg-white p-0.5 shadow-2xs ${className}`}
  >
    <img
      src="/images/sensory-steps-logo.png"
      alt="Sensory Steps Logo"
      className="h-full w-full object-contain"
    />
  </div>
);
