import type { FileCategory } from '@/types/api';

const DOCUMENT_MIME_EXACT = new Set([
  'application/pdf',
  'application/json',
  'application/xml',
  'application/rtf',
  'application/msword',
  'application/vnd.ms-excel',
  'application/vnd.ms-powerpoint',
  'application/csv',
]);

const DOCUMENT_MIME_PREFIXES = [
  'text/',
  'application/vnd.openxmlformats-officedocument.',
  'application/vnd.oasis.opendocument.',
];

export const getFileCategoryFromMime = (mimeType: string): Exclude<FileCategory, 'all'> => {
  const normalized = mimeType.toLowerCase();
  if (normalized.startsWith('image/')) return 'images';
  if (normalized.startsWith('video/')) return 'videos';
  if (normalized.startsWith('audio/')) return 'audio';
  if (
    DOCUMENT_MIME_EXACT.has(normalized) ||
    DOCUMENT_MIME_PREFIXES.some((prefix) => normalized.startsWith(prefix))
  ) {
    return 'documents';
  }
  return 'other';
};
