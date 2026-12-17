import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Database, PenSquare, RefreshCw } from 'lucide-react';
import { COLLECTIONS } from '../../config/schema';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { isSampleDataSeeded, seedSampleNewsroomData } from '../../lib/audit';
import { db, formatUserFriendlyError, handleFirestoreError, OperationType } from '../../lib/firebase';
import { formatTimestamp } from '../../lib/sanitize';
import {
  BTN_GHOST,
  BTN_PRIMARY,
  BTN_SECONDARY,
  EmptyState,
  PageHeader,
  SafeImage,
  StatusText,
  TableSkeleton,
} from '../ui/Primitives';
import type { ModuleId, NewsArticle } from '../../types';

interface CountsState {
  reporters: number;
  pendingRequests: number;
  citizenPending: number;
  videos: number;
  categories: number;
  liveChannels: number;
}

export function DashboardModule({
  onNavigate,
  onEditArticle,
  onNewArticle,
}: {
  onNavigate: (id: ModuleId) => void;
  onEditArticle: (article: NewsArticle) => void;
  onNewArticle: () => void;
}) {
  const { profile, isAdmin, isEditorOrAdmin } = useAuth();
  const { notify } = useToast();
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [counts, setCounts] = useState<CountsState>({
    reporters: 0,
    pendingRequests: 0,
    citizenPending: 0,
    videos: 0,
    categories: 0,
    liveChannels: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seeded, setSeeded] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(null);
    try {
      const newsCol = collection(db, COLLECTIONS.news);
      const newsQ = isEditorOrAdmin
        ? query(newsCol, orderBy('updatedAt', 'desc'), limit(120))
        : query(newsCol, where('authorId', '==', profile.uid), limit(120));

      const newsSnap = await getDocs(newsQ).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, COLLECTIONS.news)
      );
      const list = newsSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<NewsArticle, 'id'>) }))
        .sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
      setArticles(list);

      if (isEditorOrAdmin) {
        const safeCount = async (qRef: ReturnType<typeof query>) => {
          try {
            const snap = await getCountFromServer(qRef);
            return snap.data().count;
          } catch {
            return 0;
          }
        };
        const [reporters, pendingRequests, citizenPending, videos, categories, liveChannels] =
          await Promise.all([
            safeCount(query(collection(db, COLLECTIONS.reporters))),
            safeCount(
              query(collection(db, COLLECTIONS.reporterRequests), where('status', '==', 'pending'))
            ),
            safeCount(
              query(collection(db, COLLECTIONS.citizenNews), where('status', '==', 'pending'))
            ),
            safeCount(query(collection(db, COLLECTIONS.videos))),
            safeCount(query(collection(db, COLLECTIONS.categories))),
            safeCount(query(collection(db, COLLECTIONS.liveTv), where('isLive', '==', true))),
          ]);
        setCounts({
          reporters,
          pendingRequests,
          citizenPending,
          videos,
          categories,
          liveChannels,
        });
      }

      if (isAdmin) {
        const already = await isSampleDataSeeded();
        setSeeded(already);
      }
    } catch (err) {
      setError(formatUserFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [profile, isAdmin, isEditorOrAdmin]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const metrics = useMemo(() => {
    let published = 0;
    let pending = 0;
    let editorReviewed = 0;
    let scheduled = 0;
    let rejected = 0;
    let draft = 0;
    let breaking = 0;
    let featured = 0;
    let totalViews = 0;
    const byCategory = new Map<string, number>();

    for (const a of articles) {
      if (a.status === 'published') published += 1;
      else if (a.status === 'pending') pending += 1;
      else if (a.status === 'editor_reviewed') editorReviewed += 1;
      else if (a.status === 'scheduled') scheduled += 1;
      else if (a.status === 'rejected') rejected += 1;
      else if (a.status === 'draft') draft += 1;
      if (a.isBreaking) breaking += 1;
      if (a.isFeatured) featured += 1;
      totalViews += Number(a.viewsCount || 0);
      const cat = a.categoryName || 'Uncategorized';
      byCategory.set(cat, (byCategory.get(cat) || 0) + 1);
    }

    const categoryChart = Array.from(byCategory.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 7);

    const statusChart = [
      { stage: 'Draft', count: draft },
      { stage: 'Pending', count: pending },
      { stage: 'Reviewed', count: editorReviewed },
      { stage: 'Scheduled', count: scheduled },
      { stage: 'Published', count: published },
      { stage: 'Rejected', count: rejected },
    ];

    return {
      published,
      pending,
      editorReviewed,
      scheduled,
      rejected,
      draft,
      breaking,
      featured,
      totalViews,
      categoryChart,
      statusChart,
    };
  }, [articles]);

  const handleSeed = async () => {
    if (!profile) return;
    setSeeding(true);
    try {
      const created = await seedSampleNewsroomData(profile);
      if (created) {
        notify('success', 'Starter Telugu newsroom data loaded into Firestore.');
        setSeeded(true);
        await loadDashboard();
      } else {
        notify('info', 'Starter sample data has already been loaded.');
        setSeeded(true);
      }
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard & Analytics"
        description="Live editorial overview, workflow queue, and category distribution for AADHYA NEWS."
        actions={
          <>
            {isAdmin && !seeded && articles.length === 0 && (
              <button
                type="button"
                onClick={() => void handleSeed()}
                disabled={seeding}
                className={BTN_SECONDARY}
              >
                <Database className="w-3.5 h-3.5" />
                {seeding ? 'Loading sample...' : 'Load Sample Telugu Data'}
              </button>
            )}
            <button type="button" onClick={() => void loadDashboard()} className={BTN_SECONDARY}>
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </>
        }
      />

      {error && (
        <div
          role="alert"
          className="p-4 bg-[#FDF2F2] border border-[#C4161C]/30 rounded-lg text-sm text-[#991015]"
        >
          {error}
        </div>
      )}

      {/* Primary KPI row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Key metrics">
        <button
          type="button"
          onClick={() => onNavigate('published-news')}
          className="text-left bg-white border border-neutral-200 hover:border-neutral-300 rounded-lg p-5 transition-colors"
        >
          <p className="text-xs font-medium text-neutral-500">Published News</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-neutral-900 font-mono tabular-nums">
            {metrics.published}
          </p>
          <p className="mt-1.5 text-xs text-emerald-700 font-medium">
            {metrics.totalViews.toLocaleString('en-IN')} total views
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('pending-news')}
          className="text-left bg-white border border-neutral-200 hover:border-neutral-300 rounded-lg p-5 transition-colors"
        >
          <p className="text-xs font-medium text-neutral-500">Pending Review</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-neutral-900 font-mono tabular-nums">
            {metrics.pending + metrics.editorReviewed}
          </p>
          <p className="mt-1.5 text-xs text-amber-700 font-medium">
            {metrics.pending} submitted · {metrics.editorReviewed} editor reviewed
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(isEditorOrAdmin ? 'breaking-news' : 'all-news')}
          className="text-left bg-white border border-neutral-200 hover:border-neutral-300 rounded-lg p-5 transition-colors"
        >
          <p className="text-xs font-medium text-neutral-500">Breaking & Featured</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-[#C4161C] font-mono tabular-nums">
            {metrics.breaking}
          </p>
          <p className="mt-1.5 text-xs text-neutral-600">
            {metrics.featured} featured · {metrics.scheduled} scheduled
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(isEditorOrAdmin ? 'reporters' : 'create-news')}
          className="text-left bg-white border border-neutral-200 hover:border-neutral-300 rounded-lg p-5 transition-colors"
        >
          <p className="text-xs font-medium text-neutral-500">
            {isEditorOrAdmin ? 'Active Reporters' : 'Your Stories'}
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-neutral-900 font-mono tabular-nums">
            {isEditorOrAdmin ? counts.reporters : articles.length}
          </p>
          <p className="mt-1.5 text-xs text-neutral-600">
            {isEditorOrAdmin
              ? `${counts.pendingRequests} approvals · ${counts.citizenPending} citizen tips`
              : `${metrics.draft} drafts · ${metrics.rejected} rejected`}
          </p>
        </button>
      </section>

      {/* Secondary editorial strip for editors/admins */}
      {isEditorOrAdmin && (
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-neutral-200 border border-neutral-200 rounded-lg overflow-hidden">
          {[
            { label: 'Categories', value: counts.categories, target: 'categories' as ModuleId },
            { label: 'Video Bulletins', value: counts.videos, target: 'videos' as ModuleId },
            { label: 'Live TV Active', value: counts.liveChannels, target: 'live-tv' as ModuleId },
            {
              label: 'Citizen Queue',
              value: counts.citizenPending,
              target: 'citizen-news' as ModuleId,
            },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigate(item.target)}
              className="bg-white hover:bg-neutral-50 px-4 py-3 text-left flex items-center justify-between gap-2 transition-colors"
            >
              <span className="text-xs font-medium text-neutral-600">{item.label}</span>
              <span className="text-sm font-bold font-mono tabular-nums text-neutral-900">
                {item.value}
              </span>
            </button>
          ))}
        </section>
      )}

      {/* Reporter workflow summary */}
      <section className="bg-white border border-neutral-200 rounded-lg p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-neutral-100">
          <div>
            <h2 className="text-sm font-bold text-neutral-900">Editorial Approval Pipeline</h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Reporter submission flows through desk editor review before administrator publish approval.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pending-news')}
            className={BTN_GHOST}
          >
            Open review queue
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4">
          {[
            {
              step: '01. Reporter Submission',
              count: metrics.pending,
              note: 'Awaiting desk pickup',
              target: 'pending-news' as ModuleId,
            },
            {
              step: '02. Editor Review',
              count: metrics.editorReviewed,
              note: 'Verified copy for admin',
              target: 'pending-news' as ModuleId,
            },
            {
              step: '03. Scheduled Release',
              count: metrics.scheduled,
              note: 'Queued by timestamp',
              target: (isEditorOrAdmin ? 'scheduled-news' : 'all-news') as ModuleId,
            },
            {
              step: '04. Published to App',
              count: metrics.published,
              note: 'Live on Android feed',
              target: 'published-news' as ModuleId,
            },
          ].map((stage) => (
            <button
              key={stage.step}
              type="button"
              onClick={() => onNavigate(stage.target)}
              className="text-left p-3.5 rounded-md border border-neutral-200 hover:border-[#C4161C]/40 transition-colors"
            >
              <p className="text-xs font-semibold text-neutral-800">{stage.step}</p>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-neutral-900">
                {stage.count}
              </p>
              <p className="mt-0.5 text-[11px] text-neutral-500">{stage.note}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Analytics charts */}
      {articles.length > 0 && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-neutral-200 rounded-lg p-5">
            <h2 className="text-sm font-bold text-neutral-900">Articles by Category</h2>
            <p className="text-xs text-neutral-500 mt-0.5 mb-4">
              Distribution across the latest {articles.length} stories in Firestore.
            </p>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.categoryChart} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#4B5563' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E5E7EB',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" name="Articles" fill="#C4161C" radius={[4, 4, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-neutral-200 rounded-lg p-5">
            <h2 className="text-sm font-bold text-neutral-900">Status Breakdown</h2>
            <p className="text-xs text-neutral-500 mt-0.5 mb-4">
              Current workflow stage volume across the news desk.
            </p>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.statusChart} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#4B5563' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E5E7EB',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" name="Stories" fill="#18181B" radius={[4, 4, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}

      {/* Recent stories */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-neutral-900">Recent News Activity</h2>
          <button type="button" onClick={() => onNavigate('all-news')} className={BTN_GHOST}>
            View all news
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {loading ? (
          <TableSkeleton rows={4} cols={4} />
        ) : articles.length === 0 ? (
          <EmptyState
            title="No news articles yet"
            description="Start by publishing your first Telugu headline, or load the starter AADHYA NEWS dataset to explore all categories, locations, and workflows."
            action={
              <div className="flex items-center gap-2.5 flex-wrap justify-center">
                <button type="button" onClick={onNewArticle} className={BTN_PRIMARY}>
                  <PenSquare className="w-3.5 h-3.5" />
                  Create First News
                </button>
                {isAdmin && !seeded && (
                  <button
                    type="button"
                    onClick={() => void handleSeed()}
                    disabled={seeding}
                    className={BTN_SECONDARY}
                  >
                    <Database className="w-3.5 h-3.5" />
                    {seeding ? 'Loading...' : 'Load Sample Telugu Data'}
                  </button>
                )}
              </div>
            }
          />
        ) : (
          <div className="bg-white border border-neutral-200 rounded-lg overflow-hidden">
            <div className="divide-y divide-neutral-200">
              {articles.slice(0, 6).map((article) => (
                <div
                  key={article.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-neutral-50 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-20 h-14 rounded overflow-hidden shrink-0 border border-neutral-200">
                      <SafeImage
                        src={article.coverImage}
                        alt={article.headline}
                        fallbackLabel="News"
                      />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <button
                        type="button"
                        onClick={() => onEditArticle(article)}
                        className="text-left text-sm font-semibold text-neutral-900 hover:text-[#C4161C] line-clamp-1 font-telugu transition-colors"
                      >
                        {article.headline}
                      </button>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-500">
                        <StatusText status={article.status} />
                        <span aria-hidden="true">·</span>
                        <span className="font-telugu">{article.categoryName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-telugu">{article.reporterName}</span>
                        {article.isBreaking && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#C4161C] font-semibold">Breaking</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                    <div className="text-right">
                      <p className="text-xs font-mono tabular-nums font-semibold text-neutral-800">
                        {Number(article.viewsCount || 0).toLocaleString('en-IN')} views
                      </p>
                      <p className="text-[11px] text-neutral-400 font-mono tabular-nums">
                        {formatTimestamp(article.updatedAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onEditArticle(article)}
                      className={BTN_SECONDARY}
                    >
                      Open
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
