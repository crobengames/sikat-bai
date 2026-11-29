import { useCallback, useEffect, useState } from 'react';
import type {
  FeedStats,
  LanguageOption,
  SyncMode,
  VideoItem,
  VideosFeedResponse,
} from '../types/video';

interface FeedState {
  videos: VideoItem[];
  languages: LanguageOption[];
  updatedAt: string | null;
  isSampleData: boolean;
  syncMode: SyncMode | null;
  stats: FeedStats | null;
  isLoading: boolean;
  error: string | null;
}

export function useFeedData() {
  const [state, setState] = useState<FeedState>({
    videos: [],
    languages: [],
    updatedAt: null,
    isSampleData: false,
    syncMode: null,
    stats: null,
    isLoading: true,
    error: null,
  });

  const loadFeed = useCallback(async () => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }));
    try {
      const [videosRes, languagesRes] = await Promise.all([
        fetch('./data/videos.json', { cache: 'no-cache' }),
        fetch('./data/languages.json', { cache: 'no-cache' }),
      ]);

      if (!videosRes.ok || !languagesRes.ok) {
        throw new Error('Could not load feed data from static JSON files.');
      }

      const feedData = (await videosRes.json()) as VideosFeedResponse;
      const languagesData = (await languagesRes.json()) as LanguageOption[];

      setState({
        videos: Array.isArray(feedData.videos) ? feedData.videos : [],
        languages: Array.isArray(languagesData) ? languagesData : [],
        updatedAt: feedData.updatedAt ?? null,
        isSampleData: Boolean(feedData.isSampleData),
        syncMode: feedData.syncMode ?? null,
        stats: feedData.stats ?? null,
        isLoading: false,
        error: null,
      });
    } catch (err) {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: err instanceof Error ? err.message : 'Failed to load videos.',
      }));
    }
  }, []);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  return { ...state, reload: loadFeed };
}
