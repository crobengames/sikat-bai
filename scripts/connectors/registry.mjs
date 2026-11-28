import { youtubeConnector } from './youtube-connector.mjs';

export const ACTIVE_CONNECTORS = [youtubeConnector];

export const PLATFORM_STATUS_SUMMARY = {
  youtube_shorts: 'active',
  tiktok: 'api_restricted',
  instagram_reels: 'api_restricted',
  facebook_reels: 'api_restricted',
  x: 'api_restricted',
  threads: 'api_restricted',
};
