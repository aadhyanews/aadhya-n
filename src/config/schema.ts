/**
 * Single-source-of-truth Firestore collection name map for AADHYA NEWS.
 * Directly matches the 18 Android app collections (`users`, `admins`, `reporters`,
 * `news`, `news_categories`, `states`, `districts`, `constituencies`, `mandals`,
 * `villages`, `bookmarks`, `notifications`, `advertisements`, `video_news`,
 * `live_tv`, `polls`, `app_settings`, `audit_logs`) plus companion admin-only
 * workflow collections. Keep `firestore.rules` synchronized if you edit any name.
 */
export const COLLECTIONS = {
  admins: 'admins',
  users: 'users',
  roles: 'roles',
  news: 'news',
  reporters: 'reporters',
  reporterRequests: 'reporter_requests',
  reporterNotifications: 'reporter_notifications',
  citizenNews: 'citizen_news',
  categories: 'news_categories',
  states: 'states',
  districts: 'districts',
  constituencies: 'constituencies',
  mandals: 'mandals',
  villages: 'villages',
  bookmarks: 'bookmarks',
  videos: 'video_news',
  liveTv: 'live_tv',
  notifications: 'notifications',
  advertisements: 'advertisements',
  polls: 'polls',
  media: 'media',
  wordpressConfig: 'wordpress_config',
  settings: 'app_settings',
  auditLogs: 'audit_logs',
  backups: 'backups',
  meta: 'meta',
} as const;

export const BOOTSTRAP_ADMIN_EMAIL = 'srisahasramedicals@gmail.com';

export const SCHEMA_LIMITS = {
  headlineMax: 300,
  shortSummaryMax: 600,
  contentMax: 120000,
  slugMax: 200,
  urlMax: 800,
  galleryMax: 10,
  nameMax: 120,
  mediaTitleMax: 200,
  notesMax: 500,
  pollOptionsMin: 2,
  pollOptionsMax: 6,
  permissionsMax: 40,
} as const;

export const GENERATED_ASSETS = {
  authHero: '/src/assets/images/auth_newsroom_hero_1797475329878.jpg',
  hyderabad: '/src/assets/images/sample_news_hyderabad_1797475330359.jpg',
  agriculture: '/src/assets/images/sample_news_agriculture_1797475329931.jpg',
  civic: '/src/assets/images/sample_news_civic_1797475331152.jpg',
  tech: '/src/assets/images/sample_news_tech_1797475332978.jpg',
} as const;

export const DEFAULT_LOGO_URL =
  '/assets/aistudio/file_000000002af882088f12076b82162e36_b479b37b.webp';

export const DEFAULT_BRANDING = {
  logoUrl: DEFAULT_LOGO_URL,
  logoShape: 'rounded' as const,
  introEnabled: true,
  introStyle: 'broadcast' as const,
  introTheme: 'black' as const,
  introDurationMs: 2400,
  introTitle: 'AADHYA NEWS',
  introSubtitle: 'ఆధ్య న్యూస్ · నిజం నిక్కచ్చిగా',
  introShowSkip: true,
  introPlayback: 'once_per_session' as const,
  teluguFont: 'noto-sans-telugu' as const,
};

