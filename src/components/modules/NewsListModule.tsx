import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Search,
  PenSquare,
  RefreshCw,
  Trash2,
  CheckCircle2,
  XCircle,
  EyeOff,
  Share2,
  Zap,
  Star,
} from 'lucide-react';
import { COLLECTIONS } from '../../config/schema';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { recordAuditLog, sendReporterNotification } from '../../lib/audit';
import { db, formatUserFriendlyError, handleFirestoreError, OperationType } from '../../lib/firebase';
import { formatTimestamp, sanitizeHtml } from '../../lib/sanitize';
import {
  BTN_GHOST,
  BTN_PRIMARY,
  BTN_SECONDARY,
  ConfirmDialog,
  EmptyState,
  Field,
  INPUT_CLS,
  Modal,
  PageHeader,
  SafeImage,
  StatusText,
  TableSkeleton,
} from '../ui/Primitives';
import type { ModuleId, NewsArticle, NewsStatus } from '../../types';

const VIEW_META: Record<string, { title: string; description: string }> = {
  'all-news': {
    title: 'All News',
    description: 'Browse, filter, and manage all Telugu news articles across every workflow stage.',
  },
  'breaking-news': {
    title: 'Breaking News',
    description: 'Manage high-priority breaking stories pinned to the AADHYA NEWS ticker.',
  },
  'featured-news': {
    title: 'Featured News',
    description: 'Curate lead carousel and featured spotlight stories on the Android home screen.',
  },
  'pending-news': {
    title: 'Pending News & Approval Queue',
    description: 'Review reporter submissions, record editor review notes, approve for publishing, or reject with feedback.',
  },
  'published-news': {
    title: 'Published News',
    description: 'All articles currently live in the AADHYA NEWS mobile application.',
  },
  'rejected-news': {
    title: 'Rejected News',
    description: 'Stories returned to reporters with editorial feedback.',
  },
  'scheduled-news': {
    title: 'Scheduled News',
    description: 'Articles queued with a target publish date and time.',
  },
};

export function NewsListModule({
  view,
  onNewArticle,
  onEditArticle,
  onOpenShareCard,
}: {
  view: Extract<
    ModuleId,
    | 'all-news'
    | 'breaking-news'
    | 'featured-news'
    | 'pending-news'
    | 'published-news'
    | 'rejected-news'
    | 'scheduled-news'
  >;
  onNewArticle: () => void;
  onEditArticle: (article: NewsArticle) => void;
  onOpenShareCard: (article: NewsArticle) => void;
}) {
  const { profile, role, isAdmin, isEditorOrAdmin } = useAuth();
  const { notify } = useToast();

  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const [reviewing, setReviewing] = useState<NewsArticle | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [acting, setActing] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<NewsArticle | null>(null);

  const loadArticles = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(null);
    try {
      const colRef = collection(db, COLLECTIONS.news);
      const q = isEditorOrAdmin
        ? query(colRef, orderBy('updatedAt', 'desc'), limit(150))
        : query(colRef, where('authorId', '==', profile.uid), limit(150));
      const snap = await getDocs(q).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, COLLECTIONS.news)
      );
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<NewsArticle, 'id'>) }))
        .sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
      setArticles(list);
    } catch (err) {
      setError(formatUserFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [profile, isEditorOrAdmin]);

  useEffect(() => {
    void loadArticles();
    setStatusFilter('all');
  }, [loadArticles, view]);

  const categories = useMemo(
    () => Array.from(new Set(articles.map((a) => a.categoryName).filter(Boolean))),
    [articles]
  );

  const visible = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return articles.filter((a) => {
      if (view === 'breaking-news' && !a.isBreaking) return false;
      if (view === 'featured-news' && !a.isFeatured) return false;
      if (view === 'pending-news' && a.status !== 'pending' && a.status !== 'editor_reviewed')
        return false;
      if (view === 'published-news' && a.status !== 'published') return false;
      if (view === 'rejected-news' && a.status !== 'rejected') return false;
      if (view === 'scheduled-news' && a.status !== 'scheduled') return false;
      if (view === 'all-news' && statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && a.categoryName !== categoryFilter) return false;
      if (term) {
        const haystack =
          `${a.headline} ${a.shortSummary} ${a.reporterName} ${a.categoryName} ${a.districtName || ''}`.toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      return true;
    });
  }, [articles, view, statusFilter, categoryFilter, searchTerm]);

  const toggleFlag = async (article: NewsArticle, field: 'isBreaking' | 'isFeatured') => {
    if (!isAdmin || !profile) return;
    const nextVal = !article[field];
    try {
      await updateDoc(doc(db, COLLECTIONS.news, article.id), {
        [field]: nextVal,
        updatedAt: serverTimestamp(),
      }).catch((err) =>
        handleFirestoreError(err, OperationType.UPDATE, `${COLLECTIONS.news}/${article.id}`)
      );
      setArticles((prev) =>
        prev.map((a) => (a.id === article.id ? { ...a, [field]: nextVal } : a))
      );
      await recordAuditLog({
        actor: profile,
        action: 'edit',
        module: 'news',
        entityId: article.id,
        entityTitle: article.headline,
        details: `${field} set to ${nextVal}`,
      });
      notify('success', `${field === 'isBreaking' ? 'Breaking' : 'Featured'} flag updated.`);
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    }
  };

  const handleWorkflowTransition = async (article: NewsArticle, nextStatus: NewsStatus) => {
    if (!profile) return;
    if (nextStatus === 'rejected' && rejectionReason.trim().length < 3) {
      notify('error', 'Please enter a short rejection reason for the reporter.');
      return;
    }
    setActing(true);
    try {
      const payload: Record<string, unknown> = {
        status: nextStatus,
        reviewNotes: reviewNotes.trim().slice(0, 500),
        rejectionReason: nextStatus === 'rejected' ? rejectionReason.trim().slice(0, 500) : '',
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === 'published' && isAdmin) {
        payload.publishedAt = new Date().toISOString();
      }
      await updateDoc(doc(db, COLLECTIONS.news, article.id), payload).catch((err) =>
        handleFirestoreError(err, OperationType.UPDATE, `${COLLECTIONS.news}/${article.id}`)
      );
      await recordAuditLog({
        actor: profile,
        action:
          nextStatus === 'published'
            ? 'publish'
            : nextStatus === 'unpublished'
              ? 'unpublish'
              : nextStatus === 'rejected'
                ? 'reject'
                : 'review',
        module: 'news',
        entityId: article.id,
        entityTitle: article.headline,
        details: `Workflow transition ${article.status} -> ${nextStatus}`,
      });
      if (
        article.authorId &&
        (nextStatus === 'published' ||
          nextStatus === 'rejected' ||
          nextStatus === 'editor_reviewed')
      ) {
        await sendReporterNotification({
          recipientUid: article.authorId,
          recipientName: article.reporterName,
          title:
            nextStatus === 'published'
              ? 'Story Approved & Published'
              : nextStatus === 'rejected'
                ? 'Story Returned for Revision'
                : 'Story Cleared by Desk Editor',
          message:
            nextStatus === 'rejected'
              ? `"${article.headline}" was rejected. Reason: ${rejectionReason.trim()}`
              : nextStatus === 'published'
                ? `"${article.headline}" is now live on AADHYA NEWS.`
                : `"${article.headline}" passed editor review and is awaiting admin approval.`,
          type:
            nextStatus === 'published'
              ? 'approved'
              : nextStatus === 'rejected'
                ? 'rejected'
                : 'review',
          relatedEntityId: article.id,
          actorUid: profile.uid,
        });
      }
      notify('success', `Story marked as ${nextStatus.replace('_', ' ')}.`);
      setReviewing(null);
      setReviewNotes('');
      setRejectionReason('');
      await loadArticles();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setActing(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || !profile) return;
    setActing(true);
    try {
      await deleteDoc(doc(db, COLLECTIONS.news, deleteTarget.id)).catch((err) =>
        handleFirestoreError(err, OperationType.DELETE, `${COLLECTIONS.news}/${deleteTarget.id}`)
      );
      await recordAuditLog({
        actor: profile,
        action: 'delete',
        module: 'news',
        entityId: deleteTarget.id,
        entityTitle: deleteTarget.headline,
        details: 'Deleted news article',
      });
      setArticles((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      notify('success', 'Article deleted.');
      setDeleteTarget(null);
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setActing(false);
    }
  };

  const meta = VIEW_META[view];

  return (
    <div className="space-y-5">
      <PageHeader
        title={meta.title}
        description={meta.description}
        actions={
          <>
            <button type="button" onClick={() => void loadArticles()} className={BTN_SECONDARY}>
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button type="button" onClick={onNewArticle} className={BTN_PRIMARY}>
              <PenSquare className="w-3.5 h-3.5" />
              Create News
            </button>
          </>
        }
      />

      {/* Filter toolbar */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by Telugu headline, reporter, category, or district..."
            className={`${INPUT_CLS} pl-9`}
          />
        </div>
        {view === 'all-news' && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className={`${INPUT_CLS} md:w-48`}
          >
            <option value="all">All statuses</option>
            <option value="published">Published</option>
            <option value="pending">Pending Review</option>
            <option value="editor_reviewed">Editor Reviewed</option>
            <option value="scheduled">Scheduled</option>
            <option value="draft">Draft</option>
            <option value="rejected">Rejected</option>
            <option value="unpublished">Unpublished</option>
          </select>
        )}
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
          className={`${INPUT_CLS} md:w-48`}
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div role="alert" className="p-4 bg-[#FDF2F2] border border-[#C4161C]/30 rounded-lg text-sm text-[#991015]">
          {error}
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={6} cols={4} />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No matching articles"
          description="There are no stories matching the active view or search filter."
          action={
            <button type="button" onClick={onNewArticle} className={BTN_PRIMARY}>
              <PenSquare className="w-3.5 h-3.5" />
              Create News
            </button>
          }
        />
      ) : (
        <div className="bg-white border border-neutral-200 rounded-lg overflow-hidden">
          <div className="divide-y divide-neutral-200">
            {visible.map((article) => (
              <div
                key={article.id}
                className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-neutral-50 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div className="w-24 h-16 rounded overflow-hidden shrink-0 border border-neutral-200">
                    <SafeImage src={article.coverImage} alt={article.headline} fallbackLabel="News" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <button
                      type="button"
                      onClick={() => onEditArticle(article)}
                      className="text-left text-sm font-semibold text-neutral-900 hover:text-[#C4161C] line-clamp-2 font-telugu transition-colors"
                    >
                      {article.headline}
                    </button>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-500">
                      <StatusText status={article.status} />
                      <span aria-hidden="true">·</span>
                      <span className="font-telugu">{article.categoryName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-telugu">{article.reporterName}</span>
                      {article.districtName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{article.districtName}</span>
                        </>
                      )}
                      {article.isBreaking && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#C4161C] font-semibold">Breaking</span>
                        </>
                      )}
                      {article.isFeatured && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-neutral-800 font-semibold">Featured</span>
                        </>
                      )}
                      {article.isSponsored && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-700 font-semibold">
                            {article.sponsorLabel || 'Sponsored'}
                          </span>
                        </>
                      )}
                    </div>
                    {article.scheduledAt && article.status === 'scheduled' && (
                      <p className="text-[11px] text-amber-700 font-mono tabular-nums">
                        Scheduled: {article.scheduledAt.replace('T', ' ')}
                      </p>
                    )}
                    {article.rejectionReason && article.status === 'rejected' && (
                      <p className="text-[11px] text-[#C4161C]">
                        Feedback: {article.rejectionReason}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0 justify-between lg:justify-end">
                  <div className="text-left lg:text-right mr-2">
                    <p className="text-xs font-mono tabular-nums font-semibold text-neutral-800">
                      {Number(article.viewsCount || 0).toLocaleString('en-IN')} views
                    </p>
                    <p className="text-[11px] text-neutral-400 font-mono tabular-nums">
                      {formatTimestamp(article.updatedAt)}
                    </p>
                  </div>

                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => void toggleFlag(article, 'isBreaking')}
                        title="Toggle Breaking News"
                        aria-label="Toggle Breaking News"
                        className={`p-1.5 rounded-md border transition-colors ${
                          article.isBreaking
                            ? 'border-[#C4161C] text-[#C4161C] bg-[#FDF2F2]'
                            : 'border-neutral-200 text-neutral-400 hover:text-neutral-800'
                        }`}
                      >
                        <Zap className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleFlag(article, 'isFeatured')}
                        title="Toggle Featured News"
                        aria-label="Toggle Featured News"
                        className={`p-1.5 rounded-md border transition-colors ${
                          article.isFeatured
                            ? 'border-neutral-900 text-neutral-900 bg-neutral-100'
                            : 'border-neutral-200 text-neutral-400 hover:text-neutral-800'
                        }`}
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}

                  {isEditorOrAdmin &&
                    (article.status === 'pending' || article.status === 'editor_reviewed') && (
                      <button
                        type="button"
                        onClick={() => {
                          setReviewing(article);
                          setReviewNotes(article.reviewNotes || '');
                          setRejectionReason('');
                        }}
                        className={BTN_PRIMARY}
                      >
                        Review
                      </button>
                    )}

                  {isAdmin && article.status === 'published' && (
                    <button
                      type="button"
                      onClick={() => void handleWorkflowTransition(article, 'unpublished')}
                      title="Unpublish article"
                      aria-label="Unpublish article"
                      className={BTN_GHOST}
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenShareCard(article)}
                    title="Design Share Card"
                    className={BTN_GHOST}
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditArticle(article)}
                    className={BTN_SECONDARY}
                  >
                    Edit
                  </button>

                  {(isAdmin || (role === 'reporter' && article.status === 'draft')) && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(article)}
                      aria-label="Delete article"
                      className="p-1.5 text-neutral-400 hover:text-[#C4161C] rounded-md hover:bg-[#FDF2F2] transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Editorial workflow review modal */}
      <Modal
        open={Boolean(reviewing)}
        onClose={() => setReviewing(null)}
        title="Editorial Workflow Review"
        subtitle="Reporter submission → Editor review → Admin approval → Publish to mobile app"
        maxWidth="max-w-2xl"
        footer={
          reviewing && (
            <div className="flex flex-wrap items-center justify-between w-full gap-2">
              <button
                type="button"
                onClick={() => void handleWorkflowTransition(reviewing, 'rejected')}
                disabled={acting}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#C4161C] bg-white border border-[#C4161C]/40 rounded-md hover:bg-[#FDF2F2] whitespace-nowrap disabled:opacity-60"
              >
                <XCircle className="w-4 h-4" />
                Reject & Notify
              </button>
              <div className="flex items-center gap-2">
                {reviewing.status === 'pending' && (
                  <button
                    type="button"
                    onClick={() => void handleWorkflowTransition(reviewing, 'editor_reviewed')}
                    disabled={acting}
                    className={BTN_SECONDARY}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Approve as Editor
                  </button>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => void handleWorkflowTransition(reviewing, 'published')}
                    disabled={acting}
                    className={BTN_PRIMARY}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Approve & Publish
                  </button>
                )}
              </div>
            </div>
          )
        }
      >
        {reviewing && (
          <div data-telugu-font={reviewing.teluguFont || undefined} className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-600">
              <StatusText status={reviewing.status} />
              <span>·</span>
              <span className="font-telugu">{reviewing.categoryName}</span>
              <span>·</span>
              <span className="font-telugu">{reviewing.reporterName}</span>
              {reviewing.districtName && (
                <>
                  <span>·</span>
                  <span>{reviewing.districtName}</span>
                </>
              )}
            </div>
            <h3 className="text-lg font-bold text-neutral-900 font-telugu leading-snug">
              {reviewing.headline}
            </h3>
            {reviewing.coverImage && (
              <div className="aspect-video rounded-md overflow-hidden border border-neutral-200 max-h-56">
                <SafeImage src={reviewing.coverImage} alt={reviewing.headline} />
              </div>
            )}
            {reviewing.shortSummary && (
              <p className="text-sm text-neutral-700 font-telugu">{reviewing.shortSummary}</p>
            )}
            <div
              className="p-3.5 bg-neutral-50 border border-neutral-200 rounded-md text-sm font-telugu newsroom-prose max-h-56 overflow-y-auto"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(reviewing.content || '') }}
            />
            <Field label="Editor Review Notes (Internal)">
              <textarea
                rows={2}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Verified facts, headline check..."
                className={INPUT_CLS}
              />
            </Field>
            <Field
              label="Rejection Reason (Required only if rejecting)"
              hint="Sent directly to the reporter in workflow notifications."
            >
              <input
                type="text"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Missing official source attribution..."
                className={INPUT_CLS}
              />
            </Field>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete article?"
        message={`This permanently removes "${deleteTarget?.headline || ''}" from Firestore and logs the deletion in Audit Logs.`}
        confirmLabel="Delete Article"
        destructive
        loading={acting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
