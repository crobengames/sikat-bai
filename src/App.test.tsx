import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import type { LanguageOption, VideosFeedResponse } from './types/video';

const MOCK_LANGUAGES: LanguageOption[] = [
  { code: 'ceb', label: 'Cebuano', nativeLabel: 'Sinugboanon / Bisaya', isDefault: true },
  { code: 'tl', label: 'Tagalog', nativeLabel: 'Filipino / Tagalog', isDefault: false },
];

const MOCK_FEED: VideosFeedResponse = {
  updatedAt: '2026-11-27T12:00:00Z',
  isSampleData: true,
  videos: [
    {
      id: 'v-ceb-1',
      platform: 'youtube_shorts',
      url: 'https://www.youtube.com/shorts/demo1',
      title: 'Cebuano Midnight Lechon Run',
      creator: { name: 'Kuya Jun', handle: '@kuyajuncebu' },
      primaryLanguage: 'ceb',
      languages: ['ceb', 'en'],
      tags: ['#bisaya', '#cebufood'],
      metrics: { views: 100000, likes: 5000, communityUpvotes: 42 },
      trendingScore: 98,
      isRising: true,
      source: 'youtube_api',
      publishedAt: '2026-11-27T05:00:00Z',
      addedAt: '2026-11-27T06:00:00Z',
    },
    {
      id: 'v-ceb-2',
      platform: 'tiktok',
      url: 'https://www.tiktok.com/@bisayabytes/video/2',
      title: 'Colon Street Coffee Sketch',
      creator: { name: 'Bisaya Bytes', handle: '@bisayabytes' },
      primaryLanguage: 'ceb',
      languages: ['ceb'],
      tags: ['#bisayahumor'],
      metrics: { views: 85000, likes: 4100, communityUpvotes: 30 },
      trendingScore: 90,
      isRising: false,
      source: 'community_submission',
      publishedAt: '2026-11-26T12:00:00Z',
      addedAt: '2026-11-26T14:00:00Z',
    },
    {
      id: 'v-tl-1',
      platform: 'instagram_reels',
      url: 'https://www.instagram.com/reel/demo3/',
      title: 'Manila Merienda Tour',
      creator: { name: 'Manila Bites', handle: '@manilabites' },
      primaryLanguage: 'tl',
      languages: ['tl'],
      tags: ['#tagalog'],
      metrics: { views: 120000, likes: 6200, communityUpvotes: 55 },
      trendingScore: 95,
      isRising: true,
      source: 'curated_watchlist',
      publishedAt: '2026-11-27T04:00:00Z',
      addedAt: '2026-11-27T05:00:00Z',
    },
  ],
};

function mockFetchSuccess() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('languages.json')) {
        return new Response(JSON.stringify(MOCK_LANGUAGES), { status: 200 });
      }
      if (url.includes('videos.json')) {
        return new Response(JSON.stringify(MOCK_FEED), { status: 200 });
      }
      return new Response('Not found', { status: 404 });
    }),
  );
}

describe('App', () => {
  beforeEach(() => {
    document.documentElement.classList.add('dark');
    mockFetchSuccess();
  });

  it('defaults to Cebuano language filter on initial load', async () => {
    render(<App />);

    expect(
      await screen.findByRole('button', { name: 'Cebuano Midnight Lechon Run' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Colon Street Coffee Sketch' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Manila Merienda Tour' }),
    ).not.toBeInTheDocument();

    const cebuanoButton = screen.getByRole('button', { name: /Cebuano 2/i });
    expect(cebuanoButton).toHaveAttribute('aria-pressed', 'true');
  });

  it('filters by language, platform, search, and resets back to Cebuano', async () => {
    render(<App />);
    await screen.findByRole('button', { name: 'Cebuano Midnight Lechon Run' });

    fireEvent.click(screen.getByRole('button', { name: /Tagalog/i }));
    expect(
      screen.getByRole('button', { name: 'Manila Merienda Tour' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Cebuano Midnight Lechon Run' }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /All Languages/i }));
    expect(
      screen.getByRole('button', { name: 'Cebuano Midnight Lechon Run' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Manila Merienda Tour' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /TikTok/i }));
    expect(
      screen.getByRole('button', { name: 'Colon Street Coffee Sketch' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Cebuano Midnight Lechon Run' }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(
      screen.getByRole('button', { name: 'Cebuano Midnight Lechon Run' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Manila Merienda Tour' }),
    ).not.toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(/Search titles/i);
    fireEvent.change(searchInput, { target: { value: 'Lechon' } });
    expect(
      screen.getByRole('button', { name: 'Cebuano Midnight Lechon Run' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Colon Street Coffee Sketch' }),
    ).not.toBeInTheDocument();
  });

  it('toggles dark/light theme, upvotes a video, and opens fallback preview modal', async () => {
    render(<App />);
    await screen.findByRole('button', { name: 'Cebuano Midnight Lechon Run' });

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Toggle color theme/i }));
    await waitFor(() => {
      expect(document.documentElement.classList.contains('dark')).toBe(false);
    });

    const upvoteBtn = screen.getByRole('button', {
      name: /Upvote Cebuano Midnight Lechon Run/i,
    });
    expect(upvoteBtn).toHaveTextContent('42');
    fireEvent.click(upvoteBtn);
    expect(upvoteBtn).toHaveTextContent('43');

    fireEvent.click(
      screen.getByRole('button', { name: 'Preview Cebuano Midnight Lechon Run' }),
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Graceful Fallback Preview Card/i)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Open on YouTube Shorts/i }),
    ).toHaveAttribute('href', 'https://www.youtube.com/shorts/demo1');
  });

  it('renders live feed status, vertical YouTube iframe embed, and API-restricted status modal', async () => {
    const liveFeed: VideosFeedResponse = {
      updatedAt: '2026-11-27T11:00:00Z',
      isSampleData: false,
      syncMode: 'youtube_hybrid',
      stats: {
        filteredOutCount: 3,
        activeConnectors: ['youtube_shorts'],
      },
      videos: [
        {
          ...MOCK_FEED.videos[0],
          metrics: {
            ...MOCK_FEED.videos[0].metrics,
            viewsPerHour: 2400,
          },
          embedUrl: 'https://www.youtube-nocookie.com/embed/demo1',
          thumbnailUrl: 'https://i.ytimg.com/vi/demo1/hqdefault.jpg',
        },
      ],
    };

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('languages.json')) {
          return new Response(JSON.stringify(MOCK_LANGUAGES), { status: 200 });
        }
        return new Response(JSON.stringify(liveFeed), { status: 200 });
      }),
    );

    render(<App />);

    expect(await screen.findByText(/Live Feed/i)).toBeInTheDocument();
    expect(screen.getByText(/Source: YouTube Search \+ Watchlist/i)).toBeInTheDocument();
    expect(screen.queryByText(/Phase 1 Demo Feed/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /YT Shorts/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Threads/i })).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Preview Cebuano Midnight Lechon Run' }),
    );
    const iframe = screen.getByTitle('Cebuano Midnight Lechon Run');
    expect(iframe).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/demo1',
    );
    expect(screen.getByText(/2\.4K\/hr/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Close preview modal/i }));

    fireEvent.click(screen.getByRole('button', { name: /5 API-restricted/i }));
    expect(
      screen.getByText(/Feed Status & Platform Coverage/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Live Auto-Sync/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Optional Setup/i)).toHaveLength(2);
    expect(screen.getAllByText(/API Restricted/i)).toHaveLength(3);
    expect(screen.getByText(/3 low-quality or blocked items/i)).toBeInTheDocument();
  });

  it('renders multi-platform YouTube Shorts + TikTok + Facebook Reels feed, embed previews, and status modal', async () => {
    const multiPlatformFeed: VideosFeedResponse = {
      updatedAt: '2026-11-28T11:00:00Z',
      isSampleData: false,
      syncMode: 'multi_platform',
      stats: {
        filteredOutCount: 1,
        activeConnectors: ['youtube_shorts', 'tiktok', 'facebook_reels'],
      },
      videos: [
        {
          ...MOCK_FEED.videos[0],
          embedUrl: 'https://www.youtube-nocookie.com/embed/demo1',
        },
        {
          id: 'tt-7441111111111111111',
          platform: 'tiktok',
          url: 'https://www.tiktok.com/@almoralde/video/7441111111111111111',
          embedUrl: 'https://www.tiktok.com/embed/v2/7441111111111111111',
          title: 'Bisaya Conyo Weekend Skit',
          creator: { name: 'Al Moralde', handle: '@almoralde' },
          primaryLanguage: 'ceb',
          languages: ['ceb', 'en'],
          tags: ['#bisayangdako', '#cebu'],
          metrics: {
            views: 64000,
            likes: 4800,
            viewsPerHour: 1600,
            playToFollowerRatio: 5.2,
            communityUpvotes: 12,
          },
          trendingScore: 94,
          isRising: true,
          discoverySignals: ['Curated Creator: Al Moralde', 'Breakout: 5.2x followers'],
          source: 'curated_watchlist',
          publishedAt: '2026-11-28T06:00:00Z',
          addedAt: '2026-11-28T11:00:00Z',
        },
        {
          id: 'fb-1690132629510778',
          platform: 'facebook_reels',
          url: 'https://www.facebook.com/reel/1690132629510778',
          embedUrl:
            'https://www.facebook.com/plugins/video.php?href=https%3A%2F%2Fwww.facebook.com%2Freel%2F1690132629510778&show_text=false&width=360',
          title: 'Carbon Market Midnight Food Trip',
          creator: { name: 'Sugbo.ph', handle: '@sugboph' },
          primaryLanguage: 'ceb',
          languages: ['ceb', 'en'],
          tags: ['#cebu', '#sugbo'],
          metrics: {
            views: 38000,
            likes: 2400,
            shares: 420,
            viewsPerHour: 1100,
            communityUpvotes: 9,
          },
          trendingScore: 91,
          isRising: true,
          discoverySignals: ['Curated Page: Sugbo.ph'],
          source: 'curated_watchlist',
          publishedAt: '2026-11-28T05:00:00Z',
          addedAt: '2026-11-28T11:00:00Z',
        },
      ],
    };

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('languages.json')) {
          return new Response(JSON.stringify(MOCK_LANGUAGES), { status: 200 });
        }
        return new Response(JSON.stringify(multiPlatformFeed), { status: 200 });
      }),
    );

    render(<App />);

    expect(
      await screen.findByText(/Source: YouTube Shorts \+ TikTok \+ Facebook Reels/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /YT Shorts/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /TikTok/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /FB Reels/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /TikTok/i }));
    expect(screen.getByRole('button', { name: 'Bisaya Conyo Weekend Skit' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Cebuano Midnight Lechon Run' }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Preview Bisaya Conyo Weekend Skit' }),
    );
    const tiktokIframe = screen.getByTitle('Bisaya Conyo Weekend Skit');
    expect(tiktokIframe).toHaveAttribute(
      'src',
      'https://www.tiktok.com/player/v1/7441111111111111111?controls=1&description=1&music_info=1',
    );
    expect(tiktokIframe).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    expect(screen.getByText(/Breakout: 5\.2x followers/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Close preview modal/i }));

    fireEvent.click(screen.getByRole('button', { name: /FB Reels/i }));
    expect(screen.getByRole('button', { name: 'Carbon Market Midnight Food Trip' })).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Preview Carbon Market Midnight Food Trip' }),
    );
    const fbIframe = screen.getByTitle('Carbon Market Midnight Food Trip');
    expect(fbIframe).toHaveAttribute(
      'src',
      'https://www.facebook.com/plugins/video.php?href=https%3A%2F%2Fwww.facebook.com%2Freel%2F1690132629510778&show_text=false&width=360',
    );
    fireEvent.click(screen.getByRole('button', { name: /Close preview modal/i }));

    fireEvent.click(screen.getByRole('button', { name: /3 API-restricted/i }));
    expect(screen.getAllByText(/Live Auto-Sync/i)).toHaveLength(3);
    expect(screen.getAllByText(/API Restricted/i)).toHaveLength(3);
  });
});
