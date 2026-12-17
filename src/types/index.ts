import type { Timestamp } from 'firebase/firestore';
import type { TeluguFontId } from '../lib/teluguFonts';

export type ModuleId =
  | 'dashboard'
  | 'create-news'
  | 'all-news'
  | 'breaking-news'
  | 'featured-news'
  | 'pending-news'
  | 'published-news'
  | 'rejected-news'
  | 'scheduled-news'
  | 'reporters'
  | 'reporter-approvals'
  | 'citizen-news'
  | 'categories'
  | 'states'
  | 'districts'
  | 'constituencies'
  | 'mandals-villages'
  | 'videos'
  | 'live-tv'
  | 'notifications'
  | 'advertisements'
  | 'polls'
  | 'media'
  | 'share-card'
  | 'wordpress'
  | 'users'
  | 'roles'
  | 'settings'
  | 'audit-logs'
  | 'backup-export';

export type UserRole = 'admin' | 'editor' | 'reporter' | 'viewer';
export type UserStatus = 'active' | 'pending' | 'suspended';
export type NewsStatus =
  | 'draft'
  | 'pending'
  | 'editor_reviewed'
  | 'published'
  | 'rejected'
  | 'scheduled'
  | 'unpublished';

export interface UserProfile {
  id: string;
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  role: UserRole;
  status: UserStatus;
  avatarUrl?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface RoleDefinition {
  id: string;
  name: string;
  label: string;
  description?: string;
  permissions: string[];
  isSystem: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface NewsArticle {
  id: string;
  headline: string;
  shortSummary: string;
  content: string;
  teluguFont?: TeluguFontId;
  slug?: string;
  coverImage?: string;
  galleryImages?: string[];
  videoUrl?: string;
  categoryId?: string;
  categoryName: string;
  reporterId?: string;
  reporterName: string;
  authorId: string;
  stateId?: string;
  stateName?: string;
  districtId?: string;
  districtName?: string;
  constituencyId?: string;
  constituencyName?: string;
  mandalId?: string;
  mandalName?: string;
  villageId?: string;
  villageName?: string;
  status: NewsStatus;
  isBreaking: boolean;
  isFeatured: boolean;
  isSponsored: boolean;
  sponsorLabel?: string;
  rejectionReason?: string;
  reviewNotes?: string;
  scheduledAt?: string;
  publishedAt?: string;
  viewsCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Reporter {
  id: string;
  uid?: string;
  name: string;
  email: string;
  phone: string;
  designation: string;
  pressCardNo?: string;
  stateName?: string;
  districtName?: string;
  constituencyName?: string;
  mandalName?: string;
  status: 'active' | 'inactive' | 'suspended';
  articlesCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ReporterRequest {
  id: string;
  applicantName: string;
  email: string;
  phone: string;
  experience?: string;
  idProofType?: string;
  stateName?: string;
  districtName?: string;
  mandalName?: string;
  sampleLink?: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewerNotes?: string;
  submittedByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ReporterNotification {
  id: string;
  recipientUid: string;
  recipientName: string;
  title: string;
  message: string;
  type: 'approved' | 'rejected' | 'review' | 'info';
  relatedEntityId?: string;
  isRead: boolean;
  createdBy: string;
  createdAt?: Timestamp | null;
}

export interface CitizenNews {
  id: string;
  headline: string;
  summary?: string;
  content: string;
  senderName: string;
  senderPhone?: string;
  locationText: string;
  imageUrl?: string;
  videoUrl?: string;
  status: 'pending' | 'approved' | 'rejected' | 'converted';
  reviewNotes?: string;
  convertedNewsId?: string;
  submittedByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Category {
  id: string;
  nameEn: string;
  nameTe: string;
  slug: string;
  description?: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface LocationNode {
  id: string;
  parentId?: string;
  parentName?: string;
  stateId?: string;
  districtId?: string;
  constituencyId?: string;
  mandalId?: string;
  nameEn: string;
  nameTe?: string;
  code?: string;
  seatType?: string;
  pincode?: string;
  isActive: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Bookmark {
  id: string;
  userId: string;
  newsId: string;
  headline?: string;
  coverImage?: string;
  categoryName?: string;
  createdAt?: Timestamp | null;
}

export interface VideoNews {
  id: string;
  title: string;
  description?: string;
  videoUrl: string;
  thumbnailUrl?: string;
  duration?: string;
  categoryName?: string;
  reporterName?: string;
  isFeatured: boolean;
  status: 'draft' | 'published' | 'unpublished';
  viewsCount: number;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface LiveTvChannel {
  id: string;
  channelName: string;
  streamUrl: string;
  streamType: 'hls' | 'youtube' | 'dash' | 'other';
  thumbnailUrl?: string;
  tickerText?: string;
  isLive: boolean;
  isPrimary: boolean;
  sortOrder: number;
  updatedBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PushNotification {
  id: string;
  title: string;
  body: string;
  imageUrl?: string;
  targetTopic: string;
  targetNewsId?: string;
  status: 'draft' | 'queued' | 'scheduled' | 'sent' | 'failed';
  scheduledAt?: string;
  sentAt?: string;
  deliveryNote?: string;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Advertisement {
  id: string;
  title: string;
  advertiser: string;
  placement: 'home_top' | 'feed_inline' | 'article_bottom' | 'splash' | 'live_tv_banner';
  format: 'banner' | 'interstitial' | 'native';
  imageUrl?: string;
  targetUrl?: string;
  startDate?: string;
  endDate?: string;
  status: 'active' | 'paused' | 'ended';
  impressions: number;
  clicks: number;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PollOption {
  id: string;
  text: string;
  votes: number;
}

export interface Poll {
  id: string;
  question: string;
  options: PollOption[];
  status: 'active' | 'closed' | 'draft';
  expiresAt?: string;
  totalVotes: number;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface MediaAsset {
  id: string;
  title: string;
  url: string;
  mimeType: string;
  kind: 'image' | 'video';
  sizeBytes: number;
  folder: string;
  uploadedBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface WordPressConfig {
  id: string;
  siteName: string;
  baseUrl: string;
  defaultCategoryName?: string;
  defaultStatus: 'draft' | 'pending';
  isActive: boolean;
  lastSyncAt?: string;
  lastSyncCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AppSettings {
  appName: string;
  appNameTe?: string;
  tagline?: string;
  supportEmail?: string;
  supportPhone?: string;
  websiteUrl?: string;
  breakingTickerEnabled: boolean;
  citizenSubmissionsEnabled: boolean;
  reporterRegistrationEnabled: boolean;
  maintenanceMode: boolean;
  minAndroidVersion?: string;
  privacyPolicyUrl?: string;
  termsUrl?: string;
  updatedBy: string;
  updatedAt?: Timestamp | null;
}

export type IntroStyle = 'broadcast' | 'zoom' | 'curtain' | 'minimal';
export type IntroTheme = 'black' | 'crimson' | 'white';
export type IntroPlayback = 'once_per_session' | 'every_open';
export type LogoShape = 'square' | 'rounded';

export interface BrandingSettings {
  logoUrl: string;
  logoShape: LogoShape;
  introEnabled: boolean;
  introStyle: IntroStyle;
  introTheme: IntroTheme;
  introDurationMs: number;
  introTitle: string;
  introSubtitle: string;
  introShowSkip: boolean;
  introPlayback: IntroPlayback;
  teluguFont?: TeluguFontId;
  updatedAt?: Timestamp | null;
}

export interface AuditLog {
  id: string;
  action: string;
  module: string;
  entityId: string;
  entityTitle: string;
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  details?: string;
  createdAt?: Timestamp | null;
}

export interface BackupRecord {
  id: string;
  label: string;
  format: 'json' | 'csv';
  collectionsCount: number;
  recordsCount: number;
  createdBy: string;
  actorEmail: string;
  createdAt?: Timestamp | null;
}

export interface WordPressPostPreview {
  id: number;
  title: string;
  excerpt: string;
  content: string;
  slug: string;
  date: string;
  featuredImage: string;
  link: string;
}

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  text: string;
}
