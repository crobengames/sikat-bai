export function formatCompactNumber(value?: number): string {
  if (value === undefined || Number.isNaN(value)) {
    return '—';
  }
  if (value < 1_000) {
    return String(value);
  }
  if (value < 1_000_000) {
    const formatted = (value / 1_000).toFixed(value >= 100_000 ? 0 : 1);
    return `${formatted.replace(/\.0$/, '')}K`;
  }
  const formatted = (value / 1_000_000).toFixed(1);
  return `${formatted.replace(/\.0$/, '')}M`;
}

export function formatDuration(seconds?: number): string {
  if (!seconds || seconds <= 0) {
    return '';
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatRelativeDate(isoDate: string, now: Date = new Date()): string {
  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) {
    return '';
  }
  const diffMs = now.getTime() - target.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

  if (diffHours < 1) {
    const diffMins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
    return `${diffMins}m ago`;
  }
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays <= 14) {
    return `${diffDays}d ago`;
  }
  return target.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
