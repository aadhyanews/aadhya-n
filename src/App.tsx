import React, { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { BrandingProvider } from './contexts/BrandingContext';
import { ToastProvider } from './contexts/ToastContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { isFirebasePlaceholder } from './lib/firebase';
import { canAccessModule } from './lib/navigation';
import { AuthScreen } from './components/auth/AuthScreen';
import { AdminShell } from './components/layout/AdminShell';
import { ReaderApp } from './components/reader/ReaderApp';
import { IntroSplash } from './components/ui/IntroSplash';
import { OfflineIndicator } from './components/ui/PWAInstallButton';
import { BrandMark, EmptyState } from './components/ui/Primitives';
import { DashboardModule } from './components/modules/DashboardModule';
import { NewsEditorModule } from './components/modules/NewsEditorModule';
import { NewsListModule } from './components/modules/NewsListModule';
import {
  CitizenNewsModule,
  ReporterApprovalsModule,
  ReporterManagementModule,
} from './components/modules/ReportersModule';
import { CategoriesModule, LocationsModule } from './components/modules/TaxonomyModule';
import {
  LiveTvModule,
  MediaLibraryModule,
  ShareCardDesignerModule,
  VideoNewsModule,
} from './components/modules/BroadcastMediaModule';
import {
  AdvertisementModule,
  PollsModule,
  PushNotificationsModule,
} from './components/modules/EngagementModule';
import {
  AppSettingsModule,
  AuditLogsModule,
  BackupExportModule,
  RolesPermissionsModule,
  UserManagementModule,
  WordPressModule,
} from './components/modules/SystemAdminModule';
import type { ModuleId, NewsArticle } from './types';

function AdminWorkspace({ onOpenReader }: { onOpenReader: () => void }) {
  const { authReady, user, isActiveStaff, role } = useAuth();
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [editingArticle, setEditingArticle] = useState<NewsArticle | null>(null);
  const [editorPrefill, setEditorPrefill] = useState<Partial<NewsArticle> | null>(null);
  const [shareCardArticle, setShareCardArticle] = useState<NewsArticle | null>(null);

  if (isFirebasePlaceholder) {
    return (
      <div className="min-h-screen bg-[#F8F8F7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-neutral-200 rounded-lg p-6 space-y-4">
          <BrandMark />
          <h1 className="text-lg font-bold text-neutral-900">Firebase Configuration Required</h1>
          <p className="text-sm text-neutral-600 leading-relaxed">
            Replace the placeholder values in <span className="font-mono text-xs">firebase-applet-config.json</span> with your AADHYA NEWS Firebase project configuration to launch the admin dashboard.
          </p>
        </div>
      </div>
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8F8F7] flex flex-col items-center justify-center gap-4 p-6">
        <BrandMark />
        <p className="text-xs text-neutral-500">Verifying editorial session...</p>
      </div>
    );
  }

  if (!user || !isActiveStaff) {
    return <AuthScreen onOpenReader={onOpenReader} />;
  }

  const handleNewArticle = () => {
    setEditingArticle(null);
    setEditorPrefill(null);
    setActiveModule('create-news');
  };

  const handleEditArticle = (article: NewsArticle) => {
    setEditingArticle(article);
    setEditorPrefill(null);
    setActiveModule('create-news');
  };

  const handleOpenShareCard = (article: NewsArticle) => {
    setShareCardArticle(article);
    setActiveModule('share-card');
  };

  const handleConvertCitizen = (prefill: Partial<NewsArticle>) => {
    setEditingArticle(null);
    setEditorPrefill(prefill);
    setActiveModule('create-news');
  };

  const renderModule = () => {
    if (!canAccessModule(role, activeModule)) {
      return (
        <EmptyState
          title="Restricted module"
          description="Your current role does not have permission to view this section."
        />
      );
    }

    switch (activeModule) {
      case 'dashboard':
        return (
          <DashboardModule
            onNavigate={setActiveModule}
            onEditArticle={handleEditArticle}
            onNewArticle={handleNewArticle}
          />
        );
      case 'create-news':
        return (
          <NewsEditorModule
            editingArticle={editingArticle}
            prefillData={editorPrefill}
            onSaved={(_id, status) => {
              setEditingArticle(null);
              setEditorPrefill(null);
              if (status === 'published') setActiveModule('published-news');
              else if (status === 'scheduled') setActiveModule('scheduled-news');
              else if (status === 'pending' || status === 'editor_reviewed')
                setActiveModule('pending-news');
              else setActiveModule('all-news');
            }}
            onCancel={() => {
              setEditingArticle(null);
              setEditorPrefill(null);
              setActiveModule('all-news');
            }}
          />
        );
      case 'all-news':
      case 'breaking-news':
      case 'featured-news':
      case 'pending-news':
      case 'published-news':
      case 'rejected-news':
      case 'scheduled-news':
        return (
          <NewsListModule
            view={activeModule}
            onNewArticle={handleNewArticle}
            onEditArticle={handleEditArticle}
            onOpenShareCard={handleOpenShareCard}
          />
        );
      case 'reporters':
        return <ReporterManagementModule />;
      case 'reporter-approvals':
        return <ReporterApprovalsModule />;
      case 'citizen-news':
        return <CitizenNewsModule onConvertToNews={handleConvertCitizen} />;
      case 'categories':
        return <CategoriesModule />;
      case 'states':
      case 'districts':
      case 'constituencies':
      case 'mandals-villages':
        return <LocationsModule mode={activeModule} />;
      case 'videos':
        return <VideoNewsModule />;
      case 'live-tv':
        return <LiveTvModule />;
      case 'notifications':
        return <PushNotificationsModule />;
      case 'advertisements':
        return <AdvertisementModule />;
      case 'polls':
        return <PollsModule />;
      case 'media':
        return <MediaLibraryModule />;
      case 'share-card':
        return <ShareCardDesignerModule initialArticle={shareCardArticle} />;
      case 'wordpress':
        return <WordPressModule />;
      case 'users':
        return <UserManagementModule />;
      case 'roles':
        return <RolesPermissionsModule />;
      case 'settings':
        return <AppSettingsModule />;
      case 'audit-logs':
        return <AuditLogsModule />;
      case 'backup-export':
        return <BackupExportModule />;
      default:
        return null;
    }
  };

  return (
    <AdminShell
      activeModule={activeModule}
      onNavigate={setActiveModule}
      onNewArticle={handleNewArticle}
      onOpenReader={onOpenReader}
    >
      {renderModule()}
    </AdminShell>
  );
}

function readSurfaceFromPath(): 'reader' | 'admin' {
  if (typeof window === 'undefined') return 'reader';
  return window.location.pathname.startsWith('/admin') ? 'admin' : 'reader';
}

function RootRouter() {
  const [surface, setSurface] = useState<'reader' | 'admin'>(() => readSurfaceFromPath());

  useEffect(() => {
    const onPopState = () => setSurface(readSurfaceFromPath());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateSurface = useCallback((next: 'reader' | 'admin') => {
    const targetPath = next === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setSurface(next);
  }, []);

  if (surface === 'admin') {
    return <AdminWorkspace onOpenReader={() => navigateSurface('reader')} />;
  }
  return <ReaderApp onOpenAdmin={() => navigateSurface('admin')} />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <BrandingProvider>
          <AuthProvider>
            <IntroSplash />
            <OfflineIndicator />
            <RootRouter />
          </AuthProvider>
        </BrandingProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
