import React, { useEffect, useMemo, useState } from 'react';
import {
  Menu,
  X,
  Search,
  PenSquare,
  LogOut,
  Bell,
  ChevronDown,
  Check,
  Newspaper,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  orderBy,
  query,
  updateDoc,
  where,
  getDocs,
} from 'firebase/firestore';
import { useAuth } from '../../contexts/AuthContext';
import { COLLECTIONS } from '../../config/schema';
import { db } from '../../lib/firebase';
import { getModuleTitle, NAV_GROUPS } from '../../lib/navigation';
import { formatTimestamp } from '../../lib/sanitize';
import { BrandMark, BTN_PRIMARY, Modal } from '../ui/Primitives';
import { PWAInstallButton } from '../ui/PWAInstallButton';
import type { ModuleId, ReporterNotification } from '../../types';

export function AdminShell({
  activeModule,
  onNavigate,
  onNewArticle,
  onOpenReader,
  children,
}: {
  activeModule: ModuleId;
  onNavigate: (id: ModuleId) => void;
  onNewArticle: () => void;
  onOpenReader?: () => void;
  children: React.ReactNode;
}) {
  const { profile, role, isEditorOrAdmin, signOutUser } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [navSearch, setNavSearch] = useState('');
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<ReporterNotification[]>([]);
  const [loadingNotifs, setLoadingNotifs] = useState(false);

  const filteredGroups = useMemo(() => {
    const term = navSearch.trim().toLowerCase();
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (!item.roles.includes(role)) return false;
        if (!term) return true;
        return item.label.toLowerCase().includes(term);
      }),
    })).filter((g) => g.items.length > 0);
  }, [navSearch, role]);

  const loadNotifications = async () => {
    if (!profile) return;
    setLoadingNotifs(true);
    try {
      const colRef = collection(db, COLLECTIONS.reporterNotifications);
      const q = isEditorOrAdmin
        ? query(colRef, orderBy('createdAt', 'desc'), limit(25))
        : query(colRef, where('recipientUid', '==', profile.uid), limit(40));
      const snap = await getDocs(q);
      setNotifications(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ReporterNotification, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
          .slice(0, 25)
      );
    } catch {
      // Ignore composite-index errors silently in drawer; user can retry or inspect workflow module.
      setNotifications([]);
    } finally {
      setLoadingNotifs(false);
    }
  };

  useEffect(() => {
    if (notifOpen) {
      void loadNotifications();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifOpen]);

  const markRead = async (id: string) => {
    try {
      await updateDoc(doc(db, COLLECTIONS.reporterNotifications, id), { isRead: true });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch {
      // Ignore if not owner/admin
    }
  };

  const handleSelectNav = (id: ModuleId) => {
    if (id === 'create-news') {
      onNewArticle();
    } else {
      onNavigate(id);
    }
    setSidebarOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-neutral-200">
      <div className="h-14 px-4 flex items-center justify-between border-b border-neutral-200 shrink-0">
        <button
          type="button"
          onClick={() => handleSelectNav('dashboard')}
          className="text-left focus-visible:outline-none"
        >
          <BrandMark />
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-neutral-500 hover:text-neutral-900 rounded-md"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-3 py-3 border-b border-neutral-200 shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={navSearch}
            onChange={(e) => setNavSearch(e.target.value)}
            placeholder="Jump to module..."
            aria-label="Filter navigation modules"
            className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-neutral-50 border border-neutral-200 rounded-md text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:bg-white focus:border-[#C4161C]"
          />
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5" aria-label="Admin modules">
        {filteredGroups.map((group) => (
          <div key={group.title} className="space-y-0.5">
            <div className="px-2.5 pb-1 text-[11px] font-semibold text-neutral-400">
              {group.title}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNav(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-[13px] rounded-md transition-colors text-left ${
                    isActive
                      ? 'bg-[#FDF2F2] text-[#C4161C] font-semibold'
                      : 'text-neutral-700 font-medium hover:bg-neutral-100 hover:text-neutral-900'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#C4161C]' : 'text-neutral-500'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}
        {filteredGroups.length === 0 && (
          <p className="px-2.5 text-xs text-neutral-500">No matching modules.</p>
        )}
      </nav>

      <div className="px-4 py-3 border-t border-neutral-200 shrink-0 text-[11px] text-neutral-500 flex items-center justify-between">
        <span className="truncate font-telugu">ఆధ్య న్యూస్ డెస్క్</span>
        <span className="capitalize shrink-0">{role}</span>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F8F7] flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[272px] max-w-[82vw] h-full">{sidebarContent}</aside>
        </div>
      )}

      {/* Main viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-neutral-200 px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 -ml-1.5 text-neutral-600 hover:text-neutral-900 rounded-md hover:bg-neutral-100 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-neutral-400 whitespace-nowrap shrink-0">
                AADHYA NEWS
              </span>
              <span className="hidden sm:inline text-neutral-300" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-neutral-900 truncate">
                {getModuleTitle(activeModule)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenReader && (
              <button
                type="button"
                onClick={onOpenReader}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-neutral-700 bg-white border border-neutral-300 rounded-md hover:bg-neutral-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Newspaper className="w-3.5 h-3.5 text-[#C4161C]" />
                <span className="hidden sm:inline">Reader App</span>
              </button>
            )}
            <PWAInstallButton variant="compact" label="Install App" />
            {activeModule !== 'create-news' && (
              <button type="button" onClick={onNewArticle} className={BTN_PRIMARY}>
                <PenSquare className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Create News</span>
                <span className="sm:hidden">New</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label="Workflow notifications"
              className="p-2 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-md transition-colors shrink-0"
            >
              <Bell className="w-4 h-4" />
            </button>

            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((o) => !o)}
                className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-neutral-100 transition-colors text-left"
              >
                <span className="w-7 h-7 rounded-md bg-neutral-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {(profile?.displayName || 'A').charAt(0).toUpperCase()}
                </span>
                <span className="hidden md:block text-xs font-medium text-neutral-800 max-w-[130px] truncate">
                  {profile?.displayName || 'Account'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-neutral-400 hidden md:block" />
              </button>

              {accountMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setAccountMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-1.5 w-60 bg-white border border-neutral-200 rounded-lg shadow-lg z-20 py-2">
                    <div className="px-3.5 py-2 border-b border-neutral-100">
                      <p className="text-sm font-semibold text-neutral-900 truncate">
                        {profile?.displayName}
                      </p>
                      <p className="text-xs text-neutral-500 truncate">{profile?.email}</p>
                      <p className="text-[11px] text-neutral-600 mt-1 capitalize">
                        Role: {role}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        void signOutUser();
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#C4161C] hover:bg-[#FDF2F2] transition-colors text-left"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>

      <Modal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Reporter & Workflow Notifications"
        subtitle="Approval, review, and rejection updates recorded in Firestore."
        maxWidth="max-w-lg"
      >
        {loadingNotifs ? (
          <p className="text-sm text-neutral-500 py-6 text-center">Loading notifications...</p>
        ) : notifications.length === 0 ? (
          <p className="text-sm text-neutral-500 py-8 text-center">
            No workflow notifications yet. Notifications appear here whenever a reporter application or submitted story is reviewed, approved, or rejected.
          </p>
        ) : (
          <ul className="divide-y divide-neutral-200">
            {notifications.map((n) => (
              <li key={n.id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`font-semibold ${
                        n.type === 'approved'
                          ? 'text-emerald-700'
                          : n.type === 'rejected'
                            ? 'text-[#C4161C]'
                            : 'text-amber-700'
                      }`}
                    >
                      {n.type === 'approved'
                        ? 'Approved'
                        : n.type === 'rejected'
                          ? 'Rejected'
                          : n.type === 'review'
                            ? 'In Review'
                            : 'Update'}
                    </span>
                    <span className="text-neutral-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-neutral-500 truncate">{n.recipientName}</span>
                    <span className="text-neutral-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-neutral-400 font-mono text-[11px] tabular-nums">
                      {formatTimestamp(n.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-neutral-900 font-telugu">{n.title}</p>
                  <p className="text-xs text-neutral-600 leading-relaxed font-telugu">
                    {n.message}
                  </p>
                </div>
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => void markRead(n.id)}
                    className="p-1.5 text-neutral-500 hover:text-emerald-700 rounded-md hover:bg-neutral-100 shrink-0"
                    title="Mark as read"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}
