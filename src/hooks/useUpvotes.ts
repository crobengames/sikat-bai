import { useCallback, useState } from 'react';

const UPVOTES_STORAGE_KEY = 'sikat-bai-upvotes';

function loadSavedUpvotes(): Set<string> {
  try {
    const raw = localStorage.getItem(UPVOTES_STORAGE_KEY);
    if (!raw) {
      return new Set();
    }
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((item): item is string => typeof item === 'string'));
    }
  } catch {
    // Ignore storage or JSON errors
  }
  return new Set();
}

export function useUpvotes() {
  const [upvotedIds, setUpvotedIds] = useState<Set<string>>(loadSavedUpvotes);

  const toggleUpvote = useCallback((videoId: string) => {
    setUpvotedIds((prev) => {
      const next = new Set(prev);
      if (next.has(videoId)) {
        next.delete(videoId);
      } else {
        next.add(videoId);
      }
      try {
        localStorage.setItem(UPVOTES_STORAGE_KEY, JSON.stringify([...next]));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const isUpvoted = useCallback(
    (videoId: string) => upvotedIds.has(videoId),
    [upvotedIds],
  );

  return { upvotedIds, toggleUpvote, isUpvoted };
}
