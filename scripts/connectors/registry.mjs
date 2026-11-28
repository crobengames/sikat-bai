import { facebookConnector } from './facebook-connector.mjs';
import { tiktokConnector } from './tiktok-connector.mjs';
import { youtubeConnector } from './youtube-connector.mjs';

export const ACTIVE_CONNECTORS = [youtubeConnector, tiktokConnector, facebookConnector];

export const PLATFORM_STATUS_SUMMARY = {
  youtube_shorts: 'active',
  tiktok: 'optional_apify',
  instagram_reels: 'api_restricted',
  facebook_reels: 'optional_apify',
  x: 'api_restricted',
  threads: 'api_restricted',
};
