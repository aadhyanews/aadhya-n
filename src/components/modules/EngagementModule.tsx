import React, { useCallback, useEffect, useState } from 'react';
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
} from 'firebase/firestore';
import { Plus, RefreshCw, Send, Trash2, X } from 'lucide-react';
import { COLLECTIONS } from '../../config/schema';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { dispatchPushNotification } from '../../lib/api';
import { recordAuditLog } from '../../lib/audit';
import { db, formatUserFriendlyError, handleFirestoreError, OperationType } from '../../lib/firebase';
import { formatTimestamp, safeUrl } from '../../lib/sanitize';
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
import { ImageUploadField } from '../ui/ImageUploadField';
import type { Advertisement, Poll, PollOption, PushNotification } from '../../types';

// ---------------------------------------------------------------------------
// 20. Push Notifications
// ---------------------------------------------------------------------------
export function PushNotificationsModule() {
  const { profile, isAdmin } = useAuth();
  const { notify } = useToast();
  const [items, setItems] = useState<PushNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PushNotification | null>(null);

  const [form, setForm] = useState({
    title: '',
    body: '',
    imageUrl: '',
    targetTopic: 'all',
    targetNewsId: '',
    scheduledAt: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, COLLECTIONS.notifications), orderBy('createdAt', 'desc'), limit(100))
      ).catch((err) => handleFirestoreError(err, OperationType.LIST, COLLECTIONS.notifications));
      setItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PushNotification, 'id'>) })));
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (mode: 'draft' | 'schedule' | 'send') => {
    if (!profile) return;
    if (form.title.trim().length < 2 || form.body.trim().length < 2) {
      notify('error', 'Notification title and message body are required.');
      return;
    }
    if (mode === 'schedule' && !form.scheduledAt) {
      notify('error', 'Choose a schedule date and time.');
      return;
    }
    setSaving(true);
    try {
      let status: PushNotification['status'] = mode === 'draft' ? 'draft' : 'scheduled';
      let deliveryNote = '';

      if (mode === 'send') {
        const res = await dispatchPushNotification({
          title: form.title.trim(),
          body: form.body.trim(),
          targetTopic: form.targetTopic,
        });
        status = res.status;
        deliveryNote = res.note;
      }

      const ref = await addDoc(collection(db, COLLECTIONS.notifications), {
        title: form.title.trim().slice(0, 160),
        body: form.body.trim().slice(0, 400),
        imageUrl: safeUrl(form.imageUrl).slice(0, 800),
        targetTopic: form.targetTopic.trim().slice(0, 80) || 'all',
        targetNewsId: form.targetNewsId.trim().slice(0, 128),
        status,
        scheduledAt: mode === 'schedule' ? form.scheduledAt : '',
        sentAt: '',
        deliveryNote: deliveryNote.slice(0, 300),
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        actor: profile,
        action: mode === 'send' ? 'queue_push' : 'create',
        module: 'notifications',
        entityId: ref.id,
        entityTitle: form.title,
        details: `Topic: ${form.targetTopic}, status: ${status}`,
      });
      notify(
        mode === 'send' ? 'info' : 'success',
        mode === 'send'
          ? deliveryNote || 'Notification queued.'
          : `Notification saved as ${status}.`
      );
      setModalOpen(false);
      setForm({ title: '', body: '', imageUrl: '', targetTopic: 'all', targetNewsId: '', scheduledAt: '' });
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || !profile) return;
    try {
      await deleteDoc(doc(db, COLLECTIONS.notifications, deleteTarget.id));
      await recordAuditLog({
        actor: profile,
        action: 'delete',
        module: 'notifications',
        entityId: deleteTarget.id,
        entityTitle: deleteTarget.title,
      });
      notify('success', 'Notification deleted.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Push Notifications"
        description="Compose and queue Telugu breaking alert notifications targeted by Firebase Cloud Messaging topic."
        actions={
          <>
            <button type="button" onClick={() => void load()} className={BTN_SECONDARY}>
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button type="button" onClick={() => setModalOpen(true)} className={BTN_PRIMARY}>
              <Plus className="w-3.5 h-3.5" />
              New Alert
            </button>
          </>
        }
      />

      {loading ? (
        <TableSkeleton rows={4} cols={3} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No push campaigns yet"
          description="Create breaking news alerts for your Android audience topics (all readers, Telangana, Andhra Pradesh)."
          action={
            <button type="button" onClick={() => setModalOpen(true)} className={BTN_PRIMARY}>
              <Plus className="w-3.5 h-3.5" />
              New Alert
            </button>
          }
        />
      ) : (
        <div className="bg-white border border-neutral-200 rounded-lg divide-y divide-neutral-200">
          {items.map((n) => (
            <div key={n.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <StatusText status={n.status} />
                  <span className="text-neutral-300">·</span>
                  <span className="font-mono text-neutral-600">topic/{n.targetTopic}</span>
                  <span className="text-neutral-300">·</span>
                  <span className="text-neutral-400 font-mono tabular-nums">
                    {formatTimestamp(n.createdAt)}
                  </span>
                </div>
                <p className="text-sm font-semibold text-neutral-900 font-telugu">{n.title}</p>
                <p className="text-xs text-neutral-600 font-telugu">{n.body}</p>
                {n.deliveryNote && (
                  <p className="text-[11px] text-neutral-500 pt-1">{n.deliveryNote}</p>
                )}
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setDeleteTarget(n)}
                  aria-label="Delete notification"
                  className="p-1.5 text-neutral-400 hover:text-[#C4161C] shrink-0 self-start"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Compose Push Notification"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={() => void handleSave('draft')} disabled={saving} className={BTN_SECONDARY}>
              Save Draft
            </button>
            <button type="button" onClick={() => void handleSave('schedule')} disabled={saving} className={BTN_SECONDARY}>
              Schedule
            </button>
            <button type="button" onClick={() => void handleSave('send')} disabled={saving} className={BTN_PRIMARY}>
              <Send className="w-3.5 h-3.5" />
              Queue & Dispatch
            </button>
          </div>
        }
      >
        <div className="space-y-3.5">
          <Field label="Alert Title (Telugu or English)" required>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="బ్రేకింగ్: హైదరాబాద్‌లో భారీ వర్షం హెచ్చరిక"
              className={`${INPUT_CLS} font-telugu`}
            />
          </Field>
          <Field label="Message Body" required>
            <textarea
              rows={3}
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              className={`${INPUT_CLS} font-telugu`}
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Target Topic">
              <select
                value={form.targetTopic}
                onChange={(e) => setForm({ ...form, targetTopic: e.target.value })}
                className={INPUT_CLS}
              >
                <option value="all">all (All Readers)</option>
                <option value="breaking">breaking (Breaking Alerts)</option>
                <option value="telangana">telangana</option>
                <option value="andhra-pradesh">andhra-pradesh</option>
                <option value="videos">videos</option>
              </select>
            </Field>
            <Field label="Linked News ID (Optional)">
              <input
                type="text"
                value={form.targetNewsId}
                onChange={(e) => setForm({ ...form, targetNewsId: e.target.value })}
                className={`${INPUT_CLS} font-mono text-xs`}
              />
            </Field>
          </div>
          <Field label="Schedule Time (Optional)">
            <input
              type="datetime-local"
              value={form.scheduledAt}
              onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
              className={INPUT_CLS}
            />
          </Field>
          <Field label="Notification Image (Optional)">
            <ImageUploadField
              value={form.imageUrl}
              onChange={(url) => setForm((f) => ({ ...f, imageUrl: url }))}
              folder="notifications"
              profile={profile}
              uploadLabel="Upload Image"
              onSuccess={(msg) => notify('success', msg)}
              onError={(msg) => notify('error', msg)}
            />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete push alert?"
        message={`Delete "${deleteTarget?.title || ''}"?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 21. Advertisement Manager
// ---------------------------------------------------------------------------
export function AdvertisementModule() {
  const { profile } = useAuth();
  const { notify } = useToast();
  const [items, setItems] = useState<Advertisement[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Advertisement | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Advertisement | null>(null);

  const [form, setForm] = useState({
    title: '',
    advertiser: '',
    placement: 'home_top' as Advertisement['placement'],
    format: 'banner' as Advertisement['format'],
    imageUrl: '',
    targetUrl: '',
    startDate: '',
    endDate: '',
    status: 'active' as Advertisement['status'],
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, COLLECTIONS.advertisements), orderBy('updatedAt', 'desc'), limit(100))
      ).catch((err) => handleFirestoreError(err, OperationType.LIST, COLLECTIONS.advertisements));
      setItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Advertisement, 'id'>) })));
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    if (!profile) return;
    if (form.title.trim().length < 2 || !form.advertiser.trim()) {
      notify('error', 'Campaign title and advertiser name are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim().slice(0, 160),
        advertiser: form.advertiser.trim().slice(0, 120),
        placement: form.placement,
        format: form.format,
        imageUrl: safeUrl(form.imageUrl).slice(0, 800),
        targetUrl: safeUrl(form.targetUrl).slice(0, 800),
        startDate: form.startDate.slice(0, 32),
        endDate: form.endDate.slice(0, 32),
        status: form.status,
        impressions: editing ? editing.impressions : 0,
        clicks: editing ? editing.clicks : 0,
        createdBy: editing ? editing.createdBy : profile.uid,
        updatedAt: serverTimestamp(),
      };
      if (editing) {
        await updateDoc(doc(db, COLLECTIONS.advertisements, editing.id), payload);
        notify('success', 'Advertisement updated.');
      } else {
        await addDoc(collection(db, COLLECTIONS.advertisements), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        notify('success', 'Advertisement created.');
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
    try {
      await deleteDoc(doc(db, COLLECTIONS.advertisements, deleteTarget.id));
      await recordAuditLog({
        actor: profile,
        action: 'delete',
        module: 'advertisements',
        entityId: deleteTarget.id,
        entityTitle: deleteTarget.title,
      });
      notify('success', 'Advertisement removed.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Advertisement Manager"
        description="Manage sponsored banners, interstitials, native cards, and placement windows across the Android app."
        actions={
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setForm({
                title: '',
                advertiser: '',
                placement: 'home_top',
                format: 'banner',
                imageUrl: '',
                targetUrl: '',
                startDate: '',
                endDate: '',
                status: 'active',
              });
              setModalOpen(true);
            }}
            className={BTN_PRIMARY}
          >
            <Plus className="w-3.5 h-3.5" />
            New Campaign
          </button>
        }
      />

      {loading ? (
        <TableSkeleton rows={4} cols={4} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No advertisements configured"
          description="Create direct sponsorship banners or interstitial placements for AADHYA NEWS."
        />
      ) : (
        <div className="bg-white border border-neutral-200 rounded-lg divide-y divide-neutral-200">
          {items.map((ad) => {
            const ctr =
              ad.impressions > 0 ? `${((ad.clicks / ad.impressions) * 100).toFixed(2)}%` : '0.00%';
            return (
              <div key={ad.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-28 h-14 rounded overflow-hidden border border-neutral-200 shrink-0">
                    <SafeImage src={ad.imageUrl} alt={ad.title} fallbackLabel="Banner" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <StatusText status={ad.status} />
                      <span className="text-neutral-300">·</span>
                      <span className="font-mono text-neutral-600">{ad.placement}</span>
                      <span className="text-neutral-300">·</span>
                      <span className="capitalize text-neutral-500">{ad.format}</span>
                    </div>
                    <p className="text-sm font-semibold text-neutral-900 truncate">{ad.title}</p>
                    <p className="text-xs text-neutral-500">
                      {ad.advertiser} {ad.startDate ? `· ${ad.startDate} to ${ad.endDate || 'Ongoing'}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right text-xs font-mono tabular-nums text-neutral-600">
                    <p>{ad.impressions.toLocaleString('en-IN')} imp · {ad.clicks.toLocaleString('en-IN')} clicks</p>
                    <p className="text-neutral-400">CTR {ctr}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(ad);
                      setForm({
                        title: ad.title,
                        advertiser: ad.advertiser,
                        placement: ad.placement,
                        format: ad.format,
                        imageUrl: ad.imageUrl || '',
                        targetUrl: ad.targetUrl || '',
                        startDate: ad.startDate || '',
                        endDate: ad.endDate || '',
                        status: ad.status,
                      });
                      setModalOpen(true);
                    }}
                    className={BTN_SECONDARY}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(ad)}
                    aria-label="Delete advertisement"
                    className="p-1.5 text-neutral-400 hover:text-[#C4161C]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Advertisement' : 'New Advertisement'}
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="button" onClick={() => void handleSave()} disabled={saving} className={BTN_PRIMARY}>
              Save Campaign
            </button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Campaign Title" required>
              <input type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={INPUT_CLS} />
            </Field>
            <Field label="Advertiser" required>
              <input type="text" value={form.advertiser} onChange={(e) => setForm({ ...form, advertiser: e.target.value })} className={INPUT_CLS} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Placement">
              <select value={form.placement} onChange={(e) => setForm({ ...form, placement: e.target.value as Advertisement['placement'] })} className={INPUT_CLS}>
                <option value="home_top">Home Top</option>
                <option value="feed_inline">Feed Inline</option>
                <option value="article_bottom">Article Bottom</option>
                <option value="splash">Splash Screen</option>
                <option value="live_tv_banner">Live TV Banner</option>
              </select>
            </Field>
            <Field label="Format">
              <select value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value as Advertisement['format'] })} className={INPUT_CLS}>
                <option value="banner">Banner</option>
                <option value="interstitial">Interstitial</option>
                <option value="native">Native</option>
              </select>
            </Field>
            <Field label="Status">
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Advertisement['status'] })} className={INPUT_CLS}>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="ended">Ended</option>
              </select>
            </Field>
          </div>
          <Field label="Creative Image">
            <ImageUploadField
              value={form.imageUrl}
              onChange={(url) => setForm((f) => ({ ...f, imageUrl: url }))}
              folder="advertisements"
              profile={profile}
              enableCrop
              uploadLabel="Upload Banner"
              onSuccess={(msg) => notify('success', msg)}
              onError={(msg) => notify('error', msg)}
            />
          </Field>
          <Field label="Click-through URL">
            <input type="url" value={form.targetUrl} onChange={(e) => setForm({ ...form, targetUrl: e.target.value })} className={INPUT_CLS} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start Date">
              <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className={INPUT_CLS} />
            </Field>
            <Field label="End Date">
              <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className={INPUT_CLS} />
            </Field>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete advertisement?"
        message={`Delete "${deleteTarget?.title || ''}"?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 22. Poll Management
// ---------------------------------------------------------------------------
export function PollsModule() {
  const { profile, isAdmin } = useAuth();
  const { notify } = useToast();
  const [polls, setPolls] = useState<Poll[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Poll | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Poll | null>(null);

  const [question, setQuestion] = useState('');
  const [status, setStatus] = useState<Poll['status']>('active');
  const [expiresAt, setExpiresAt] = useState('');
  const [options, setOptions] = useState<PollOption[]>([
    { id: 'opt_1', text: '', votes: 0 },
    { id: 'opt_2', text: '', votes: 0 },
  ]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, COLLECTIONS.polls), orderBy('createdAt', 'desc'), limit(80))
      ).catch((err) => handleFirestoreError(err, OperationType.LIST, COLLECTIONS.polls));
      setPolls(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Poll, 'id'>) })));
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
    setQuestion('');
    setStatus('active');
    setExpiresAt('');
    setOptions([
      { id: 'opt_1', text: '', votes: 0 },
      { id: 'opt_2', text: '', votes: 0 },
    ]);
    setModalOpen(true);
  };

  const openEdit = (p: Poll) => {
    setEditing(p);
    setQuestion(p.question);
    setStatus(p.status);
    setExpiresAt(p.expiresAt || '');
    setOptions(p.options.length >= 2 ? p.options : [{ id: 'opt_1', text: '', votes: 0 }, { id: 'opt_2', text: '', votes: 0 }]);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!profile) return;
    const cleanOptions = options
      .map((o, idx) => ({ id: o.id || `opt_${idx + 1}`, text: o.text.trim(), votes: Number(o.votes || 0) }))
      .filter((o) => o.text.length > 0)
      .slice(0, 6);
    if (question.trim().length < 3 || cleanOptions.length < 2) {
      notify('error', 'Enter a question and at least 2 answer options.');
      return;
    }
    setSaving(true);
    try {
      const totalVotes = cleanOptions.reduce((sum, o) => sum + o.votes, 0);
      const payload = {
        question: question.trim().slice(0, 300),
        options: cleanOptions,
        status,
        expiresAt: expiresAt.slice(0, 64),
        totalVotes,
        createdBy: editing ? editing.createdBy : profile.uid,
        updatedAt: serverTimestamp(),
      };
      if (editing) {
        await updateDoc(doc(db, COLLECTIONS.polls, editing.id), payload);
        notify('success', 'Poll updated.');
      } else {
        await addDoc(collection(db, COLLECTIONS.polls), { ...payload, createdAt: serverTimestamp() });
        notify('success', 'Poll created.');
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
    try {
      await deleteDoc(doc(db, COLLECTIONS.polls, deleteTarget.id));
      await recordAuditLog({
        actor: profile,
        action: 'delete',
        module: 'polls',
        entityId: deleteTarget.id,
        entityTitle: deleteTarget.question,
      });
      notify('success', 'Poll deleted.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Poll Management"
        description="Run reader opinion polls in Telugu or English and track live vote distribution."
        actions={
          <button type="button" onClick={openCreate} className={BTN_PRIMARY}>
            <Plus className="w-3.5 h-3.5" />
            Create Poll
          </button>
        }
      />

      {loading ? (
        <TableSkeleton rows={3} cols={3} />
      ) : polls.length === 0 ? (
        <EmptyState
          title="No polls created yet"
          description="Publish interactive Telugu reader polls for the AADHYA NEWS mobile home feed."
          action={
            <button type="button" onClick={openCreate} className={BTN_PRIMARY}>
              <Plus className="w-3.5 h-3.5" />
              Create Poll
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {polls.map((poll) => (
            <div key={poll.id} className="bg-white border border-neutral-200 rounded-lg p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-neutral-500">
                    <StatusText status={poll.status} />
                    <span>·</span>
                    <span className="font-mono tabular-nums">
                      {Number(poll.totalVotes || 0).toLocaleString('en-IN')} votes
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-neutral-900 font-telugu">{poll.question}</h3>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button type="button" onClick={() => openEdit(poll)} className={BTN_SECONDARY}>
                    Edit
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(poll)}
                      aria-label="Delete poll"
                      className="p-1.5 text-neutral-400 hover:text-[#C4161C]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              <div className="space-y-2.5">
                {poll.options.map((opt) => {
                  const pct = poll.totalVotes > 0 ? Math.round((opt.votes / poll.totalVotes) * 100) : 0;
                  return (
                    <div key={opt.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-telugu text-neutral-800">{opt.text}</span>
                        <span className="font-mono tabular-nums text-neutral-600 shrink-0">
                          {pct}% ({opt.votes})
                        </span>
                      </div>
                      <div className="h-2 bg-neutral-100 rounded overflow-hidden">
                        <div className="h-full bg-[#C4161C]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Poll' : 'Create Poll'}
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="button" onClick={() => void handleSave()} disabled={saving} className={BTN_PRIMARY}>
              Save Poll
            </button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Field label="Question" required>
            <textarea
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className={`${INPUT_CLS} font-telugu`}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Status">
              <select value={status} onChange={(e) => setStatus(e.target.value as Poll['status'])} className={INPUT_CLS}>
                <option value="active">Active</option>
                <option value="draft">Draft</option>
                <option value="closed">Closed</option>
              </select>
            </Field>
            <Field label="Expires At (Optional)">
              <input type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className={INPUT_CLS} />
            </Field>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-800">Options (2–6)</span>
              {options.length < 6 && (
                <button
                  type="button"
                  onClick={() =>
                    setOptions((prev) => [...prev, { id: `opt_${Date.now()}`, text: '', votes: 0 }])
                  }
                  className="text-xs font-medium text-[#C4161C] hover:underline"
                >
                  + Add Option
                </button>
              )}
            </div>
            {options.map((opt, idx) => (
              <div key={opt.id} className="flex items-center gap-2">
                <input
                  type="text"
                  value={opt.text}
                  onChange={(e) =>
                    setOptions((prev) =>
                      prev.map((o, i) => (i === idx ? { ...o, text: e.target.value } : o))
                    )
                  }
                  placeholder={`Option ${idx + 1}`}
                  className={`${INPUT_CLS} font-telugu`}
                />
                {options.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove option"
                    className="p-1.5 text-neutral-400 hover:text-[#C4161C]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete poll?"
        message="This removes the poll and its stored tallies."
        confirmLabel="Delete"
        destructive
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
