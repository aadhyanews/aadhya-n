import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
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
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  Copy,
  Download,
  Radio,
  Search,
  Save,
  Crop,
} from 'lucide-react';
import { COLLECTIONS, DEFAULT_LOGO_URL, GENERATED_ASSETS } from '../../config/schema';
import { useAuth } from '../../contexts/AuthContext';
import { useBranding } from '../../contexts/BrandingContext';
import { useToast } from '../../contexts/ToastContext';
import { uploadMediaFile } from '../../lib/api';
import { recordAuditLog } from '../../lib/audit';
import { db, formatUserFriendlyError, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  IMAGE_FILE_ACCEPT,
  uploadAndRegisterImage,
  uploadCroppedAndRegisterImage,
} from '../../lib/mediaUpload';
import { formatBytes, formatShortDate, safeUrl } from '../../lib/sanitize';
import {
  getTeluguFont,
  loadTeluguFontForCanvas,
  normalizeTeluguFontId,
  TELUGU_FONTS,
  type TeluguFontId,
} from '../../lib/teluguFonts';
import {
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
import { ImageCropperModal } from '../ui/ImageCropperModal';
import { ImageUploadField } from '../ui/ImageUploadField';
import type { LiveTvChannel, MediaAsset, NewsArticle, VideoNews } from '../../types';

// ---------------------------------------------------------------------------
// 18. Video News
// ---------------------------------------------------------------------------
export function VideoNewsModule() {
  const { profile, isAdmin } = useAuth();
  const { notify } = useToast();
  const [items, setItems] = useState<VideoNews[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<VideoNews | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<VideoNews | null>(null);

  const [form, setForm] = useState({
    title: '',
    description: '',
    videoUrl: '',
    thumbnailUrl: '',
    duration: '02:30',
    categoryName: '',
    reporterName: '',
    isFeatured: false,
    status: 'draft' as VideoNews['status'],
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, COLLECTIONS.videos), orderBy('updatedAt', 'desc'), limit(120))
      ).catch((err) => handleFirestoreError(err, OperationType.LIST, COLLECTIONS.videos));
      setItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VideoNews, 'id'>) })));
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      description: '',
      videoUrl: '',
      thumbnailUrl: '',
      duration: '02:30',
      categoryName: 'తెలంగాణ',
      reporterName: profile?.displayName || '',
      isFeatured: false,
      status: 'draft',
    });
    setModalOpen(true);
  };

  const openEdit = (v: VideoNews) => {
    setEditing(v);
    setForm({
      title: v.title,
      description: v.description || '',
      videoUrl: v.videoUrl,
      thumbnailUrl: v.thumbnailUrl || '',
      duration: v.duration || '',
      categoryName: v.categoryName || '',
      reporterName: v.reporterName || '',
      isFeatured: v.isFeatured,
      status: v.status,
    });
    setModalOpen(true);
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>, kind: 'video' | 'image') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      notify('error', 'Maximum direct upload size is 8 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      setUploading(true);
      try {
        const res = await uploadMediaFile({
          filename: file.name,
          mimeType: file.type,
          dataBase64: String(reader.result || ''),
        });
        if (kind === 'video') setForm((f) => ({ ...f, videoUrl: res.url }));
        else setForm((f) => ({ ...f, thumbnailUrl: res.url }));
        notify('success', `${kind === 'video' ? 'Video' : 'Thumbnail'} uploaded.`);
      } catch (err) {
        notify('error', formatUserFriendlyError(err));
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!profile) return;
    if (form.title.trim().length < 2 || !safeUrl(form.videoUrl)) {
      notify('error', 'Title and a valid video URL are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim().slice(0, 300),
        description: form.description.trim().slice(0, 1000),
        videoUrl: safeUrl(form.videoUrl).slice(0, 800),
        thumbnailUrl: safeUrl(form.thumbnailUrl).slice(0, 800),
        duration: form.duration.trim().slice(0, 20),
        categoryName: form.categoryName.trim().slice(0, 120),
        reporterName: form.reporterName.trim().slice(0, 120),
        isFeatured: form.isFeatured,
        status: form.status,
        viewsCount: editing ? editing.viewsCount : 0,
        createdBy: editing ? editing.createdBy : profile.uid,
        updatedAt: serverTimestamp(),
      };
      if (editing) {
        await updateDoc(doc(db, COLLECTIONS.videos, editing.id), payload);
        await recordAuditLog({
          actor: profile,
          action: 'edit',
          module: 'videos',
          entityId: editing.id,
          entityTitle: payload.title,
        });
        notify('success', 'Video updated.');
      } else {
        const ref = await addDoc(collection(db, COLLECTIONS.videos), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        await recordAuditLog({
          actor: profile,
          action: 'create',
          module: 'videos',
          entityId: ref.id,
          entityTitle: payload.title,
        });
        notify('success', 'Video added.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || !profile) return;
    setSaving(true);
    try {
      await deleteDoc(doc(db, COLLECTIONS.videos, deleteTarget.id));
      await recordAuditLog({
        actor: profile,
        action: 'delete',
        module: 'videos',
        entityId: deleteTarget.id,
        entityTitle: deleteTarget.title,
      });
      notify('success', 'Video deleted.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const visible = items.filter((v) =>
    `${v.title} ${v.categoryName || ''} ${v.reporterName || ''}`
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Video News"
        description="Manage video bulletins, YouTube embeds, HLS clips, and uploaded news reels."
        actions={
          <>
            <button type="button" onClick={() => void load()} className={BTN_SECONDARY}>
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button type="button" onClick={openCreate} className={BTN_PRIMARY}>
              <Plus className="w-3.5 h-3.5" />
              Add Video
            </button>
          </>
        }
      />

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search video bulletins..."
          className={`${INPUT_CLS} pl-9`}
        />
      </div>

      {loading ? (
        <TableSkeleton rows={4} cols={3} />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No video bulletins yet"
          description="Add YouTube links, HLS streams, or upload MP4 news clips for the Android Video tab."
          action={
            <button type="button" onClick={openCreate} className={BTN_PRIMARY}>
              <Plus className="w-3.5 h-3.5" />
              Add Video
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visible.map((v) => (
            <div key={v.id} className="bg-white border border-neutral-200 rounded-lg overflow-hidden flex flex-col">
              <div className="aspect-video relative bg-neutral-900">
                <SafeImage src={v.thumbnailUrl} alt={v.title} fallbackLabel="Video" />
                {v.duration && (
                  <span className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-black/80 text-white text-[11px] font-mono tabular-nums rounded">
                    {v.duration}
                  </span>
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs text-neutral-500">
                    <StatusText status={v.status} />
                    <span>·</span>
                    <span className="font-telugu">{v.categoryName || 'General'}</span>
                    {v.isFeatured && (
                      <>
                        <span>·</span>
                        <span className="text-[#C4161C] font-semibold">Featured</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-sm font-semibold text-neutral-900 font-telugu line-clamp-2">
                    {v.title}
                  </h3>
                  <p className="text-xs text-neutral-500 truncate">{v.videoUrl}</p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-neutral-100">
                  <span className="text-xs font-mono tabular-nums text-neutral-500">
                    {Number(v.viewsCount || 0).toLocaleString('en-IN')} views
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => openEdit(v)} className={BTN_SECONDARY}>
                      Edit
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(v)}
                        aria-label="Delete video"
                        className="p-1.5 text-neutral-400 hover:text-[#C4161C]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Video News' : 'Add Video News'}
        maxWidth="max-w-xl"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="button" onClick={() => void handleSave()} disabled={saving || uploading} className={BTN_PRIMARY}>
              {saving ? 'Saving...' : 'Save Video'}
            </button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Field label="Title (Telugu or English)" required>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={`${INPUT_CLS} font-telugu`}
            />
          </Field>
          <Field label="Video URL" required>
            <div className="flex gap-2">
              <input
                type="text"
                value={form.videoUrl}
                onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                placeholder="https://youtube.com/... or .m3u8 / /uploads/..."
                className={INPUT_CLS}
              />
              <label className={`${BTN_SECONDARY} cursor-pointer`}>
                <Upload className="w-3.5 h-3.5" />
                Upload
                <input type="file" accept="video/mp4,video/webm" className="hidden" onChange={(e) => handleUpload(e, 'video')} />
              </label>
            </div>
          </Field>
          <Field label="Thumbnail Image">
            <ImageUploadField
              value={form.thumbnailUrl}
              onChange={(url) => setForm((f) => ({ ...f, thumbnailUrl: url }))}
              folder="videos"
              profile={profile}
              enableCrop
              uploadLabel="Upload Thumbnail"
              onSuccess={(msg) => notify('success', msg)}
              onError={(msg) => notify('error', msg)}
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Duration">
              <input
                type="text"
                value={form.duration}
                onChange={(e) => setForm({ ...form, duration: e.target.value })}
                placeholder="04:15"
                className={`${INPUT_CLS} font-mono`}
              />
            </Field>
            <Field label="Category">
              <input
                type="text"
                value={form.categoryName}
                onChange={(e) => setForm({ ...form, categoryName: e.target.value })}
                className={`${INPUT_CLS} font-telugu`}
              />
            </Field>
            <Field label="Status">
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as VideoNews['status'] })}
                className={INPUT_CLS}
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="unpublished">Unpublished</option>
              </select>
            </Field>
          </div>
          <Field label="Description">
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={`${INPUT_CLS} font-telugu`}
            />
          </Field>
          <label className="flex items-center gap-2 text-xs font-medium text-neutral-800">
            <input
              type="checkbox"
              checked={form.isFeatured}
              onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
              className="accent-[#C4161C]"
            />
            Feature at top of Video News tab
          </label>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete video?"
        message={`Delete "${deleteTarget?.title || ''}"?`}
        confirmLabel="Delete"
        destructive
        loading={saving}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 19. Live TV Management
// ---------------------------------------------------------------------------
export function LiveTvModule() {
  const { profile, isAdmin } = useAuth();
  const { notify } = useToast();
  const [channels, setChannels] = useState<LiveTvChannel[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LiveTvChannel | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<LiveTvChannel | null>(null);

  const [form, setForm] = useState({
    channelName: '',
    streamUrl: '',
    streamType: 'hls' as LiveTvChannel['streamType'],
    thumbnailUrl: '',
    tickerText: '',
    isLive: false,
    isPrimary: false,
    sortOrder: 1,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, COLLECTIONS.liveTv), limit(50))).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, COLLECTIONS.liveTv)
      );
      setChannels(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<LiveTvChannel, 'id'>) }))
          .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
      );
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleLive = async (ch: LiveTvChannel) => {
    if (!profile) return;
    try {
      await updateDoc(doc(db, COLLECTIONS.liveTv, ch.id), {
        isLive: !ch.isLive,
        updatedBy: profile.uid,
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        actor: profile,
        action: !ch.isLive ? 'go_live' : 'stop_live',
        module: 'live-tv',
        entityId: ch.id,
        entityTitle: ch.channelName,
      });
      notify('success', `${ch.channelName} is now ${!ch.isLive ? 'LIVE' : 'Offline'}.`);
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    }
  };

  const handleSave = async () => {
    if (!profile) return;
    if (form.channelName.trim().length < 2 || !safeUrl(form.streamUrl)) {
      notify('error', 'Channel name and valid stream URL are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        channelName: form.channelName.trim().slice(0, 120),
        streamUrl: safeUrl(form.streamUrl).slice(0, 800),
        streamType: form.streamType,
        thumbnailUrl: safeUrl(form.thumbnailUrl).slice(0, 800),
        tickerText: form.tickerText.trim().slice(0, 400),
        isLive: form.isLive,
        isPrimary: form.isPrimary,
        sortOrder: Number(form.sortOrder) || 0,
        updatedBy: profile.uid,
        updatedAt: serverTimestamp(),
      };
      if (editing) {
        await updateDoc(doc(db, COLLECTIONS.liveTv, editing.id), payload);
        notify('success', 'Live TV channel updated.');
      } else {
        await addDoc(collection(db, COLLECTIONS.liveTv), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        notify('success', 'Live TV channel added.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || !profile) return;
    setSaving(true);
    try {
      await deleteDoc(doc(db, COLLECTIONS.liveTv, deleteTarget.id));
      await recordAuditLog({
        actor: profile,
        action: 'delete',
        module: 'live-tv',
        entityId: deleteTarget.id,
        entityTitle: deleteTarget.channelName,
      });
      notify('success', 'Channel deleted.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Live TV Management"
        description="Configure HLS, YouTube Live, or DASH broadcast streams and scrolling breaking ticker text for the Android Live TV player."
        actions={
          <>
            <button type="button" onClick={() => void load()} className={BTN_SECONDARY}>
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setForm({
                    channelName: 'AADHYA NEWS Live',
                    streamUrl: '',
                    streamType: 'hls',
                    thumbnailUrl: '',
                    tickerText: '',
                    isLive: false,
                    isPrimary: channels.length === 0,
                    sortOrder: channels.length + 1,
                  });
                  setModalOpen(true);
                }}
                className={BTN_PRIMARY}
              >
                <Plus className="w-3.5 h-3.5" />
                Add Channel
              </button>
            )}
          </>
        }
      />

      {loading ? (
        <TableSkeleton rows={3} cols={3} />
      ) : channels.length === 0 ? (
        <EmptyState
          title="No Live TV streams configured"
          description="Add your primary HLS (.m3u8) or YouTube Live stream to activate Live TV in the mobile app."
        />
      ) : (
        <div className="space-y-4">
          {channels.map((ch) => (
            <div
              key={ch.id}
              className="bg-white border border-neutral-200 rounded-lg p-5 flex flex-col lg:flex-row justify-between gap-4"
            >
              <div className="flex items-start gap-4 min-w-0 flex-1">
                {ch.thumbnailUrl && (
                  <div className="w-28 aspect-video rounded-md overflow-hidden border border-neutral-200 bg-neutral-100 shrink-0 hidden sm:block">
                    <SafeImage src={ch.thumbnailUrl} alt={ch.channelName} fallbackLabel="Poster" />
                  </div>
                )}
                <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <StatusText status={ch.isLive ? 'live' : 'offline'} />
                  <span className="text-neutral-300">·</span>
                  <span className="font-mono uppercase text-neutral-600">{ch.streamType}</span>
                  {ch.isPrimary && (
                    <>
                      <span className="text-neutral-300">·</span>
                      <span className="text-neutral-800 font-semibold">Primary Stream</span>
                    </>
                  )}
                </div>
                <h3 className="text-base font-bold text-neutral-900">{ch.channelName}</h3>
                <p className="text-xs font-mono text-neutral-500 break-all">{ch.streamUrl}</p>
                {ch.tickerText && (
                  <p className="text-xs text-neutral-700 font-telugu pt-1">
                    Ticker: {ch.tickerText}
                  </p>
                )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0 self-start lg:self-center">
                <button
                  type="button"
                  onClick={() => void toggleLive(ch)}
                  className={ch.isLive ? BTN_SECONDARY : BTN_PRIMARY}
                >
                  <Radio className="w-3.5 h-3.5" />
                  {ch.isLive ? 'Set Offline' : 'Go Live'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(ch);
                    setForm({
                      channelName: ch.channelName,
                      streamUrl: ch.streamUrl,
                      streamType: ch.streamType,
                      thumbnailUrl: ch.thumbnailUrl || '',
                      tickerText: ch.tickerText || '',
                      isLive: ch.isLive,
                      isPrimary: ch.isPrimary,
                      sortOrder: ch.sortOrder,
                    });
                    setModalOpen(true);
                  }}
                  className={BTN_SECONDARY}
                >
                  Edit
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(ch)}
                    aria-label="Delete channel"
                    className="p-1.5 text-neutral-400 hover:text-[#C4161C]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Live TV Channel' : 'Add Live TV Channel'}
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="button" onClick={() => void handleSave()} disabled={saving} className={BTN_PRIMARY}>
              Save Channel
            </button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Field label="Channel Name" required>
            <input
              type="text"
              value={form.channelName}
              onChange={(e) => setForm({ ...form, channelName: e.target.value })}
              className={INPUT_CLS}
            />
          </Field>
          <Field label="Stream URL" required>
            <input
              type="url"
              value={form.streamUrl}
              onChange={(e) => setForm({ ...form, streamUrl: e.target.value })}
              placeholder="https://stream.example.com/live/index.m3u8"
              className={INPUT_CLS}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Stream Format">
              <select
                value={form.streamType}
                onChange={(e) =>
                  setForm({ ...form, streamType: e.target.value as LiveTvChannel['streamType'] })
                }
                className={INPUT_CLS}
              >
                <option value="hls">HLS (.m3u8)</option>
                <option value="youtube">YouTube Live</option>
                <option value="dash">DASH (.mpd)</option>
                <option value="other">Other</option>
              </select>
            </Field>
            <Field label="Sort Order">
              <input
                type="number"
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                className={INPUT_CLS}
              />
            </Field>
          </div>
          <Field label="Channel Poster / Thumbnail (Optional)">
            <ImageUploadField
              value={form.thumbnailUrl}
              onChange={(url) => setForm((f) => ({ ...f, thumbnailUrl: url }))}
              folder="live-tv"
              profile={profile}
              enableCrop
              uploadLabel="Upload Poster"
              onSuccess={(msg) => notify('success', msg)}
              onError={(msg) => notify('error', msg)}
            />
          </Field>
          <Field label="Breaking Ticker Text (Telugu)">
            <textarea
              rows={2}
              value={form.tickerText}
              onChange={(e) => setForm({ ...form, tickerText: e.target.value })}
              className={`${INPUT_CLS} font-telugu`}
            />
          </Field>
          <div className="flex items-center gap-5 pt-1">
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={form.isLive}
                onChange={(e) => setForm({ ...form, isLive: e.target.checked })}
                className="accent-[#C4161C]"
              />
              Currently Live
            </label>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={form.isPrimary}
                onChange={(e) => setForm({ ...form, isPrimary: e.target.checked })}
                className="accent-[#C4161C]"
              />
              Primary channel
            </label>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete channel?"
        message={`Remove "${deleteTarget?.channelName || ''}" from Live TV?`}
        confirmLabel="Delete"
        destructive
        loading={saving}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 23. Media Library
// ---------------------------------------------------------------------------
export function MediaLibraryModule() {
  const { profile, isAdmin } = useAuth();
  const { notify } = useToast();
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'image' | 'video'>('all');
  const [search, setSearch] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [urlModal, setUrlModal] = useState(false);
  const [urlForm, setUrlForm] = useState({ title: '', url: '', kind: 'image' as 'image' | 'video', folder: 'general' });
  const [deleteTarget, setDeleteTarget] = useState<MediaAsset | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, COLLECTIONS.media), orderBy('createdAt', 'desc'), limit(150))
      ).catch((err) => handleFirestoreError(err, OperationType.LIST, COLLECTIONS.media));
      setAssets(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MediaAsset, 'id'>) })));
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCropped = async (dataUrl: string, filename: string) => {
    setCropFile(null);
    if (!profile) return;
    setUploading(true);
    setUploadStatus('Uploading cropped image...');
    try {
      await uploadCroppedAndRegisterImage({ dataUrl, filename, folder: 'uploads', profile });
      notify('success', 'Image uploaded to Media Library.');
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setUploading(false);
      setUploadStatus('');
    }
  };

  const handleDirectImages = async (filesInput: FileList | File[]) => {
    const files = Array.from(filesInput);
    if (!files.length || !profile) return;
    setUploading(true);
    let okCount = 0;
    let failCount = 0;
    try {
      for (let i = 0; i < files.length; i += 1) {
        setUploadStatus(`Uploading ${i + 1} of ${files.length}...`);
        try {
          await uploadAndRegisterImage({ file: files[i], folder: 'uploads', profile });
          okCount += 1;
        } catch {
          failCount += 1;
        }
      }
      if (okCount > 0 && failCount === 0) {
        notify('success', `${okCount} image${okCount > 1 ? 's' : ''} uploaded to Media Library.`);
      } else if (okCount > 0) {
        notify('info', `Uploaded ${okCount} image(s); ${failCount} failed.`);
      } else {
        notify('error', 'Failed to upload selected image(s). Check format and 8 MB limit.');
      }
      if (okCount > 0) await load();
    } finally {
      setUploading(false);
      setUploadStatus('');
    }
  };

  const handleVideoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !profile) return;
    if (file.size > 8 * 1024 * 1024) {
      notify('error', 'Max upload size is 8 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      setUploading(true);
      try {
        const res = await uploadMediaFile({
          filename: file.name,
          mimeType: file.type,
          dataBase64: String(reader.result || ''),
        });
        await addDoc(collection(db, COLLECTIONS.media), {
          title: file.name.slice(0, 200),
          url: res.url,
          mimeType: res.mimeType,
          kind: res.kind,
          sizeBytes: res.sizeBytes,
          folder: 'uploads',
          uploadedBy: profile.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify('success', 'File uploaded.');
        await load();
      } catch (err) {
        notify('error', formatUserFriendlyError(err));
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const saveExternalUrl = async () => {
    if (!profile || !urlForm.title.trim() || !safeUrl(urlForm.url)) {
      notify('error', 'Title and valid URL are required.');
      return;
    }
    try {
      await addDoc(collection(db, COLLECTIONS.media), {
        title: urlForm.title.trim().slice(0, 200),
        url: safeUrl(urlForm.url).slice(0, 800),
        mimeType: urlForm.kind === 'image' ? 'image/jpeg' : 'video/mp4',
        kind: urlForm.kind,
        sizeBytes: 0,
        folder: urlForm.folder.trim().slice(0, 80) || 'external',
        uploadedBy: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      notify('success', 'Media URL saved.');
      setUrlModal(false);
      setUrlForm({ title: '', url: '', kind: 'image', folder: 'general' });
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || !profile) return;
    try {
      await deleteDoc(doc(db, COLLECTIONS.media, deleteTarget.id));
      await recordAuditLog({
        actor: profile,
        action: 'delete',
        module: 'media',
        entityId: deleteTarget.id,
        entityTitle: deleteTarget.title,
      });
      notify('success', 'Media entry removed.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    }
  };

  const visible = useMemo(
    () =>
      assets.filter((a) => {
        if (filter !== 'all' && a.kind !== filter) return false;
        const t = search.trim().toLowerCase();
        if (!t) return true;
        return `${a.title} ${a.folder}`.toLowerCase().includes(t);
      }),
    [assets, filter, search]
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Media Library"
        description="Upload cropped news photos, short video clips, or register external CDN/Firebase Storage asset URLs."
        actions={
          <>
            <button type="button" onClick={() => setUrlModal(true)} className={BTN_SECONDARY}>
              <Plus className="w-3.5 h-3.5" />
              Add URL
            </button>
            <label className={`${BTN_SECONDARY} cursor-pointer`}>
              <Upload className="w-3.5 h-3.5" />
              Upload Video
              <input type="file" accept="video/mp4,video/webm" className="hidden" onChange={handleVideoFile} />
            </label>
            <label className={`${BTN_SECONDARY} cursor-pointer ${uploading ? 'opacity-60 pointer-events-none' : ''}`}>
              <Crop className="w-3.5 h-3.5" />
              Upload & Crop
              <input
                type="file"
                accept={IMAGE_FILE_ACCEPT}
                disabled={uploading}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  e.target.value = '';
                  if (f) setCropFile(f);
                }}
              />
            </label>
            <label className={`${BTN_PRIMARY} cursor-pointer ${uploading ? 'opacity-60 pointer-events-none' : ''}`}>
              <Upload className="w-3.5 h-3.5" />
              {uploading ? uploadStatus || 'Uploading...' : 'Upload Images'}
              <input
                type="file"
                accept={IMAGE_FILE_ACCEPT}
                multiple
                disabled={uploading}
                className="hidden"
                onChange={(e) => {
                  const files = e.target.files ? Array.from(e.target.files) : [];
                  e.target.value = '';
                  if (files.length) void handleDirectImages(files);
                }}
              />
            </label>
          </>
        }
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!uploading) setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          if (uploading) return;
          if (e.dataTransfer.files?.length) {
            void handleDirectImages(e.dataTransfer.files);
          }
        }}
        className={`rounded-lg border-2 border-dashed px-4 py-4 text-center text-xs transition-colors ${
          dragActive
            ? 'border-[#C4161C] bg-[#FDF2F2]/70 text-[#C4161C] font-semibold'
            : 'border-neutral-300 bg-white text-neutral-600'
        }`}
      >
        Drag and drop one or more local image files here (JPG, PNG, WebP, GIF · up to 8 MB each), or click{' '}
        <span className="font-semibold text-neutral-900">Upload Images</span> above.
      </div>

      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex items-center gap-1 p-1 bg-neutral-200/70 rounded-md">
          {(['all', 'image', 'video'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilter(t)}
              className={`px-3 py-1.5 text-xs font-medium rounded capitalize ${
                filter === t ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by filename or folder..."
            className={`${INPUT_CLS} pl-9`}
          />
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={4} cols={4} />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No media assets yet"
          description="Upload images or videos here to reuse them across articles, push notifications, and advertisements."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {visible.map((asset) => (
            <div key={asset.id} className="bg-white border border-neutral-200 rounded-lg overflow-hidden">
              <div className="aspect-video bg-neutral-100">
                {asset.kind === 'image' ? (
                  <SafeImage src={asset.url} alt={asset.title} />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-neutral-900 text-white text-xs font-mono">
                    VIDEO · {asset.mimeType.split('/')[1]?.toUpperCase()}
                  </div>
                )}
              </div>
              <div className="p-3 space-y-1.5">
                <p className="text-xs font-semibold text-neutral-900 truncate">{asset.title}</p>
                <p className="text-[11px] text-neutral-500">
                  {asset.folder} · {asset.sizeBytes ? formatBytes(asset.sizeBytes) : 'External URL'}
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-neutral-100">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(asset.url);
                      notify('success', 'Asset URL copied to clipboard.');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-neutral-700 hover:text-[#C4161C]"
                  >
                    <Copy className="w-3 h-3" />
                    Copy URL
                  </button>
                  {(isAdmin || asset.uploadedBy === profile?.uid) && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(asset)}
                      aria-label="Delete asset"
                      className="p-1 text-neutral-400 hover:text-[#C4161C]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ImageCropperModal
        open={Boolean(cropFile)}
        file={cropFile}
        onClose={() => setCropFile(null)}
        onCropped={(d, f) => void handleCropped(d, f)}
      />

      <Modal
        open={urlModal}
        onClose={() => setUrlModal(false)}
        title="Register External Media URL"
        footer={
          <>
            <button type="button" onClick={() => setUrlModal(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="button" onClick={() => void saveExternalUrl()} className={BTN_PRIMARY}>
              Save Asset
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Title" required>
            <input type="text" value={urlForm.title} onChange={(e) => setUrlForm({ ...urlForm, title: e.target.value })} className={INPUT_CLS} />
          </Field>
          <Field label="Asset URL" required>
            <input type="url" value={urlForm.url} onChange={(e) => setUrlForm({ ...urlForm, url: e.target.value })} className={INPUT_CLS} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Type">
              <select value={urlForm.kind} onChange={(e) => setUrlForm({ ...urlForm, kind: e.target.value as 'image' | 'video' })} className={INPUT_CLS}>
                <option value="image">Image</option>
                <option value="video">Video</option>
              </select>
            </Field>
            <Field label="Folder">
              <input type="text" value={urlForm.folder} onChange={(e) => setUrlForm({ ...urlForm, folder: e.target.value })} className={INPUT_CLS} />
            </Field>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove media entry?"
        message={`Remove "${deleteTarget?.title || ''}" from the library index?`}
        confirmLabel="Remove"
        destructive
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 24. News Share Card Designer
// ---------------------------------------------------------------------------
const CARD_FORMATS = [
  { id: 'square', label: 'Square (1080×1080)', w: 1080, h: 1080 },
  { id: 'portrait', label: 'Portrait (1080×1350)', w: 1080, h: 1350 },
  { id: 'landscape', label: 'Landscape (1200×630)', w: 1200, h: 630 },
] as const;

type CardTheme = 'crimson' | 'dark' | 'broadsheet';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function ShareCardDesignerModule({
  initialArticle,
}: {
  initialArticle?: NewsArticle | null;
}) {
  const { profile, isEditorOrAdmin } = useAuth();
  const { branding } = useBranding();
  const { notify } = useToast();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [recentArticles, setRecentArticles] = useState<NewsArticle[]>([]);

  const [headline, setHeadline] = useState(
    initialArticle?.headline || 'హైదరాబాద్ మెట్రో రెండో దశ విస్తరణకు కొత్త కారిడార్ల ప్రతిపాదనలు ఖరారు'
  );
  const [summary, setSummary] = useState(
    initialArticle?.shortSummary ||
      'ఐటీ కారిడార్ నుంచి విమానాశ్రయం వరకు ప్రయాణ సమయాన్ని తగ్గించే దిశగా రాష్ట్ర ప్రభుత్వం డీపీఆర్ సమీక్ష పూర్తి చేసింది.'
  );
  const [category, setCategory] = useState(initialArticle?.categoryName || 'తెలంగాణ');
  const [footer, setFooter] = useState(
    initialArticle?.districtName
      ? `${initialArticle.districtName} · aadhyanews.in`
      : 'Hyderabad · aadhyanews.in'
  );
  const [isBreaking, setIsBreaking] = useState(Boolean(initialArticle?.isBreaking ?? true));
  const [imageUrl, setImageUrl] = useState(initialArticle?.coverImage || GENERATED_ASSETS.hyderabad);
  const [formatId, setFormatId] = useState<(typeof CARD_FORMATS)[number]['id']>('square');
  const [theme, setTheme] = useState<CardTheme>('crimson');
  const [teluguFont, setTeluguFont] = useState<TeluguFontId>(() =>
    normalizeTeluguFontId(initialArticle?.teluguFont ?? branding.teluguFont)
  );
  const [savingToLib, setSavingToLib] = useState(false);

  useEffect(() => {
    if (initialArticle) {
      setHeadline(initialArticle.headline);
      setSummary(initialArticle.shortSummary || '');
      setCategory(initialArticle.categoryName || '');
      setFooter(`${initialArticle.districtName || 'Telangana'} · aadhyanews.in`);
      setIsBreaking(Boolean(initialArticle.isBreaking));
      setImageUrl(initialArticle.coverImage || GENERATED_ASSETS.hyderabad);
      setTeluguFont(normalizeTeluguFontId(initialArticle.teluguFont ?? branding.teluguFont));
    }
  }, [initialArticle, branding.teluguFont]);

  useEffect(() => {
    if (!profile) return;
    const loadArticles = async () => {
      try {
        const colRef = collection(db, COLLECTIONS.news);
        const q = isEditorOrAdmin
          ? query(colRef, orderBy('updatedAt', 'desc'), limit(20))
          : query(colRef, where('authorId', '==', profile.uid), limit(20));
        const snap = await getDocs(q);
        setRecentArticles(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<NewsArticle, 'id'>) }))
            .sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0))
        );
      } catch {
        // Optional quick picker
      }
    };
    void loadArticles();
  }, [profile, isEditorOrAdmin]);

  const fmt = CARD_FORMATS.find((f) => f.id === formatId) || CARD_FORMATS[0];

  const renderCard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = fmt.w;
    canvas.height = fmt.h;

    const drawLayout = (img: HTMLImageElement | null, logoImg: HTMLImageElement | null) => {
      const { w, h } = fmt;
      const isDark = theme === 'dark';
      const isBroad = theme === 'broadsheet';

      ctx.fillStyle = isDark ? '#111315' : '#FFFFFF';
      ctx.fillRect(0, 0, w, h);

      // Top red brand bar
      const barH = Math.round(h * (formatId === 'landscape' ? 0.14 : 0.095));
      ctx.fillStyle = isBroad ? '#FFFFFF' : '#C4161C';
      ctx.fillRect(0, 0, w, barH);
      if (isBroad) {
        ctx.fillStyle = '#C4161C';
        ctx.fillRect(0, barH - 4, w, 4);
      }

      let titleX = 48;
      if (logoImg) {
        const logoSize = Math.round(barH * 0.72);
        const logoX = 40;
        const logoY = Math.round((barH - logoSize) / 2);
        ctx.fillStyle = '#09090B';
        ctx.fillRect(logoX, logoY, logoSize, logoSize);
        const lScale = Math.min(logoSize / logoImg.width, logoSize / logoImg.height);
        const ldw = logoImg.width * lScale;
        const ldh = logoImg.height * lScale;
        ctx.drawImage(logoImg, logoX + (logoSize - ldw) / 2, logoY + (logoSize - ldh) / 2, ldw, ldh);
        titleX = logoX + logoSize + 18;
      }

      ctx.fillStyle = isBroad ? '#C4161C' : '#FFFFFF';
      ctx.font = `800 ${Math.round(barH * 0.4)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText('AADHYA NEWS', titleX, barH / 2);

      const activeFont = getTeluguFont(teluguFont);
      const teFamily = `"${activeFont.canvasFamily}", "Noto Sans Telugu", "Plus Jakarta Sans", sans-serif`;
      const headWeight = activeFont.hasBoldWeight ? '700' : '400';

      ctx.fillStyle = isBroad ? '#374151' : 'rgba(255,255,255,0.9)';
      ctx.font = `600 ${Math.round(barH * 0.28)}px ${teFamily}`;
      ctx.textAlign = 'right';
      ctx.fillText(isBreaking ? `BREAKING · ${category}` : category || 'ఆధ్య న్యూస్', w - 48, barH / 2);
      ctx.textAlign = 'left';

      // Image region
      const imgTop = barH;
      const imgH = Math.round(h * (formatId === 'landscape' ? 0.5 : 0.48));
      if (img) {
        const scale = Math.max(w / img.width, imgH / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, imgTop, w, imgH);
        ctx.clip();
        ctx.drawImage(img, (w - dw) / 2, imgTop + (imgH - dh) / 2, dw, dh);
        ctx.restore();
      } else {
        ctx.fillStyle = '#E5E7EB';
        ctx.fillRect(0, imgTop, w, imgH);
      }

      // Text region
      const textTop = imgTop + imgH + Math.round(h * 0.045);
      const padX = 52;
      const maxTextW = w - padX * 2;
      const headSize = formatId === 'landscape' ? 38 : 48;
      ctx.fillStyle = isDark ? '#FFFFFF' : '#111315';
      ctx.font = `${headWeight} ${headSize}px ${teFamily}`;
      ctx.textBaseline = 'top';
      const headLines = wrapCanvasText(ctx, headline, maxTextW).slice(0, 3);
      let y = textTop;
      for (const line of headLines) {
        ctx.fillText(line, padX, y);
        y += headSize * 1.42;
      }

      if (summary.trim() && formatId !== 'landscape') {
        y += 14;
        const sumSize = 27;
        ctx.fillStyle = isDark ? '#D1D5DB' : '#4B5563';
        ctx.font = `400 ${sumSize}px ${teFamily}`;
        const sumLines = wrapCanvasText(ctx, summary, maxTextW).slice(0, 3);
        for (const line of sumLines) {
          ctx.fillText(line, padX, y);
          y += sumSize * 1.5;
        }
      }

      // Footer
      const footH = Math.round(h * 0.075);
      ctx.fillStyle = isDark ? '#18181B' : '#F4F4F5';
      ctx.fillRect(0, h - footH, w, footH);
      ctx.fillStyle = isDark ? '#A1A1AA' : '#52525B';
      ctx.font = `500 ${Math.round(footH * 0.34)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText(footer, padX, h - footH / 2);
      ctx.textAlign = 'right';
      ctx.fillText(formatShortDate(new Date().toISOString()), w - padX, h - footH / 2);
      ctx.textAlign = 'left';
    };

    const loadImage = (src: string): Promise<HTMLImageElement | null> =>
      new Promise((resolve) => {
        if (!src) {
          resolve(null);
          return;
        }
        const el = new window.Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = () => resolve(null);
        el.src = src;
      });

    let cancelled = false;
    const validCover = safeUrl(imageUrl);
    const validLogo = safeUrl(branding.logoUrl) || DEFAULT_LOGO_URL;

    void Promise.all([loadImage(validCover), loadImage(validLogo)]).then(([coverImg, logoImg]) => {
      if (!cancelled) {
        drawLayout(coverImg, logoImg);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    fmt,
    formatId,
    theme,
    headline,
    summary,
    category,
    footer,
    isBreaking,
    imageUrl,
    teluguFont,
    branding.logoUrl,
  ]);

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    let disposed = false;
    void Promise.all([document.fonts.ready, loadTeluguFontForCanvas(teluguFont)]).then(() => {
      if (!disposed) {
        cleanup = renderCard();
      }
    });
    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [renderCard, teluguFont]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const link = document.createElement('a');
      link.download = `aadhya-news-card-${formatId}-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch {
      notify('error', 'Unable to export card because the remote image blocks cross-origin canvas access. Upload or use a local image.');
    }
  };

  const handleSaveToLibrary = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !profile) return;
    setSavingToLib(true);
    try {
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      const filename = `share-card-${Date.now()}.jpg`;
      const res = await uploadMediaFile({ filename, mimeType: 'image/jpeg', dataBase64: dataUrl });
      await addDoc(collection(db, COLLECTIONS.media), {
        title: `Share Card: ${headline.slice(0, 60)}`,
        url: res.url,
        mimeType: res.mimeType,
        kind: 'image',
        sizeBytes: res.sizeBytes,
        folder: 'share-cards',
        uploadedBy: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      notify('success', 'Share card saved to Media Library.');
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setSavingToLib(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="News Share Card Designer"
        description="Generate branded AADHYA NEWS Telugu social cards for WhatsApp, Instagram, Facebook, and X."
        actions={
          <>
            <button type="button" onClick={() => void handleSaveToLibrary()} disabled={savingToLib} className={BTN_SECONDARY}>
              <Save className="w-3.5 h-3.5" />
              {savingToLib ? 'Saving...' : 'Save to Library'}
            </button>
            <button type="button" onClick={handleDownload} className={BTN_PRIMARY}>
              <Download className="w-3.5 h-3.5" />
              Download PNG
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-lg p-5 space-y-4">
          {recentArticles.length > 0 && (
            <Field label="Load from Existing Article">
              <select
                defaultValue=""
                onChange={(e) => {
                  const chosen = recentArticles.find((a) => a.id === e.target.value);
                  if (chosen) {
                    setHeadline(chosen.headline);
                    setSummary(chosen.shortSummary || '');
                    setCategory(chosen.categoryName || '');
                    setFooter(`${chosen.districtName || 'Telangana'} · aadhyanews.in`);
                    setIsBreaking(Boolean(chosen.isBreaking));
                    if (chosen.coverImage) setImageUrl(chosen.coverImage);
                    setTeluguFont(normalizeTeluguFontId(chosen.teluguFont ?? branding.teluguFont));
                  }
                }}
                className={INPUT_CLS}
              >
                <option value="">Choose an article...</option>
                {recentArticles.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.headline.slice(0, 70)}
                  </option>
                ))}
              </select>
            </Field>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Format">
              <select
                value={formatId}
                onChange={(e) => setFormatId(e.target.value as (typeof CARD_FORMATS)[number]['id'])}
                className={INPUT_CLS}
              >
                {CARD_FORMATS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Template Style">
              <select
                value={theme}
                onChange={(e) => setTheme(e.target.value as CardTheme)}
                className={INPUT_CLS}
              >
                <option value="crimson">Editorial Crimson</option>
                <option value="dark">Breaking Dark</option>
                <option value="broadsheet">Clean Broadsheet</option>
              </select>
            </Field>
          </div>

          <Field label="Telugu News Font">
            <select
              value={teluguFont}
              onChange={(e) => setTeluguFont(normalizeTeluguFontId(e.target.value))}
              className={INPUT_CLS}
            >
              {TELUGU_FONTS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.labelEn} — {f.labelTe} ({f.styleNote})
                </option>
              ))}
            </select>
          </Field>

          <Field label="Headline (Telugu or English)">
            <textarea
              rows={3}
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className={`${INPUT_CLS} font-telugu ${getTeluguFont(teluguFont).cssClass} font-semibold`}
            />
          </Field>

          <Field label="Short Summary (Square & Portrait)">
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className={`${INPUT_CLS} font-telugu ${getTeluguFont(teluguFont).cssClass}`}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Category Label">
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={`${INPUT_CLS} font-telugu ${getTeluguFont(teluguFont).cssClass}`}
              />
            </Field>
            <Field label="Footer Credit">
              <input
                type="text"
                value={footer}
                onChange={(e) => setFooter(e.target.value)}
                className={INPUT_CLS}
              />
            </Field>
          </div>

          <Field label="Background Photo" hint="Upload a local photo for guaranteed PNG export without CORS blocks.">
            <ImageUploadField
              value={imageUrl}
              onChange={setImageUrl}
              folder="share-cards"
              profile={profile}
              enableCrop
              uploadLabel="Upload Photo"
              onSuccess={(msg) => notify('success', msg)}
              onError={(msg) => notify('error', msg)}
            />
          </Field>

          <label className="flex items-center gap-2 text-xs font-medium text-neutral-800">
            <input
              type="checkbox"
              checked={isBreaking}
              onChange={(e) => setIsBreaking(e.target.checked)}
              className="accent-[#C4161C]"
            />
            Prefix category with BREAKING
          </label>
        </div>

        <div className="lg:col-span-7 bg-neutral-100 border border-neutral-200 rounded-lg p-6 flex flex-col items-center justify-center">
          <canvas
            ref={canvasRef}
            className="max-w-full max-h-[640px] w-auto h-auto rounded border border-neutral-300 shadow-sm bg-white"
          />
          <p className="mt-3 text-xs text-neutral-500 font-mono tabular-nums">
            Output resolution: {fmt.w} × {fmt.h} px
          </p>
        </div>
      </div>
    </div>
  );
}
