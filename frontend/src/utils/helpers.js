import { formatDistanceToNow } from 'date-fns';
import { ASSET_BASE_URL } from './env';

/**
 * Format a date into a relative string (e.g. "5 minutes ago").
 */
export function timeAgo(date) {
  if (!date) return '';
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return '';
  return formatDistanceToNow(parsed, { addSuffix: true });
}

/**
 * Extract up to 2 uppercase initials from a full name.
 */
export function getInitials(name) {
  if (!name || typeof name !== 'string') return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const PASTEL_PALETTE = [
  { bg: 'bg-primary-soft', text: 'text-primary', border: 'border-primary/30', hex: '#c4b5fd' },
  { bg: 'bg-accent-soft', text: 'text-accent', border: 'border-accent/30', hex: '#a7f3d0' },
  { bg: 'bg-pink/15', text: 'text-pink', border: 'border-pink/30', hex: '#f9a8d4' },
  { bg: 'bg-peach/15', text: 'text-peach', border: 'border-peach/30', hex: '#fdba74' },
  { bg: 'bg-sky/15', text: 'text-sky', border: 'border-sky/30', hex: '#93c5fd' },
  { bg: 'bg-butter/15', text: 'text-butter', border: 'border-butter/30', hex: '#fde68a' },
];

/**
 * Deterministically map any string to a Pastel Midnight color token set.
 */
export function hashColor(str) {
  if (!str || typeof str !== 'string') return PASTEL_PALETTE[0];
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const idx = Math.abs(hash) % PASTEL_PALETTE.length;
  return PASTEL_PALETTE[idx];
}

/**
 * Return Tailwind badge classes for a subject name.
 */
export function getSubjectColor(subject) {
  const palette = hashColor(subject || 'General');
  return `${palette.bg} ${palette.text} ${palette.border}`;
}

/**
 * Return Tailwind badge classes for task priority.
 */
export function getPriorityColor(priority) {
  const key = String(priority || '').toLowerCase();
  switch (key) {
    case 'high':
    case 'urgent':
      return 'bg-danger/15 text-danger border-danger/30';
    case 'medium':
      return 'bg-warning/15 text-warning border-warning/30';
    case 'low':
      return 'bg-success/15 text-success border-success/30';
    default:
      return 'bg-surface-2 text-text-secondary border-border';
  }
}

/**
 * Return Tailwind badge classes for task or report status.
 */
export function getStatusColor(status) {
  const key = String(status || '').toLowerCase();
  switch (key) {
    case 'completed':
    case 'done':
    case 'resolved':
    case 'accepted':
    case 'approved':
      return 'bg-success/15 text-success border-success/30';
    case 'in-progress':
    case 'in_progress':
    case 'in progress':
    case 'review':
      return 'bg-info/15 text-info border-info/30';
    case 'pending':
    case 'todo':
    case 'to-do':
    case 'open':
      return 'bg-warning/15 text-warning border-warning/30';
    case 'rejected':
    case 'blocked':
    case 'overdue':
    case 'dismissed':
      return 'bg-danger/15 text-danger border-danger/30';
    default:
      return 'bg-surface-2 text-text-secondary border-border';
  }
}

/**
 * Format byte count into human-readable file size.
 */
export function formatFileSize(bytes) {
  if (bytes === 0) return '0 B';
  if (!bytes || Number.isNaN(Number(bytes))) return '';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / Math.pow(1024, i);
  return `${value.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

/**
 * Return a lucide-react icon name & color hint for a filename or mime type.
 */
export function getFileIcon(filenameOrMime) {
  const str = String(filenameOrMime || '').toLowerCase();
  if (str.includes('pdf') || str.endsWith('.pdf')) {
    return { type: 'pdf', label: 'PDF', color: 'text-danger' };
  }
  if (
    str.includes('image') ||
    /\.(png|jpe?g|gif|webp|svg)$/i.test(str)
  ) {
    return { type: 'image', label: 'Image', color: 'text-pink' };
  }
  if (
    str.includes('presentation') ||
    str.includes('powerpoint') ||
    /\.(ppt|pptx)$/i.test(str)
  ) {
    return { type: 'presentation', label: 'Slides', color: 'text-peach' };
  }
  if (
    str.includes('spreadsheet') ||
    str.includes('excel') ||
    /\.(xls|xlsx|csv)$/i.test(str)
  ) {
    return { type: 'spreadsheet', label: 'Sheet', color: 'text-success' };
  }
  if (
    str.includes('word') ||
    str.includes('document') ||
    /\.(doc|docx|txt|md)$/i.test(str)
  ) {
    return { type: 'document', label: 'Doc', color: 'text-sky' };
  }
  if (str.includes('zip') || /\.(zip|rar|7z|tar|gz)$/i.test(str)) {
    return { type: 'archive', label: 'Archive', color: 'text-butter' };
  }
  return { type: 'file', label: 'File', color: 'text-primary' };
}

/**
 * Resolve backend /uploads/... relative paths to full URLs.
 */
export function getAssetUrl(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path) || path.startsWith('data:') || path.startsWith('blob:')) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (!ASSET_BASE_URL) {
    return normalizedPath;
  }
  return `${ASSET_BASE_URL.replace(/\/+$/, '')}${normalizedPath}`;
}
