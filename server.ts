import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    return { projectId: '' };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseAppletConfig;
    return parsed;
  } catch {
    return { projectId: '' };
  }
}

const firebaseConfig = loadFirebaseConfig();
const hasValidProject =
  Boolean(firebaseConfig.projectId) &&
  firebaseConfig.projectId !== 'remixed-project-id' &&
  firebaseConfig.firestoreDatabaseId !== 'remixed-firestore-database-id';

const adminApp = hasValidProject
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseConfig.projectId })
  : null;

const adminAuth = adminApp ? getAuth(adminApp) : null;
const BOOTSTRAP_ADMIN_EMAIL = (
  process.env.BOOTSTRAP_ADMIN_EMAIL || 'srisahasramedicals@gmail.com'
).toLowerCase();

const uploadsDir = path.resolve(__dirname, 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

interface VerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
  role: 'admin' | 'editor' | 'reporter' | 'viewer';
  status: 'active' | 'pending' | 'suspended';
  isAdmin: boolean;
  token: string;
}

interface AuthedRequest extends Request {
  caller?: VerifiedCaller;
}

async function fetchFirestoreDocWithUserToken(
  collection: string,
  docId: string,
  idToken: string
): Promise<Record<string, { stringValue?: string }> | null> {
  if (!hasValidProject) return null;
  const dbId = encodeURIComponent(firebaseConfig.firestoreDatabaseId || '(default)');
  const projectId = encodeURIComponent(firebaseConfig.projectId);
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${dbId}/documents/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`;
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { fields?: Record<string, { stringValue?: string }> };
    return data.fields ?? null;
  } catch {
    return null;
  }
}

async function resolveCallerRole(
  uid: string,
  email: string,
  emailVerified: boolean,
  idToken: string
): Promise<{ role: VerifiedCaller['role']; status: VerifiedCaller['status']; isAdmin: boolean }> {
  if (emailVerified && email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL) {
    return { role: 'admin', status: 'active', isAdmin: true };
  }
  const [adminFields, userFields] = await Promise.all([
    fetchFirestoreDocWithUserToken('admins', uid, idToken),
    fetchFirestoreDocWithUserToken('users', uid, idToken),
  ]);
  if (adminFields && emailVerified) {
    return { role: 'admin', status: 'active', isAdmin: true };
  }
  const rawRole = userFields?.role?.stringValue;
  const rawStatus = userFields?.status?.stringValue;
  const role: VerifiedCaller['role'] =
    rawRole === 'admin' || rawRole === 'editor' || rawRole === 'reporter' || rawRole === 'viewer'
      ? rawRole
      : 'viewer';
  const status: VerifiedCaller['status'] =
    rawStatus === 'active' || rawStatus === 'pending' || rawStatus === 'suspended'
      ? rawStatus
      : 'pending';
  return { role, status, isAdmin: role === 'admin' && status === 'active' };
}

function requireAuth(allowedRoles?: Array<VerifiedCaller['role']>) {
  return async (req: AuthedRequest, res: Response, next: NextFunction): Promise<void> => {
    if (!adminAuth) {
      res.status(503).json({ error: 'Firebase project is not configured on the server.' });
      return;
    }
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing authentication token.' });
      return;
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      res.status(401).json({ error: 'Empty authentication token.' });
      return;
    }
    try {
      const decoded = await adminAuth.verifyIdToken(token);
      const email = (decoded.email || '').toLowerCase();
      const emailVerified = Boolean(decoded.email_verified);
      const { role, status, isAdmin } = await resolveCallerRole(
        decoded.uid,
        email,
        emailVerified,
        token
      );
      req.caller = {
        uid: decoded.uid,
        email,
        emailVerified,
        role,
        status,
        isAdmin,
        token,
      };
      if (allowedRoles && allowedRoles.length > 0) {
        if (!emailVerified || status !== 'active') {
          res.status(403).json({ error: 'Account is not active or email is unverified.' });
          return;
        }
        if (!isAdmin && !allowedRoles.includes(role)) {
          res.status(403).json({ error: 'Insufficient role permissions for this action.' });
          return;
        }
      }
      next();
    } catch {
      res.status(401).json({ error: 'Invalid or expired authentication token.' });
    }
  };
}

function isPrivateOrBlockedIp(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) {
    const parts = ip.split('.').map((n) => Number(n));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a === 169 && b === 254) return true; // Link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
    if (a === 192 && b === 168) return true; // RFC1918
    if (a === 192 && b === 0) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }
  if (family === 6) {
    const normalized = ip.toLowerCase();
    if (
      normalized === '::1' ||
      normalized === '::' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('fe80:') ||
      normalized.startsWith('ff') ||
      normalized.startsWith('::ffff:')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid URL format.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only HTTP and HTTPS URLs are permitted.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs must not embed credentials.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal'
  ) {
    throw new Error('Target host is restricted.');
  }
  const allowlistRaw = (process.env.WORDPRESS_ALLOWED_HOSTS || '').trim();
  if (allowlistRaw) {
    const allowed = allowlistRaw
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean);
    if (!allowed.includes(hostname)) {
      throw new Error('Target host is not in the configured WORDPRESS_ALLOWED_HOSTS allowlist.');
    }
  }
  if (net.isIP(hostname)) {
    if (isPrivateOrBlockedIp(hostname)) {
      throw new Error('Private or loopback IP addresses are blocked.');
    }
    return parsed;
  }
  const records = await dns.lookup(hostname, { all: true });
  if (!records || records.length === 0) {
    throw new Error('Could not resolve target hostname.');
  }
  for (const rec of records) {
    if (isPrivateOrBlockedIp(rec.address)) {
      throw new Error('Target hostname resolves to a restricted network address.');
    }
  }
  return parsed;
}

function stripHtmlBasic(input: string): string {
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .trim();
}

function stripTagsToText(input: string): string {
  return stripHtmlBasic(input).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function buildWordPressHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'AadhyaNewsAdmin/1.0',
  };
  const wpUser = process.env.WORDPRESS_API_USER || '';
  const wpPass = process.env.WORDPRESS_APP_PASSWORD || '';
  if (wpUser && wpPass) {
    headers.Authorization = `Basic ${Buffer.from(`${wpUser}:${wpPass}`).toString('base64')}`;
  }
  return headers;
}

const MIME_TO_EXT: Record<string, { ext: string; kind: 'image' | 'video' }> = {
  'image/jpeg': { ext: '.jpg', kind: 'image' },
  'image/png': { ext: '.png', kind: 'image' },
  'image/webp': { ext: '.webp', kind: 'image' },
  'image/gif': { ext: '.gif', kind: 'image' },
  'video/mp4': { ext: '.mp4', kind: 'video' },
  'video/webm': { ext: '.webm', kind: 'video' },
};

function matchesMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;
  switch (mimeType) {
    case 'image/jpeg':
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case 'image/png':
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case 'image/webp':
      return (
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case 'image/gif': {
      const header = buffer.subarray(0, 6).toString('ascii');
      return header === 'GIF87a' || header === 'GIF89a';
    }
    case 'video/mp4':
      return buffer.subarray(4, 8).toString('ascii') === 'ftyp';
    case 'video/webm':
      return (
        buffer[0] === 0x1a &&
        buffer[1] === 0x45 &&
        buffer[2] === 0xdf &&
        buffer[3] === 0xa3
      );
    default:
      return false;
  }
}

const uploadSchema = z.object({
  filename: z.string().min(1).max(160),
  mimeType: z.string().min(3).max(80),
  dataBase64: z.string().min(16).max(12 * 1024 * 1024),
});

const wpRequestSchema = z.object({
  baseUrl: z.string().min(8).max(500),
  perPage: z.number().int().min(1).max(15).optional(),
});

const notificationDispatchSchema = z.object({
  title: z.string().min(2).max(160),
  body: z.string().min(2).max(400),
  targetTopic: z.string().min(1).max(80),
});

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use('/api/media/upload', express.json({ limit: '13mb' }));
  app.use(
    '/api/media/upload',
    (err: { type?: string; status?: number } | null, _req: Request, res: Response, next: NextFunction) => {
      if (!err) {
        next();
        return;
      }
      if (err.type === 'entity.too.large' || err.status === 413) {
        res.status(413).json({ error: 'Uploaded file is too large (max 8 MB).' });
        return;
      }
      res.status(400).json({ error: 'Invalid upload request payload.' });
    }
  );
  app.use('/api', express.json({ limit: '1mb' }));

  app.use(
    '/uploads',
    express.static(uploadsDir, {
      fallthrough: true,
      index: false,
      dotfiles: 'deny',
      redirect: false,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader(
          'Content-Security-Policy',
          "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'none'; script-src 'none'"
        );
        res.setHeader('Cache-Control', 'public, max-age=86400');
      },
    }),
    (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      res.status(404).json({ error: 'Uploaded file not found.' });
    }
  );
  app.use(
    '/uploads',
    (err: { status?: number; statusCode?: number } | null, _req: Request, res: Response, _next: NextFunction) => {
      if (res.headersSent) return;
      res.setHeader('Cache-Control', 'no-store');
      const status = err?.status || err?.statusCode;
      if (status === 400 || status === 403) {
        res.status(status).json({ error: 'Invalid file request.' });
        return;
      }
      res.status(404).json({ error: 'Uploaded file not found.' });
    }
  );

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/auth/session', requireAuth(), (req: AuthedRequest, res) => {
    const caller = req.caller!;
    res.json({
      uid: caller.uid,
      email: caller.email,
      emailVerified: caller.emailVerified,
      role: caller.role,
      status: caller.status,
      isAdmin: caller.isAdmin,
    });
  });

  app.post(
    '/api/media/upload',
    requireAuth(['admin', 'editor', 'reporter']),
    (req: AuthedRequest, res) => {
      const parsed = uploadSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid upload payload.' });
        return;
      }
      const { mimeType, dataBase64 } = parsed.data;
      const meta = MIME_TO_EXT[mimeType];
      if (!meta) {
        res.status(400).json({ error: 'Unsupported file type. Allowed: JPG, PNG, WebP, GIF, MP4, WebM.' });
        return;
      }
      const cleaned = (
        dataBase64.includes(',') ? dataBase64.slice(dataBase64.indexOf(',') + 1) : dataBase64
      ).replace(/\s+/g, '');
      const buffer = Buffer.from(cleaned, 'base64');
      const maxBytes = 8 * 1024 * 1024;
      if (buffer.length === 0 || buffer.length > maxBytes) {
        res.status(400).json({ error: 'File must be between 1 byte and 8 MB.' });
        return;
      }
      if (!matchesMagicBytes(buffer, mimeType)) {
        res.status(400).json({ error: 'File contents do not match the declared media type.' });
        return;
      }
      const safeFileName = `${crypto.randomUUID()}${meta.ext}`;
      const resolvedPath = path.resolve(uploadsDir, safeFileName);
      if (!resolvedPath.startsWith(uploadsDir + path.sep)) {
        res.status(400).json({ error: 'Invalid storage path.' });
        return;
      }
      try {
        fs.mkdirSync(uploadsDir, { recursive: true });
        fs.writeFileSync(resolvedPath, buffer);
        res.status(201).json({
          url: `/uploads/${safeFileName}`,
          mimeType,
          kind: meta.kind,
          sizeBytes: buffer.length,
        });
      } catch {
        res.status(500).json({ error: 'Failed to save uploaded file.' });
      }
    }
  );

  app.post(
    '/api/wordpress/test',
    requireAuth(['admin']),
    async (req: AuthedRequest, res) => {
      const parsed = wpRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Provide a valid WordPress site URL.' });
        return;
      }
      try {
        const safeBase = await assertSafeExternalUrl(parsed.data.baseUrl);
        const endpoint = new URL('/wp-json/wp/v2/posts?per_page=1', safeBase.origin);
        const response = await fetch(endpoint.toString(), {
          method: 'GET',
          headers: buildWordPressHeaders(),
          redirect: 'error',
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) {
          res.status(502).json({ error: `WordPress responded with status ${response.status}.` });
          return;
        }
        const total = response.headers.get('X-WP-Total') || 'available';
        res.json({ ok: true, totalPosts: total, host: safeBase.hostname });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to reach WordPress endpoint.';
        res.status(400).json({ error: message });
      }
    }
  );

  app.post(
    '/api/wordpress/fetch',
    requireAuth(['admin', 'editor']),
    async (req: AuthedRequest, res) => {
      const parsed = wpRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Provide a valid WordPress site URL.' });
        return;
      }
      const perPage = parsed.data.perPage ?? 8;
      try {
        const safeBase = await assertSafeExternalUrl(parsed.data.baseUrl);
        const endpoint = new URL(
          `/wp-json/wp/v2/posts?per_page=${perPage}&_embed=wp:featuredmedia`,
          safeBase.origin
        );
        const response = await fetch(endpoint.toString(), {
          method: 'GET',
          headers: buildWordPressHeaders(),
          redirect: 'error',
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) {
          res.status(502).json({ error: `WordPress responded with status ${response.status}.` });
          return;
        }
        const rawPosts = (await response.json()) as Array<{
          id?: number;
          slug?: string;
          date?: string;
          link?: string;
          title?: { rendered?: string };
          excerpt?: { rendered?: string };
          content?: { rendered?: string };
          _embedded?: { 'wp:featuredmedia'?: Array<{ source_url?: string }> };
        }>;
        if (!Array.isArray(rawPosts)) {
          res.status(502).json({ error: 'Unexpected response format from WordPress.' });
          return;
        }
        const posts = rawPosts.slice(0, perPage).map((p) => {
          const mediaUrl = p._embedded?.['wp:featuredmedia']?.[0]?.source_url || '';
          const safeMedia =
            mediaUrl.startsWith('https://') || mediaUrl.startsWith('http://') ? mediaUrl : '';
          return {
            id: Number(p.id || 0),
            title: stripTagsToText(p.title?.rendered || 'Untitled').slice(0, 280),
            excerpt: stripTagsToText(p.excerpt?.rendered || '').slice(0, 560),
            content: stripHtmlBasic(p.content?.rendered || '').slice(0, 100000),
            slug: String(p.slug || '').slice(0, 180),
            date: String(p.date || '').slice(0, 64),
            featuredImage: safeMedia.slice(0, 750),
            link: String(p.link || '').slice(0, 500),
          };
        });
        res.json({ posts });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to fetch WordPress posts.';
        res.status(400).json({ error: message });
      }
    }
  );

  app.post(
    '/api/notifications/dispatch',
    requireAuth(['admin', 'editor']),
    (req: AuthedRequest, res) => {
      const parsed = notificationDispatchSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid notification payload.' });
        return;
      }
      res.json({
        dispatched: false,
        status: 'queued',
        note: 'Campaign saved to Firestore queue. Connect Firebase Cloud Messaging on your user-owned Firebase project (see SETUP_AND_DEPLOYMENT.md) to deliver live Android pushes.',
      });
    }
  );

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const httpServer = http.createServer(app);
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const disableHmr = process.env.DISABLE_HMR === 'true' || Boolean(process.env.K_SERVICE);
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !disableHmr,
        ws: disableHmr ? false : { server: httpServer },
        watch: disableHmr ? null : undefined,
      },
      appType: 'spa',
    });
    if (disableHmr) {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const result = await vite.transformRequest('/@vite/client');
          if (!result) {
            next();
            return;
          }
          const patched = result.code.replace(
            /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
            'const transport = normalizeModuleRunnerTransport({ async connect() {}, async disconnect() {}, send() {} });'
          );
          res.setHeader('Cache-Control', 'no-cache');
          res.type('application/javascript').send(patched);
        } catch (err) {
          next(err);
        }
      });
    }
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.use(
    (err: { status?: number; statusCode?: number; message?: string } | null, req: Request, res: Response, _next: NextFunction) => {
      if (res.headersSent) return;
      const rawStatus = Number(err?.status || err?.statusCode || 500);
      const status = rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;
      if (status >= 500) {
        console.error(`Request failed (${req.method} ${req.path}): ${status}`);
      }
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        res.status(status).json({ error: status === 404 ? 'Resource not found.' : 'Request could not be completed.' });
        return;
      }
      res.status(status).type('text/plain').send(status === 404 ? 'Not found.' : 'Something went wrong.');
    }
  );

  const port = Number(process.env.PORT || 3000);
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`AADHYA NEWS Admin server listening on port ${port}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
