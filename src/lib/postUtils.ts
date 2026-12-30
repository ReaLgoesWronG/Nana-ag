import type { Tables } from '@/types/database';

export type Post = Tables<'posts'>;

export type CardScaleVariant = 'grid' | 'hero';

const SHORT_THRESHOLD = 55;
const LONG_THRESHOLD = 280;

export function scaleFontSize(
  contentLength: number,
  variant: CardScaleVariant = 'grid',
): number {
  const minFont = variant === 'hero' ? 21 : 15.5;
  const maxFont = variant === 'hero' ? 30 : 19;

  if (contentLength <= SHORT_THRESHOLD) return maxFont;
  if (contentLength >= LONG_THRESHOLD) return minFont;
  const ratio = (contentLength - SHORT_THRESHOLD) / (LONG_THRESHOLD - SHORT_THRESHOLD);
  return Math.round((maxFont - ratio * (maxFont - minFont)) * 10) / 10;
}

export function relativeTime(isoDate: string): string {
  const diff = Math.max(0, Date.now() - new Date(isoDate).getTime());
  const seconds = Math.floor(diff / 1000);
  if (seconds < 45) return 'now';
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d`;
  const months = Math.floor(days / 30);
  return `${months}mo`;
}

export function formatCompactCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}
