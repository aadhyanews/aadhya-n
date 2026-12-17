import {
  LayoutDashboard,
  PenSquare,
  Newspaper,
  Zap,
  Star,
  Clock,
  CheckCircle2,
  XCircle,
  CalendarClock,
  Users,
  UserCheck,
  MessageSquarePlus,
  FolderTree,
  Map,
  MapPin,
  Landmark,
  Navigation,
  Video,
  Tv,
  Bell,
  Megaphone,
  BarChart3,
  Image,
  Share2,
  Globe,
  UserCog,
  ShieldCheck,
  Settings,
  FileText,
  Download,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ModuleId, UserRole } from '../types';

export interface NavItem {
  id: ModuleId;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  roles: UserRole[];
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Overview',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard & Analytics',
        icon: LayoutDashboard,
        roles: ['admin', 'editor', 'reporter'],
      },
    ],
  },
  {
    title: 'Newsroom Desk',
    items: [
      { id: 'create-news', label: 'Create News', icon: PenSquare, roles: ['admin', 'editor', 'reporter'] },
      { id: 'all-news', label: 'All News', icon: Newspaper, roles: ['admin', 'editor', 'reporter'] },
      { id: 'breaking-news', label: 'Breaking News', icon: Zap, roles: ['admin', 'editor'] },
      { id: 'featured-news', label: 'Featured News', icon: Star, roles: ['admin', 'editor'] },
      { id: 'pending-news', label: 'Pending News', icon: Clock, roles: ['admin', 'editor', 'reporter'] },
      { id: 'published-news', label: 'Published News', icon: CheckCircle2, roles: ['admin', 'editor', 'reporter'] },
      { id: 'rejected-news', label: 'Rejected News', icon: XCircle, roles: ['admin', 'editor', 'reporter'] },
      { id: 'scheduled-news', label: 'Scheduled News', icon: CalendarClock, roles: ['admin', 'editor'] },
    ],
  },
  {
    title: 'Reporters & Citizens',
    items: [
      { id: 'reporters', label: 'Reporter Management', icon: Users, roles: ['admin', 'editor'] },
      { id: 'reporter-approvals', label: 'Reporter Approvals', icon: UserCheck, roles: ['admin', 'editor'] },
      { id: 'citizen-news', label: 'Citizen Submissions', icon: MessageSquarePlus, roles: ['admin', 'editor'] },
    ],
  },
  {
    title: 'Categories & Locations',
    items: [
      { id: 'categories', label: 'News Categories', icon: FolderTree, roles: ['admin', 'editor'] },
      { id: 'states', label: 'State Management', icon: Map, roles: ['admin', 'editor'] },
      { id: 'districts', label: 'District Management', icon: MapPin, roles: ['admin', 'editor'] },
      { id: 'constituencies', label: 'Constituencies', icon: Landmark, roles: ['admin', 'editor'] },
      { id: 'mandals-villages', label: 'Mandals & Villages', icon: Navigation, roles: ['admin', 'editor'] },
    ],
  },
  {
    title: 'Broadcast & Media',
    items: [
      { id: 'videos', label: 'Video News', icon: Video, roles: ['admin', 'editor'] },
      { id: 'live-tv', label: 'Live TV Management', icon: Tv, roles: ['admin', 'editor'] },
      { id: 'media', label: 'Media Library', icon: Image, roles: ['admin', 'editor', 'reporter'] },
      { id: 'share-card', label: 'News Share Card', icon: Share2, roles: ['admin', 'editor', 'reporter'] },
    ],
  },
  {
    title: 'Audience & Revenue',
    items: [
      { id: 'notifications', label: 'Push Notifications', icon: Bell, roles: ['admin', 'editor'] },
      { id: 'advertisements', label: 'Advertisement Manager', icon: Megaphone, roles: ['admin'] },
      { id: 'polls', label: 'Poll Management', icon: BarChart3, roles: ['admin', 'editor'] },
    ],
  },
  {
    title: 'System & Security',
    items: [
      { id: 'wordpress', label: 'WordPress API', icon: Globe, roles: ['admin'] },
      { id: 'users', label: 'User Management', icon: UserCog, roles: ['admin'] },
      { id: 'roles', label: 'Roles & Permissions', icon: ShieldCheck, roles: ['admin'] },
      { id: 'settings', label: 'App Settings', icon: Settings, roles: ['admin'] },
      { id: 'audit-logs', label: 'Audit Logs', icon: FileText, roles: ['admin'] },
      { id: 'backup-export', label: 'Backup & Export', icon: Download, roles: ['admin'] },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export const ALL_PERMISSIONS = [
  { key: 'news.create', label: 'Create & submit news drafts' },
  { key: 'news.edit', label: 'Edit submitted news copy' },
  { key: 'news.review', label: 'Review & approve as editor' },
  { key: 'news.publish', label: 'Final publish, schedule & unpublish' },
  { key: 'news.delete', label: 'Delete news articles' },
  { key: 'reporters.manage', label: 'Manage reporters & registrations' },
  { key: 'citizen.review', label: 'Moderate citizen submissions' },
  { key: 'taxonomy.manage', label: 'Manage categories & locations' },
  { key: 'videos.manage', label: 'Manage video news & Live TV' },
  { key: 'media.upload', label: 'Upload files to media library' },
  { key: 'notifications.send', label: 'Create & queue push alerts' },
  { key: 'ads.manage', label: 'Manage advertisement placements' },
  { key: 'polls.manage', label: 'Create & close reader polls' },
  { key: 'wordpress.sync', label: 'Configure & import WordPress posts' },
  { key: 'users.manage', label: 'Manage user accounts & roles' },
  { key: 'settings.manage', label: 'Update global app settings' },
  { key: 'audit.view', label: 'View immutable audit logs' },
  { key: 'backup.export', label: 'Run JSON/CSV data backups' },
] as const;

export function getModuleTitle(id: ModuleId): string {
  return ALL_NAV_ITEMS.find((item) => item.id === id)?.label || 'Dashboard';
}

export function canAccessModule(role: UserRole, id: ModuleId): boolean {
  const item = ALL_NAV_ITEMS.find((i) => i.id === id);
  return item ? item.roles.includes(role) : false;
}
