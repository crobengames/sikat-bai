import {
  AtSign,
  Camera,
  Clapperboard,
  Film,
  MessageSquare,
  Play,
} from 'lucide-react';
import type { PlatformId } from '../types/video';

interface PlatformIconProps {
  platform: PlatformId;
  className?: string;
}

export function PlatformIcon({ platform, className = 'h-4 w-4' }: PlatformIconProps) {
  switch (platform) {
    case 'youtube_shorts':
      return <Play className={className} aria-hidden="true" />;
    case 'tiktok':
      return <Film className={className} aria-hidden="true" />;
    case 'instagram_reels':
      return <Camera className={className} aria-hidden="true" />;
    case 'facebook_reels':
      return <Clapperboard className={className} aria-hidden="true" />;
    case 'x':
      return <MessageSquare className={className} aria-hidden="true" />;
    case 'threads':
      return <AtSign className={className} aria-hidden="true" />;
  }
}
