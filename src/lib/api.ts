import { auth } from './firebase';
import type { WordPressPostPreview } from '../types';

async function getAuthHeader(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

export async function verifyServerSession(): Promise<{
  uid: string;
  email: string;
  role: 'admin' | 'editor' | 'reporter' | 'viewer';
  status: 'active' | 'pending' | 'suspended';
  isAdmin: boolean;
}> {
  const headers = await getAuthHeader();
  const res = await fetch('/api/auth/session', { method: 'GET', headers });
  const data = (await res.json()) as {
    error?: string;
    uid: string;
    email: string;
    role: 'admin' | 'editor' | 'reporter' | 'viewer';
    status: 'active' | 'pending' | 'suspended';
    isAdmin: boolean;
  };
  if (!res.ok) throw new Error(data.error || 'Session verification failed.');
  return data;
}

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export async function uploadMediaFile(payload: {
  filename: string;
  mimeType: string;
  dataBase64: string;
}): Promise<{ url: string; mimeType: string; kind: 'image' | 'video'; sizeBytes: number }> {
  const headers = await getAuthHeader();
  const res = await fetch('/api/media/upload', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<{
    error?: string;
    url: string;
    mimeType: string;
    kind: 'image' | 'video';
    sizeBytes: number;
  }>(res);
  if (!res.ok) {
    if (res.status === 413) {
      throw new Error(data?.error || 'Uploaded file is too large (max 8 MB).');
    }
    throw new Error(data?.error || `Upload failed (HTTP ${res.status}).`);
  }
  if (!data || !data.url) {
    throw new Error('Server returned an unexpected upload response.');
  }
  return data;
}

export async function testWordPressConnection(
  baseUrl: string
): Promise<{ ok: boolean; totalPosts: string; host: string }> {
  const headers = await getAuthHeader();
  const res = await fetch('/api/wordpress/test', {
    method: 'POST',
    headers,
    body: JSON.stringify({ baseUrl }),
  });
  const data = (await res.json()) as {
    error?: string;
    ok: boolean;
    totalPosts: string;
    host: string;
  };
  if (!res.ok) throw new Error(data.error || 'Connection test failed.');
  return data;
}

export async function fetchWordPressPosts(
  baseUrl: string,
  perPage = 8
): Promise<WordPressPostPreview[]> {
  const headers = await getAuthHeader();
  const res = await fetch('/api/wordpress/fetch', {
    method: 'POST',
    headers,
    body: JSON.stringify({ baseUrl, perPage }),
  });
  const data = (await res.json()) as { error?: string; posts: WordPressPostPreview[] };
  if (!res.ok) throw new Error(data.error || 'Failed to fetch WordPress posts.');
  return data.posts || [];
}

export async function dispatchPushNotification(payload: {
  title: string;
  body: string;
  targetTopic: string;
}): Promise<{ dispatched: boolean; status: 'queued' | 'sent'; note: string }> {
  const headers = await getAuthHeader();
  const res = await fetch('/api/notifications/dispatch', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as {
    error?: string;
    dispatched: boolean;
    status: 'queued' | 'sent';
    note: string;
  };
  if (!res.ok) throw new Error(data.error || 'Failed to dispatch notification.');
  return data;
}
