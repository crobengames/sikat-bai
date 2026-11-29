import { useMemo, useState } from 'react';
import { AlertCircle, Radio, RefreshCw, Sparkles, X } from 'lucide-react';
import { FilterBar } from './components/FilterBar';
import { Header } from './components/Header';
import { InfoModal, type InfoModalMode } from './components/InfoModal';
import { VideoCard } from './components/VideoCard';
import { VideoModal } from './components/VideoModal';
import { PLATFORM_MAP } from './constants/platforms';
import { useFeedData } from './hooks/useFeedData';
import { useTheme } from './hooks/useTheme';
import { useUpvotes } from './hooks/useUpvotes';
import type { PlatformId, SortOption, SyncMode, VideoItem } from './types/video';
import { filterAndSortVideos } from './utils/filterVideos';
import { formatRelativeDate } from './utils/format';

const SYNC_MODE_LABELS: Record<SyncMode, string> = {
  multi_platform: 'Multi-Platform Sync',
  youtube_hybrid: 'YouTube Search + Watchlist',
  youtube_api: 'YouTube Data API',
  rss_fallback: 'YouTube RSS Fallback',
  tiktok_apify: 'TikTok Cebuano Sync',
  facebook_apify: 'Facebook Reels Sync',
  curated_only: 'Curated Links',
  sample: 'Sample Demo',
};

function formatSyncModeLabel(syncMode: SyncMode, activeConnectors?: PlatformId[]): string {
  if (syncMode === 'multi_platform' && activeConnectors && activeConnectors.length >= 2) {
    return activeConnectors
      .map((id) => PLATFORM_MAP[id]?.name ?? id)
      .join(' + ');
  }
  return SYNC_MODE_LABELS[syncMode];
}

export function App() {
  const { theme, toggleTheme } = useTheme();
  const { upvotedIds, toggleUpvote, isUpvoted } = useUpvotes();
  const {
    videos,
    languages,
    updatedAt,
    isSampleData,
    syncMode,
    stats,
    isLoading,
    error,
    reload,
  } = useFeedData();

  const [selectedLanguage, setSelectedLanguage] = useState<string>('ceb');
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformId | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('trending');
  const [query, setQuery] = useState<string>('');
  const [showSampleBanner, setShowSampleBanner] = useState<boolean>(true);
  const [previewVideo, setPreviewVideo] = useState<VideoItem | null>(null);
  const [infoModalMode, setInfoModalMode] = useState<InfoModalMode>(null);

  const filteredVideos = useMemo(
    () =>
      filterAndSortVideos(videos, {
        language: selectedLanguage,
        platform: selectedPlatform,
        query,
        sort: sortBy,
        upvotedIds,
      }),
    [videos, selectedLanguage, selectedPlatform, query, sortBy, upvotedIds],
  );

  const hasActiveFilters =
    selectedLanguage !== 'ceb' ||
    selectedPlatform !== 'all' ||
    sortBy !== 'trending' ||
    query.trim().length > 0;

  const resetFilters = () => {
    setSelectedLanguage('ceb');
    setSelectedPlatform('all');
    setSortBy('trending');
    setQuery('');
  };

  return (
    <div className="min-h-screen bg-light-canvas text-brand-charcoal transition-colors dark:bg-dark-canvas dark:text-[#f5f5f5]">
      <Header
        query={query}
        onQueryChange={setQuery}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenAbout={() => setInfoModalMode('about')}
        onOpenStatus={() => setInfoModalMode('status')}
      />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {isSampleData && showSampleBanner && (
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-brand-blue/30 bg-brand-blue/10 px-4 py-3 text-xs text-[#1f1f1f] dark:text-[#f5f5f5]">
            <div className="flex items-start gap-2.5">
              <Sparkles
                className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue dark:text-brand-blue-tint"
                aria-hidden="true"
              />
              <p className="leading-relaxed">
                <strong>Phase 1 Demo Feed:</strong> You are viewing curated
                sample data across all 6 platforms (defaulting to{' '}
                <strong>Cebuano</strong>). Live YouTube Shorts syncing via
                GitHub Actions arrives in Phase 2.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSampleBanner(false)}
              aria-label="Dismiss sample data notice"
              className="rounded-lg p-1 text-[#666666] hover:bg-black/5 dark:text-[#b3b3b3] dark:hover:bg-white/10"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {!isSampleData && !isLoading && !error && updatedAt && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand-green/30 bg-brand-green/10 px-4 py-2.5 text-xs text-[#1f1f1f] dark:text-[#f5f5f5]">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-green opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-brand-green" />
              </span>
              <Radio
                className="h-3.5 w-3.5 text-brand-green dark:text-brand-green-tint"
                aria-hidden="true"
              />
              <span title={`Last synced: ${new Date(updatedAt).toLocaleString()}`}>
                <strong className="text-brand-green dark:text-brand-green-tint">
                  Live Feed
                </strong>{' '}
                • Updated {formatRelativeDate(updatedAt)}
              </span>
            </div>
            {syncMode && (
              <span className="rounded-full bg-black/5 px-2.5 py-0.5 text-[11px] font-medium text-[#666666] dark:bg-white/10 dark:text-[#b3b3b3]">
                Source: {formatSyncModeLabel(syncMode, stats?.activeConnectors)}
              </span>
            )}
          </div>
        )}

        <FilterBar
          videos={videos}
          languages={languages}
          selectedLanguage={selectedLanguage}
          onSelectLanguage={setSelectedLanguage}
          selectedPlatform={selectedPlatform}
          onSelectPlatform={setSelectedPlatform}
          sortBy={sortBy}
          onSelectSort={setSortBy}
          filteredCount={filteredVideos.length}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={resetFilters}
          onOpenStatus={() => setInfoModalMode('status')}
        />

        {isLoading && (
          <div
            aria-label="Loading videos"
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {Array.from({ length: 8 }).map((_, index) => (
              <div
                key={index}
                className="h-[420px] animate-pulse rounded-2xl border border-light-border bg-light-card dark:border-brand-charcoal dark:bg-dark-card"
              />
            ))}
          </div>
        )}

        {!isLoading && error && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#ef4444]/40 bg-[#ef4444]/10 p-8 text-center">
            <AlertCircle className="mb-2 h-8 w-8 text-[#ef4444]" aria-hidden="true" />
            <p className="text-sm font-semibold">{error}</p>
            <button
              type="button"
              onClick={() => void reload()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand-blue px-4 py-2 text-xs font-semibold text-white hover:bg-brand-blue-hover"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {!isLoading && !error && filteredVideos.length === 0 && (
          <div className="rounded-2xl border border-light-border bg-light-card p-10 text-center dark:border-brand-charcoal dark:bg-dark-card">
            {selectedPlatform !== 'all' ? (
              <>
                <p className="text-base font-bold text-[#1f1f1f] dark:text-[#f5f5f5]">
                  No live videos for {PLATFORM_MAP[selectedPlatform].name} yet
                </p>
                <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-[#666666] dark:text-[#b3b3b3]">
                  {PLATFORM_MAP[selectedPlatform].syncNote}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPlatform('all')}
                    className="rounded-xl bg-brand-orange px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-orange-hover"
                  >
                    View All Platforms
                  </button>
                  <button
                    type="button"
                    onClick={() => setInfoModalMode('status')}
                    className="rounded-xl border border-light-border bg-light-canvas px-4 py-2 text-xs font-semibold text-brand-charcoal transition hover:border-brand-blue hover:text-brand-blue dark:border-brand-charcoal dark:bg-dark-elevated dark:text-[#f5f5f5]"
                  >
                    Feed Status
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-base font-bold text-[#1f1f1f] dark:text-[#f5f5f5]">
                  No videos match your current filters
                </p>
                <p className="mt-1 text-xs text-[#666666] dark:text-[#b3b3b3]">
                  Try clearing your search or viewing All Languages.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 rounded-xl bg-brand-orange px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-orange-hover"
                >
                  Reset to Cebuano Default
                </button>
              </>
            )}
          </div>
        )}

        {!isLoading && !error && filteredVideos.length > 0 && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredVideos.map((video, index) => (
              <VideoCard
                key={video.id}
                video={video}
                rank={index + 1}
                isUpvoted={isUpvoted(video.id)}
                onToggleUpvote={toggleUpvote}
                onPreview={setPreviewVideo}
              />
            ))}
          </div>
        )}
      </main>

      <footer className="mt-10 border-t border-light-border py-6 text-center text-xs text-[#666666] dark:border-brand-charcoal dark:text-[#b3b3b3]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6">
          <p>
            <strong>sikat-bai</strong> • Open-source, 99.9% vibe-coded experiment (MIT License)
          </p>
          <div className="flex items-center gap-3">
            {updatedAt && (
              <span>
                Snapshot: {new Date(updatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
            )}
            <div className="flex items-center gap-1.5" aria-label="Brand color palette">
              <span className="h-3 w-3 rounded-full bg-brand-blue" title="#3771c8" />
              <span className="h-3 w-3 rounded-full bg-brand-green" title="#00aa00" />
              <span className="h-3 w-3 rounded-full bg-brand-orange" title="#ff6600" />
              <span className="h-3 w-3 rounded-full bg-brand-charcoal" title="#434343" />
            </div>
          </div>
        </div>
      </footer>

      <VideoModal
        video={previewVideo}
        isUpvoted={previewVideo ? isUpvoted(previewVideo.id) : false}
        onToggleUpvote={toggleUpvote}
        onClose={() => setPreviewVideo(null)}
      />

      <InfoModal
        mode={infoModalMode}
        onClose={() => setInfoModalMode(null)}
        updatedAt={updatedAt}
        syncMode={syncMode}
        filteredOutCount={stats?.filteredOutCount}
        activeConnectors={stats?.activeConnectors}
      />
    </div>
  );
}

export default App;
