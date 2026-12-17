import {
  collection,
  getDocs,
  limit,
  query,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { COLLECTIONS, GENERATED_ASSETS } from '../../config/schema';
import { db, isFirebasePlaceholder } from '../../lib/firebase';
import { safeUrl } from '../../lib/sanitize';
import type { ReaderPrefs } from './readerData';

export type VideoSourceKind = 'youtube' | 'hls' | 'direct';
export type VideosSubTab = 'videos' | 'live';
export type LiveStreamType = 'hls' | 'youtube' | 'dash' | 'other';

export interface ReaderVideoNews {
  id: string;
  title: string;
  description: string;
  videoUrl: string;
  thumbnailUrl: string;
  duration: string;
  categoryName: string;
  reporterName: string;
  isFeatured: boolean;
  viewsCount: number;
  publishedLabel: string;
  publishedEpochMs: number;
  isPreviewOnly?: boolean;
}

export interface ReaderLiveChannel {
  id: string;
  channelName: string;
  streamUrl: string;
  streamType: LiveStreamType;
  thumbnailUrl: string;
  tickerText: string;
  isLive: boolean;
  isPrimary: boolean;
  sortOrder: number;
  updatedEpochMs: number;
}

export interface FcmTopicChip {
  slug: string;
  labelTe: string;
}

export type ReaderDeepLink =
  | { type: 'article'; newsId: string }
  | { type: 'videos' }
  | { type: 'live' }
  | { type: 'local' }
  | { type: 'categories' }
  | { type: 'profile' };

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

export function extractYouTubeId(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (!YOUTUBE_HOSTS.has(host)) return null;

    if (host === 'youtu.be' || host === 'www.youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0] || '';
      return YOUTUBE_ID_RE.test(seg) ? seg : null;
    }

    const vParam = parsed.searchParams.get('v') || '';
    if (YOUTUBE_ID_RE.test(vParam)) return vParam;

    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length >= 2 && ['shorts', 'live', 'embed', 'v'].includes(parts[0].toLowerCase())) {
      const candidate = parts[1] || '';
      return YOUTUBE_ID_RE.test(candidate) ? candidate : null;
    }
  } catch {
    return null;
  }
  return null;
}

export function buildYouTubeEmbedUrl(
  videoId: string,
  opts: { autoplay?: boolean; muted?: boolean; loop?: boolean } = {}
): string {
  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    enablejsapi: '1',
  });
  if (opts.autoplay) params.set('autoplay', '1');
  if (opts.muted) params.set('mute', '1');
  if (opts.loop) {
    params.set('loop', '1');
    params.set('playlist', videoId);
  }
  return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
}

export function buildYouTubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function classifyVideoUrl(url: string, explicitType?: string): VideoSourceKind {
  const hint = (explicitType || '').trim().toLowerCase();
  if (extractYouTubeId(url) || hint === 'youtube') return 'youtube';
  if (hint === 'hls') return 'hls';
  const clean = url.split('?')[0].toLowerCase();
  if (clean.endsWith('.m3u8') || url.toLowerCase().includes('.m3u8?')) return 'hls';
  return 'direct';
}

function extractEpochMs(raw: unknown): number | null {
  if (!raw) return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (
    typeof raw === 'object' &&
    'toMillis' in raw &&
    typeof (raw as { toMillis: unknown }).toMillis === 'function'
  ) {
    return (raw as { toMillis: () => number }).toMillis();
  }
  return null;
}

function formatTeluguRelative(epochMs: number): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - epochMs) / 60_000));
  if (diffMin < 2) return 'ఇప్పుడే';
  if (diffMin < 60) return `${diffMin} ని. క్రితం`;
  if (diffMin < 1440) return `${Math.floor(diffMin / 60)} గం. క్రితం`;
  try {
    return new Intl.DateTimeFormat('te-IN', {
      day: '2-digit',
      month: 'short',
    }).format(new Date(epochMs));
  } catch {
    return new Date(epochMs).toLocaleDateString('en-IN');
  }
}

export function formatCompactViews(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return '0';
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.round(count));
}

function mapVideoDoc(id: string, d: DocumentData): ReaderVideoNews | null {
  const title = String(d.title || '').trim();
  const videoUrl = safeUrl(typeof d.videoUrl === 'string' ? d.videoUrl : '');
  if (!title || !videoUrl) return null;

  const epochMs =
    extractEpochMs(d.updatedAt) ?? extractEpochMs(d.createdAt) ?? Date.now();
  const ytId = extractYouTubeId(videoUrl);
  const rawThumb = safeUrl(typeof d.thumbnailUrl === 'string' ? d.thumbnailUrl : '');
  const thumbnailUrl = rawThumb || (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : '');

  return {
    id,
    title,
    description: String(d.description || '').trim(),
    videoUrl,
    thumbnailUrl,
    duration: String(d.duration || '').trim(),
    categoryName: String(d.categoryName || 'వీడియో వార్తలు').trim() || 'వీడియో వార్తలు',
    reporterName: String(d.reporterName || 'ఆధ్య న్యూస్ డెస్క్').trim() || 'ఆధ్య న్యూస్ డెస్క్',
    isFeatured: Boolean(d.isFeatured),
    viewsCount: Math.max(0, Number(d.viewsCount ?? d.viewCount ?? 0) || 0),
    publishedLabel: formatTeluguRelative(epochMs),
    publishedEpochMs: epochMs,
  };
}

function mapLiveChannelDoc(id: string, d: DocumentData): ReaderLiveChannel | null {
  const channelName = String(d.channelName || '').trim();
  const streamUrl = safeUrl(typeof d.streamUrl === 'string' ? d.streamUrl : '');
  if (!channelName || !streamUrl) return null;

  const rawType = String(d.streamType || 'hls').trim().toLowerCase();
  const streamType: LiveStreamType =
    rawType === 'youtube' || rawType === 'dash' || rawType === 'other' ? rawType : 'hls';

  const ytId = extractYouTubeId(streamUrl);
  const rawThumb = safeUrl(typeof d.thumbnailUrl === 'string' ? d.thumbnailUrl : '');
  const thumbnailUrl = rawThumb || (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : '');

  return {
    id,
    channelName,
    streamUrl,
    streamType: ytId ? 'youtube' : streamType,
    thumbnailUrl,
    tickerText: String(d.tickerText || '').trim(),
    isLive: Boolean(d.isLive),
    isPrimary: Boolean(d.isPrimary),
    sortOrder: Number(d.sortOrder ?? 999) || 999,
    updatedEpochMs: extractEpochMs(d.updatedAt) ?? extractEpochMs(d.createdAt) ?? Date.now(),
  };
}

/**
 * Development-only preview cards displayed ONLY when Firestore `video_news`
 * returns 0 published entries in DEV mode. Intentionally contains NO fabricated
 * third-party video streams (`isPreviewOnly: true`).
 */
export function buildDevSampleVideos(): ReaderVideoNews[] {
  const now = Date.now();
  return [
    {
      id: 'dev_vid_hyderabad',
      title: 'హైదరాబాద్ మెట్రో రెండో దశ: కీలక కారిడార్ల గ్రౌండ్ రిపోర్ట్',
      description:
        'ఐటీ కారిడార్ నుంచి శంషాబాద్ విమానాశ్రయం వరకు కొత్త మెట్రో మార్గాలపై ఆధ్య న్యూస్ ప్రత్యేక 60 సెకన్ల కథనం.',
      videoUrl: '',
      thumbnailUrl: GENERATED_ASSETS.hyderabad,
      duration: '01:05',
      categoryName: 'తెలంగాణ',
      reporterName: 'రవి కుమార్ రెడ్డి',
      isFeatured: true,
      viewsCount: 12400,
      publishedLabel: '25 ని. క్రితం',
      publishedEpochMs: now - 25 * 60_000,
      isPreviewOnly: true,
    },
    {
      id: 'dev_vid_agriculture',
      title: 'గోదావరి డెల్టాలో రబీ సాగునీటి విడుదలపై రైతుల స్పందన',
      description:
        'తూర్పు గోదావరి జిల్లా కాలువలకు నీటి విడుదల ప్రారంభం — పొలాల నుంచి ప్రత్యక్ష వివరాలు.',
      videoUrl: '',
      thumbnailUrl: GENERATED_ASSETS.agriculture,
      duration: '00:54',
      categoryName: 'వ్యవసాయం',
      reporterName: 'లక్ష్మీ ప్రసన్న',
      isFeatured: false,
      viewsCount: 7850,
      publishedLabel: '1 గం. క్రితం',
      publishedEpochMs: now - 60 * 60_000,
      isPreviewOnly: true,
    },
    {
      id: 'dev_vid_tech',
      title: 'మొబైల్ జర్నలిజం & ఫ్యాక్ట్ చెకింగ్‌పై యువ రిపోర్టర్లకు శిక్షణ',
      description:
        'తెలుగు డిజిటల్ వార్తా వేదికల్లో వేగం, ఖచ్చితత్వంపై హైదరాబాద్ వర్క్‌షాప్ ముఖ్యాంశాలు.',
      videoUrl: '',
      thumbnailUrl: GENERATED_ASSETS.tech,
      duration: '01:18',
      categoryName: 'టెక్నాలజీ',
      reporterName: 'సురేష్ బాబు',
      isFeatured: false,
      viewsCount: 4120,
      publishedLabel: '3 గం. క్రితం',
      publishedEpochMs: now - 180 * 60_000,
      isPreviewOnly: true,
    },
  ];
}

export async function fetchPublishedVideos(limitCount = 40): Promise<{
  videos: ReaderVideoNews[];
  isDevSample: boolean;
}> {
  if (isFirebasePlaceholder) {
    return {
      videos: import.meta.env.DEV ? buildDevSampleVideos() : [],
      isDevSample: import.meta.env.DEV,
    };
  }

  const snap = await getDocs(
    query(collection(db, COLLECTIONS.videos), where('status', '==', 'published'), limit(limitCount))
  );
  const videos = snap.docs
    .map((docSnap) => mapVideoDoc(docSnap.id, docSnap.data()))
    .filter((v): v is ReaderVideoNews => v !== null)
    .sort((a, b) => {
      if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
      return b.publishedEpochMs - a.publishedEpochMs;
    });

  if (videos.length === 0 && import.meta.env.DEV) {
    return { videos: buildDevSampleVideos(), isDevSample: true };
  }

  return { videos, isDevSample: false };
}

export async function fetchLiveTvChannels(): Promise<ReaderLiveChannel[]> {
  if (isFirebasePlaceholder) return [];

  const snap = await getDocs(
    query(collection(db, COLLECTIONS.liveTv), where('isLive', '==', true), limit(20))
  );
  return snap.docs
    .map((docSnap) => mapLiveChannelDoc(docSnap.id, docSnap.data()))
    .filter((c): c is ReaderLiveChannel => c !== null)
    .sort((a, b) => {
      if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return b.updatedEpochMs - a.updatedEpochMs;
    });
}

function sanitizeTopicSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 48);
}

/**
 * Computes the exact FCM topic slugs mirrored by Android's `FirebaseFcmTopicManager`
 * and matching the Admin Desk Push Notifications module (`all`, `breaking`,
 * `telangana`, `andhra-pradesh`, `videos`, plus preference/district slugs).
 */
export function buildActiveFcmTopics(prefs: ReaderPrefs): FcmTopicChip[] {
  const list: FcmTopicChip[] = [
    { slug: 'all', labelTe: 'అన్ని వార్తలు' },
    { slug: 'videos', labelTe: 'వీడియోలు & లైవ్' },
  ];
  if (prefs.notifications.breaking) {
    list.push({ slug: 'breaking', labelTe: 'బ్రేకింగ్ న్యూస్' });
  }
  if (prefs.notifications.topStories) {
    list.push({ slug: 'top_stories', labelTe: 'ప్రధాన కథనాలు' });
  }
  if (prefs.notifications.jobsEducation) {
    list.push({ slug: 'jobs_education', labelTe: 'ఉద్యోగాలు & విద్య' });
  }
  if (prefs.notifications.local) {
    const stateSlug = prefs.location.stateId.trim().toLowerCase();
    if (stateSlug === 'telangana') {
      list.push({ slug: 'telangana', labelTe: 'తెలంగాణ' });
    } else if (stateSlug === 'andhra-pradesh') {
      list.push({ slug: 'andhra-pradesh', labelTe: 'ఆంధ్రప్రదేశ్' });
    }
    const districtSlug = sanitizeTopicSlug(prefs.location.districtId);
    if (districtSlug) {
      list.push({
        slug: `district_${districtSlug}`,
        labelTe: prefs.location.districtName || districtSlug,
      });
    }
  }
  return list;
}

export function parseReaderDeepLink(search: string, pathname: string): ReaderDeepLink | null {
  try {
    const params = new URLSearchParams(search);
    const newsParam = (params.get('news') || params.get('newsId') || '').trim();
    if (newsParam && /^[a-zA-Z0-9_-]{1,128}$/.test(newsParam)) {
      return { type: 'article', newsId: newsParam };
    }
    const tabParam = (params.get('tab') || '').trim().toLowerCase();
    if (tabParam === 'live' || tabParam === 'live_tv') return { type: 'live' };
    if (tabParam === 'videos' || tabParam === 'video') return { type: 'videos' };
    if (tabParam === 'local') return { type: 'local' };
    if (tabParam === 'categories') return { type: 'categories' };
    if (tabParam === 'profile') return { type: 'profile' };

    const cleanPath = pathname.replace(/\/+$/, '').toLowerCase();
    if (cleanPath === '/live' || cleanPath === '/live-tv') return { type: 'live' };
    if (cleanPath === '/videos') return { type: 'videos' };
    if (cleanPath === '/local') return { type: 'local' };

    const newsMatch = pathname.match(/^\/news\/([a-zA-Z0-9_-]{1,128})\/?$/);
    if (newsMatch && newsMatch[1]) {
      return { type: 'article', newsId: newsMatch[1] };
    }
  } catch {
    return null;
  }
  return null;
}

export function streamTypeLabel(streamType: LiveStreamType): string {
  if (streamType === 'youtube') return 'YouTube Live';
  if (streamType === 'hls') return 'HLS (.m3u8)';
  if (streamType === 'dash') return 'MPEG-DASH';
  return 'Live Stream';
}
