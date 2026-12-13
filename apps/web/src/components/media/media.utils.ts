import { MEDIA } from '@miolo/contracts';
import type { MediaKind, MediaTextKind } from '../../types/media.types';
import type { MediaFile } from '@miolo/contracts';

const MEDIA_KINDS = new Map<string, MediaKind>([
  ['application/pdf', 'pdf'],
  ['text/csv', 'csv'],
  ['text/markdown', 'markdown'],
  ['application/json', 'json'],
]);

export function mediaSize(size: number): string {
  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 ** 3) {
    return size < 1024 * 1024 ? `${Math.round(size / 1024)} KB` : `${(size / 1024 / 1024).toFixed(1)} MB`;
  }

  return `${(size / 1024 ** 3).toFixed(1)} GB`;
}

export function mediaWhen(at: number): string {
  const day = new Date(at);
  const today = new Date();
  const days = Math.round((new Date(today.toDateString()).getTime() - new Date(day.toDateString()).getTime()) / 86_400_000);

  if (days === 0) {
    return 'today';
  }

  if (days === 1) {
    return 'yesterday';
  }

  return days < 7 ? day.toLocaleDateString(undefined, { weekday: 'short' }) : day.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function mediaWho(file: MediaFile): string {
  return file.by === 'owner' ? `You → ${file.botName}` : file.botName;
}

export function mediaSections(files: MediaFile[]) {
  const since = Date.now() - MEDIA.recentMs;

  return [
    { title: 'This week', files: files.filter((file) => file.at >= since) },
    { title: 'Earlier', files: files.filter((file) => file.at < since) },
  ].filter((section) => section.files.length > 0);
}

export function mediaKind(mediaType: string): MediaKind {
  if (mediaType.startsWith('image/')) {
    return 'image';
  }

  if (mediaType.startsWith('video/') || mediaType.startsWith('audio/')) {
    return mediaType.startsWith('video/') ? 'video' : 'audio';
  }

  return MEDIA_KINDS.get(mediaType) ?? (mediaType.startsWith('text/') ? 'text' : 'other');
}

export function mediaTextKind(kind: MediaKind): kind is MediaTextKind {
  return kind === 'csv' || kind === 'markdown' || kind === 'json' || kind === 'text';
}

export function mediaJson(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

export function mediaText(data: string): string {
  return new TextDecoder().decode(Uint8Array.from(atob(data), (char) => char.codePointAt(0) ?? 0));
}

export function mediaCsv(text: string): string[][] {
  const rows: string[][] = [[]];
  let cell = '';
  let isQuoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (isQuoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        isQuoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      isQuoted = true;
    } else if (char === ',') {
      rows.at(-1)?.push(cell);
      cell = '';
    } else if (char === '\n') {
      rows.at(-1)?.push(cell.replace(/\r$/u, ''));
      rows.push([]);
      cell = '';
    } else {
      cell += char;
    }
  }

  rows.at(-1)?.push(cell);

  return rows.filter((row) => row.some((value) => value.trim() !== ''));
}
