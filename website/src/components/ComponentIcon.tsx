import React from 'react';
import {
  BatteryCharging,
  Cable,
  Camera,
  Cpu,
  Eye,
  Glasses,
  Headphones,
  Mic,
  Zap,
} from 'lucide-react';

interface ComponentIconProps {
  id: string;
  className?: string;
}

export const ComponentIcon: React.FC<ComponentIconProps> = ({ id, className = 'h-4 w-4' }) => {
  switch (id) {
    case 'frame':
      return <Glasses className={className} />;
    case 'camera':
      return <Camera className={className} />;
    case 'ribbon':
      return <Cable className={className} />;
    case 'pi':
      return <Cpu className={className} />;
    case 'touch_mic':
      return <Mic className={className} />;
    case 'battery':
      return <BatteryCharging className={className} />;
    case 'wiring':
      return <Zap className={className} />;
    case 'earbuds':
      return <Headphones className={className} />;
    default:
      return <Eye className={className} />;
  }
};
