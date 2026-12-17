import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { Plus, RefreshCw, Search, Trash2, CheckCircle2, XCircle, PenSquare } from 'lucide-react';
import { COLLECTIONS } from '../../config/schema';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { recordAuditLog, sendReporterNotification } from '../../lib/audit';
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
import type { CitizenNews, NewsArticle, Reporter, ReporterRequest } from '../../types';

// ---------------------------------------------------------------------------
// 10. Reporter Management
// ---------------------------------------------------------------------------
export function ReporterManagementModule() {
  const { profile, isAdmin } = useAuth();
  const { notify } = useToast();
  const [items, setItems] = useState<Reporter[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Reporter | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Reporter | null>(null);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    designation: 'Field Reporter',
    pressCardNo: '',
    stateName: '',
    districtName: '',
    constituencyName: '',
    mandalName: '',
    uid: '',
    status: 'active' as Reporter['status'],
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, COLLECTIONS.reporters), orderBy('updatedAt', 'desc'), limit(150))
      ).catch((err) => handleFirestoreError(err, OperationType.LIST, COLLECTIONS.reporters));
      setItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Reporter, 'id'>) })));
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
      name: '',
      email: '',
      phone: '',
      designation: 'Field Reporter',
      pressCardNo: `AN-${Math.floor(1000 + Math.random() * 9000)}`,
      stateName: 'Telangana',
      districtName: '',
      constituencyName: '',
      mandalName: '',
      uid: '',
      status: 'active',
    });
    setModalOpen(true);
  };

  const openEdit = (rep: Reporter) => {
    setEditing(rep);
    setForm({
      name: rep.name,
      email: rep.email || '',
      phone: rep.phone || '',
      designation: rep.designation || 'Field Reporter',
      pressCardNo: rep.pressCardNo || '',
      stateName: rep.stateName || '',
      districtName: rep.districtName || '',
      constituencyName: rep.constituencyName || '',
      mandalName: rep.mandalName || '',
      uid: rep.uid || '',
      status: rep.status,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!profile) return;
    if (form.name.trim().length < 2) {
      notify('error', 'Reporter name is required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        uid: form.uid.trim().slice(0, 128),
        name: form.name.trim().slice(0, 120),
        email: form.email.trim().slice(0, 200),
        phone: form.phone.trim().slice(0, 32),
        designation: form.designation.trim().slice(0, 100) || 'Field Reporter',
        pressCardNo: form.pressCardNo.trim().slice(0, 64),
        stateName: form.stateName.trim().slice(0, 120),
        districtName: form.districtName.trim().slice(0, 120),
        constituencyName: form.constituencyName.trim().slice(0, 120),
        mandalName: form.mandalName.trim().slice(0, 120),
        status: form.status,
        articlesCount: editing ? editing.articlesCount : 0,
        updatedAt: serverTimestamp(),
      };
      if (editing) {
        await updateDoc(doc(db, COLLECTIONS.reporters, editing.id), payload);
        await recordAuditLog({
          actor: profile,
          action: 'edit',
          module: 'reporters',
          entityId: editing.id,
          entityTitle: payload.name,
          details: `Updated reporter (${payload.status})`,
        });
        notify('success', 'Reporter updated.');
      } else {
        const ref = await addDoc(collection(db, COLLECTIONS.reporters), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        await recordAuditLog({
          actor: profile,
          action: 'create',
          module: 'reporters',
          entityId: ref.id,
          entityTitle: payload.name,
          details: 'Added reporter',
        });
        notify('success', 'Reporter added.');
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
      await deleteDoc(doc(db, COLLECTIONS.reporters, deleteTarget.id));
      await recordAuditLog({
        actor: profile,
        action: 'delete',
        module: 'reporters',
        entityId: deleteTarget.id,
        entityTitle: deleteTarget.name,
      });
      notify('success', 'Reporter removed.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const t = search.trim().toLowerCase();
    return items.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!t) return true;
      return `${r.name} ${r.email} ${r.phone} ${r.districtName || ''} ${r.mandalName || ''} ${r.pressCardNo || ''}`
        .toLowerCase()
        .includes(t);
    });
  }, [items, search, statusFilter]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reporter Management"
        description="Maintain accredited bureau correspondents, press ID numbers, assigned beats, and active status."
        actions={
          <>
            <button type="button" onClick={() => void load()} className={BTN_SECONDARY}>
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button type="button" onClick={openCreate} className={BTN_PRIMARY}>
              <Plus className="w-3.5 h-3.5" />
              Add Reporter
            </button>
          </>
        }
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, phone, district, mandal, or press card..."
            className={`${INPUT_CLS} pl-9`}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`${INPUT_CLS} sm:w-44`}
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      {loading ? (
        <TableSkeleton rows={5} cols={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No reporters found"
          description="Add a reporter directly or approve an incoming application from Reporter Approvals."
          action={
            <button type="button" onClick={openCreate} className={BTN_PRIMARY}>
              <Plus className="w-3.5 h-3.5" />
              Add Reporter
            </button>
          }
        />
      ) : (
        <div className="bg-white border border-neutral-200 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[720px]">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-600">
                <th className="px-4 py-3">Reporter</th>
                <th className="px-4 py-3">Press ID</th>
                <th className="px-4 py-3">Beat / Location</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3 text-right">Stories</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 text-sm">
              {filtered.map((rep) => (
                <tr key={rep.id} className="hover:bg-neutral-50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-neutral-900 font-telugu">{rep.name}</p>
                    <p className="text-xs text-neutral-500">{rep.designation}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-neutral-700">
                    {rep.pressCardNo || '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-neutral-700">
                    {[rep.mandalName, rep.constituencyName, rep.districtName, rep.stateName]
                      .filter(Boolean)
                      .join(', ') || 'Unassigned'}
                  </td>
                  <td className="px-4 py-3 text-xs text-neutral-600">
                    <p>{rep.phone || '—'}</p>
                    <p className="text-neutral-400">{rep.email || ''}</p>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-xs font-semibold">
                    {rep.articlesCount || 0}
                  </td>
                  <td className="px-4 py-3">
                    <StatusText status={rep.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button type="button" onClick={() => openEdit(rep)} className={BTN_SECONDARY}>
                        Edit
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(rep)}
                          aria-label="Delete reporter"
                          className="p-1.5 text-neutral-400 hover:text-[#C4161C] rounded-md"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Reporter' : 'Add Reporter'}
        maxWidth="max-w-2xl"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className={BTN_PRIMARY}
            >
              {saving ? 'Saving...' : 'Save Reporter'}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Full Name (Telugu or English)" required>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={`${INPUT_CLS} font-telugu`}
            />
          </Field>
          <Field label="Designation">
            <input
              type="text"
              value={form.designation}
              onChange={(e) => setForm({ ...form, designation: e.target.value })}
              className={INPUT_CLS}
            />
          </Field>
          <Field label="Email">
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className={INPUT_CLS}
            />
          </Field>
          <Field label="Phone Number">
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className={INPUT_CLS}
            />
          </Field>
          <Field label="Press Card Number">
            <input
              type="text"
              value={form.pressCardNo}
              onChange={(e) => setForm({ ...form, pressCardNo: e.target.value })}
              className={`${INPUT_CLS} font-mono`}
            />
          </Field>
          <Field label="Status">
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as Reporter['status'] })}
              className={INPUT_CLS}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">Suspended</option>
            </select>
          </Field>
          <Field label="State">
            <input
              type="text"
              value={form.stateName}
              onChange={(e) => setForm({ ...form, stateName: e.target.value })}
              className={INPUT_CLS}
            />
          </Field>
          <Field label="District">
            <input
              type="text"
              value={form.districtName}
              onChange={(e) => setForm({ ...form, districtName: e.target.value })}
              className={INPUT_CLS}
            />
          </Field>
          <Field label="Constituency">
            <input
              type="text"
              value={form.constituencyName}
              onChange={(e) => setForm({ ...form, constituencyName: e.target.value })}
              className={INPUT_CLS}
            />
          </Field>
          <Field label="Mandal">
            <input
              type="text"
              value={form.mandalName}
              onChange={(e) => setForm({ ...form, mandalName: e.target.value })}
              className={INPUT_CLS}
            />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete reporter?"
        message={`Remove ${deleteTarget?.name || ''} from the reporters directory?`}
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
// 11. Reporter Registration Approvals
// ---------------------------------------------------------------------------
export function ReporterApprovalsModule() {
  const { profile, isAdmin } = useAuth();
  const { notify } = useToast();
  const [items, setItems] = useState<ReporterRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [reviewTarget, setReviewTarget] = useState<ReporterRequest | null>(null);
  const [notes, setNotes] = useState('');
  const [acting, setActing] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ReporterRequest | null>(null);

  const [newReq, setNewReq] = useState({
    applicantName: '',
    email: '',
    phone: '',
    experience: '',
    idProofType: 'Aadhaar',
    stateName: 'Telangana',
    districtName: '',
    mandalName: '',
    sampleLink: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, COLLECTIONS.reporterRequests), orderBy('createdAt', 'desc'), limit(120))
      ).catch((err) => handleFirestoreError(err, OperationType.LIST, COLLECTIONS.reporterRequests));
      setItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReporterRequest, 'id'>) })));
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDecision = async (req: ReporterRequest, decision: 'approved' | 'rejected') => {
    if (!profile) return;
    if (decision === 'rejected' && notes.trim().length < 3) {
      notify('error', 'Enter a short reason before rejecting.');
      return;
    }
    setActing(true);
    try {
      await updateDoc(doc(db, COLLECTIONS.reporterRequests, req.id), {
        status: decision,
        reviewerNotes: notes.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });

      if (decision === 'approved') {
        await addDoc(collection(db, COLLECTIONS.reporters), {
          uid: req.submittedByUid,
          name: req.applicantName.slice(0, 120),
          email: req.email.slice(0, 200),
          phone: req.phone.slice(0, 32),
          designation: 'Field Reporter',
          pressCardNo: `AN-${Math.floor(10000 + Math.random() * 90000)}`,
          stateName: (req.stateName || '').slice(0, 120),
          districtName: (req.districtName || '').slice(0, 120),
          constituencyName: '',
          mandalName: (req.mandalName || '').slice(0, 120),
          status: 'active',
          articlesCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await sendReporterNotification({
        recipientUid: req.submittedByUid,
        recipientName: req.applicantName,
        title:
          decision === 'approved'
            ? 'Reporter Application Approved'
            : 'Reporter Application Rejected',
        message:
          decision === 'approved'
            ? `Welcome to AADHYA NEWS, ${req.applicantName}. Your reporter registration has been approved.`
            : `Your reporter registration was declined. Note: ${notes.trim()}`,
        type: decision,
        relatedEntityId: req.id,
        actorUid: profile.uid,
      });

      await recordAuditLog({
        actor: profile,
        action: decision === 'approved' ? 'approve' : 'reject',
        module: 'reporter-approvals',
        entityId: req.id,
        entityTitle: req.applicantName,
        details: notes.trim(),
      });

      notify('success', `Application ${decision} and notification recorded.`);
      setReviewTarget(null);
      setNotes('');
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setActing(false);
    }
  };

  const handleCreate = async () => {
    if (!profile) return;
    if (newReq.applicantName.trim().length < 2 || newReq.email.trim().length < 3 || newReq.phone.trim().length < 5) {
      notify('error', 'Name, email, and phone are required.');
      return;
    }
    setActing(true);
    try {
      await addDoc(collection(db, COLLECTIONS.reporterRequests), {
        applicantName: newReq.applicantName.trim().slice(0, 120),
        email: newReq.email.trim().slice(0, 200),
        phone: newReq.phone.trim().slice(0, 32),
        experience: newReq.experience.trim().slice(0, 200),
        idProofType: newReq.idProofType.trim().slice(0, 80),
        stateName: newReq.stateName.trim().slice(0, 120),
        districtName: newReq.districtName.trim().slice(0, 120),
        mandalName: newReq.mandalName.trim().slice(0, 120),
        sampleLink: safeUrl(newReq.sampleLink).slice(0, 600),
        status: 'pending',
        submittedByUid: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      notify('success', 'Application recorded.');
      setAddOpen(false);
      await load();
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
      await deleteDoc(doc(db, COLLECTIONS.reporterRequests, deleteTarget.id));
      await recordAuditLog({
        actor: profile,
        action: 'delete',
        module: 'reporter-approvals',
        entityId: deleteTarget.id,
        entityTitle: deleteTarget.applicantName,
      });
      notify('success', 'Application deleted.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setActing(false);
    }
  };

  const visible = items.filter((i) => (filter === 'all' ? true : i.status === filter));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reporter Registration Approvals"
        description="Verify incoming reporter applications. Approving automatically creates a reporter profile and sends a workflow notification."
        actions={
          <>
            <button type="button" onClick={() => void load()} className={BTN_SECONDARY}>
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button type="button" onClick={() => setAddOpen(true)} className={BTN_PRIMARY}>
              <Plus className="w-3.5 h-3.5" />
              Log Application
            </button>
          </>
        }
      />

      <div className="flex items-center gap-1 p-1 bg-neutral-200/70 rounded-md w-fit">
        {(['all', 'pending', 'approved', 'rejected'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-3 py-1.5 text-xs font-medium rounded capitalize transition-colors whitespace-nowrap ${
              filter === tab
                ? 'bg-white text-neutral-900 shadow-sm'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {loading ? (
        <TableSkeleton rows={4} cols={4} />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No reporter applications"
          description="Incoming registration requests from the AADHYA NEWS Android app will appear here."
        />
      ) : (
        <div className="bg-white border border-neutral-200 rounded-lg divide-y divide-neutral-200">
          {visible.map((req) => (
            <div
              key={req.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-neutral-900 font-telugu">
                    {req.applicantName}
                  </p>
                  <span className="text-neutral-300">·</span>
                  <StatusText status={req.status} />
                </div>
                <p className="text-xs text-neutral-600">
                  {req.phone} · {req.email} · {[req.mandalName, req.districtName, req.stateName].filter(Boolean).join(', ')}
                </p>
                {req.experience && (
                  <p className="text-xs text-neutral-500">
                    Experience: {req.experience} · ID: {req.idProofType || 'Not specified'}
                  </p>
                )}
                {req.reviewerNotes && (
                  <p className="text-xs text-neutral-500">Note: {req.reviewerNotes}</p>
                )}
                <p className="text-[11px] text-neutral-400 font-mono tabular-nums">
                  {formatTimestamp(req.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {req.status === 'pending' && (
                  <button
                    type="button"
                    onClick={() => {
                      setReviewTarget(req);
                      setNotes('');
                    }}
                    className={BTN_PRIMARY}
                  >
                    Review
                  </button>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(req)}
                    aria-label="Delete request"
                    className="p-1.5 text-neutral-400 hover:text-[#C4161C] rounded-md"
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
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title="Review Reporter Application"
        footer={
          reviewTarget && (
            <div className="flex items-center justify-between w-full gap-2">
              <button
                type="button"
                onClick={() => void handleDecision(reviewTarget, 'rejected')}
                disabled={acting}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#C4161C] border border-[#C4161C]/40 rounded-md hover:bg-[#FDF2F2]"
              >
                <XCircle className="w-4 h-4" />
                Reject & Notify
              </button>
              <button
                type="button"
                onClick={() => void handleDecision(reviewTarget, 'approved')}
                disabled={acting}
                className={BTN_PRIMARY}
              >
                <CheckCircle2 className="w-4 h-4" />
                Approve & Create Profile
              </button>
            </div>
          )
        }
      >
        {reviewTarget && (
          <div className="space-y-3 text-sm">
            <p className="font-semibold font-telugu text-base">{reviewTarget.applicantName}</p>
            <p className="text-xs text-neutral-600">
              {reviewTarget.email} · {reviewTarget.phone}
            </p>
            <p className="text-xs text-neutral-600">
              Location: {[reviewTarget.mandalName, reviewTarget.districtName, reviewTarget.stateName].filter(Boolean).join(', ')}
            </p>
            <p className="text-xs text-neutral-600">
              Experience: {reviewTarget.experience || '—'} · ID Proof: {reviewTarget.idProofType || '—'}
            </p>
            <Field label="Reviewer Notes / Rejection Reason">
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notes included in the reporter notification..."
                className={INPUT_CLS}
              />
            </Field>
          </div>
        )}
      </Modal>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Log Reporter Application"
        footer={
          <>
            <button type="button" onClick={() => setAddOpen(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="button" onClick={() => void handleCreate()} disabled={acting} className={BTN_PRIMARY}>
              Save Application
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Field label="Applicant Name" required>
            <input
              type="text"
              value={newReq.applicantName}
              onChange={(e) => setNewReq({ ...newReq, applicantName: e.target.value })}
              className={`${INPUT_CLS} font-telugu`}
            />
          </Field>
          <Field label="Email" required>
            <input
              type="email"
              value={newReq.email}
              onChange={(e) => setNewReq({ ...newReq, email: e.target.value })}
              className={INPUT_CLS}
            />
          </Field>
          <Field label="Phone" required>
            <input
              type="tel"
              value={newReq.phone}
              onChange={(e) => setNewReq({ ...newReq, phone: e.target.value })}
              className={INPUT_CLS}
            />
          </Field>
          <Field label="ID Proof Type">
            <input
              type="text"
              value={newReq.idProofType}
              onChange={(e) => setNewReq({ ...newReq, idProofType: e.target.value })}
              className={INPUT_CLS}
            />
          </Field>
          <Field label="State">
            <input
              type="text"
              value={newReq.stateName}
              onChange={(e) => setNewReq({ ...newReq, stateName: e.target.value })}
              className={INPUT_CLS}
            />
          </Field>
          <Field label="District">
            <input
              type="text"
              value={newReq.districtName}
              onChange={(e) => setNewReq({ ...newReq, districtName: e.target.value })}
              className={INPUT_CLS}
            />
          </Field>
          <Field label="Mandal">
            <input
              type="text"
              value={newReq.mandalName}
              onChange={(e) => setNewReq({ ...newReq, mandalName: e.target.value })}
              className={INPUT_CLS}
            />
          </Field>
          <Field label="Experience">
            <input
              type="text"
              value={newReq.experience}
              onChange={(e) => setNewReq({ ...newReq, experience: e.target.value })}
              className={INPUT_CLS}
            />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete application?"
        message={`Delete registration request from ${deleteTarget?.applicantName || ''}?`}
        confirmLabel="Delete"
        destructive
        loading={acting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 12. Citizen News Submissions
// ---------------------------------------------------------------------------
export function CitizenNewsModule({
  onConvertToNews,
}: {
  onConvertToNews: (prefill: Partial<NewsArticle>, submissionId: string) => void;
}) {
  const { profile, isAdmin } = useAuth();
  const { notify } = useToast();
  const [items, setItems] = useState<CitizenNews[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CitizenNews | null>(null);
  const [form, setForm] = useState({
    headline: '',
    summary: '',
    content: '',
    senderName: '',
    senderPhone: '',
    locationText: '',
    imageUrl: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, COLLECTIONS.citizenNews), orderBy('createdAt', 'desc'), limit(120))
      ).catch((err) => handleFirestoreError(err, OperationType.LIST, COLLECTIONS.citizenNews));
      setItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CitizenNews, 'id'>) })));
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateStatus = async (item: CitizenNews, status: CitizenNews['status']) => {
    if (!profile) return;
    try {
      await updateDoc(doc(db, COLLECTIONS.citizenNews, item.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        actor: profile,
        action: status,
        module: 'citizen-news',
        entityId: item.id,
        entityTitle: item.headline,
      });
      notify('success', `Submission marked ${status}.`);
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    }
  };

  const handleCreate = async () => {
    if (!profile) return;
    if (form.headline.trim().length < 3 || form.content.trim().length < 2 || !form.senderName.trim()) {
      notify('error', 'Headline, content, and sender name are required.');
      return;
    }
    setSaving(true);
    try {
      await addDoc(collection(db, COLLECTIONS.citizenNews), {
        headline: form.headline.trim().slice(0, 300),
        summary: form.summary.trim().slice(0, 600),
        content: form.content.trim().slice(0, 20000),
        senderName: form.senderName.trim().slice(0, 120),
        senderPhone: form.senderPhone.trim().slice(0, 32),
        locationText: form.locationText.trim().slice(0, 200) || 'Telangana',
        imageUrl: safeUrl(form.imageUrl).slice(0, 800),
        status: 'pending',
        submittedByUid: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      notify('success', 'Citizen submission added.');
      setAddOpen(false);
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
      await deleteDoc(doc(db, COLLECTIONS.citizenNews, deleteTarget.id));
      await recordAuditLog({
        actor: profile,
        action: 'delete',
        module: 'citizen-news',
        entityId: deleteTarget.id,
        entityTitle: deleteTarget.headline,
      });
      notify('success', 'Submission deleted.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const visible = items.filter((i) => (filter === 'all' ? true : i.status === filter));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Citizen News Submissions"
        description="Moderate community tips submitted from the mobile app and convert verified items directly into news drafts."
        actions={
          <>
            <button type="button" onClick={() => void load()} className={BTN_SECONDARY}>
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button type="button" onClick={() => setAddOpen(true)} className={BTN_PRIMARY}>
              <Plus className="w-3.5 h-3.5" />
              Add Tip
            </button>
          </>
        }
      />

      <div className="flex items-center gap-1 p-1 bg-neutral-200/70 rounded-md w-fit">
        {['all', 'pending', 'approved', 'converted', 'rejected'].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-3 py-1.5 text-xs font-medium rounded capitalize transition-colors whitespace-nowrap ${
              filter === tab
                ? 'bg-white text-neutral-900 shadow-sm'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {loading ? (
        <TableSkeleton rows={4} cols={3} />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No citizen submissions"
          description="Reader-submitted local news alerts will appear here for editorial verification."
        />
      ) : (
        <div className="bg-white border border-neutral-200 rounded-lg divide-y divide-neutral-200">
          {visible.map((item) => (
            <div key={item.id} className="p-4 flex flex-col lg:flex-row justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0 flex-1">
                {item.imageUrl && (
                  <div className="w-24 h-16 rounded overflow-hidden border border-neutral-200 shrink-0">
                    <SafeImage src={item.imageUrl} alt={item.headline} />
                  </div>
                )}
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <StatusText status={item.status} />
                    <span className="text-neutral-300">·</span>
                    <span className="text-neutral-700 font-medium font-telugu">{item.senderName}</span>
                    {item.senderPhone && (
                      <>
                        <span className="text-neutral-300">·</span>
                        <span className="text-neutral-500">{item.senderPhone}</span>
                      </>
                    )}
                    <span className="text-neutral-300">·</span>
                    <span className="text-neutral-500">{item.locationText}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-neutral-900 font-telugu">
                    {item.headline}
                  </h3>
                  <p className="text-xs text-neutral-600 font-telugu line-clamp-2">
                    {item.content}
                  </p>
                  <p className="text-[11px] text-neutral-400 font-mono tabular-nums">
                    {formatTimestamp(item.createdAt)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0 self-start lg:self-center">
                {item.status !== 'converted' && (
                  <button
                    type="button"
                    onClick={() => {
                      void updateStatus(item, 'converted');
                      onConvertToNews(
                        {
                          headline: item.headline,
                          shortSummary: item.summary || '',
                          content: `<p>${item.content
                            .replace(/&/g, '&amp;')
                            .replace(/</g, '&lt;')
                            .replace(/>/g, '&gt;')}</p>`,
                          coverImage: item.imageUrl || '',
                          reporterName: `${item.senderName} (Citizen Reporter)`,
                        },
                        item.id
                      );
                    }}
                    className={BTN_PRIMARY}
                  >
                    <PenSquare className="w-3.5 h-3.5" />
                    Convert to News
                  </button>
                )}
                {item.status === 'pending' && (
                  <button
                    type="button"
                    onClick={() => void updateStatus(item, 'rejected')}
                    className={BTN_SECONDARY}
                  >
                    Reject
                  </button>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    aria-label="Delete submission"
                    className="p-1.5 text-neutral-400 hover:text-[#C4161C] rounded-md"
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
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Citizen News Submission"
        footer={
          <>
            <button type="button" onClick={() => setAddOpen(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="button" onClick={() => void handleCreate()} disabled={saving} className={BTN_PRIMARY}>
              Save Tip
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Headline" required>
            <input
              type="text"
              value={form.headline}
              onChange={(e) => setForm({ ...form, headline: e.target.value })}
              className={`${INPUT_CLS} font-telugu`}
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Sender Name" required>
              <input
                type="text"
                value={form.senderName}
                onChange={(e) => setForm({ ...form, senderName: e.target.value })}
                className={`${INPUT_CLS} font-telugu`}
              />
            </Field>
            <Field label="Sender Phone">
              <input
                type="tel"
                value={form.senderPhone}
                onChange={(e) => setForm({ ...form, senderPhone: e.target.value })}
                className={INPUT_CLS}
              />
            </Field>
          </div>
          <Field label="Location" required>
            <input
              type="text"
              value={form.locationText}
              onChange={(e) => setForm({ ...form, locationText: e.target.value })}
              placeholder="City, Mandal, District"
              className={INPUT_CLS}
            />
          </Field>
          <Field label="Details" required>
            <textarea
              rows={4}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              className={`${INPUT_CLS} font-telugu`}
            />
          </Field>
          <Field label="Image (Optional)">
            <ImageUploadField
              value={form.imageUrl}
              onChange={(url) => setForm((f) => ({ ...f, imageUrl: url }))}
              folder="citizen-news"
              profile={profile}
              uploadLabel="Upload Photo"
              onSuccess={(msg) => notify('success', msg)}
              onError={(msg) => notify('error', msg)}
            />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete citizen submission?"
        message="This permanently removes the submitted tip from Firestore."
        confirmLabel="Delete"
        destructive
        loading={saving}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
