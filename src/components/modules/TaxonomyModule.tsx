import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { COLLECTIONS } from '../../config/schema';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { recordAuditLog } from '../../lib/audit';
import { db, formatUserFriendlyError, handleFirestoreError, OperationType } from '../../lib/firebase';
import { slugify } from '../../lib/sanitize';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  ConfirmDialog,
  EmptyState,
  Field,
  INPUT_CLS,
  Modal,
  PageHeader,
  StatusText,
  TableSkeleton,
} from '../ui/Primitives';
import type { Category, LocationNode } from '../../types';

// ---------------------------------------------------------------------------
// 13. News Categories
// ---------------------------------------------------------------------------
export function CategoriesModule() {
  const { profile, isAdmin } = useAuth();
  const { notify } = useToast();
  const [items, setItems] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  const [form, setForm] = useState({
    nameEn: '',
    nameTe: '',
    slug: '',
    description: '',
    sortOrder: 1,
    isActive: true,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, COLLECTIONS.categories), limit(150))).catch(
        (err) => handleFirestoreError(err, OperationType.LIST, COLLECTIONS.categories)
      );
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
        .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
      setItems(list);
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
      nameEn: '',
      nameTe: '',
      slug: '',
      description: '',
      sortOrder: items.length + 1,
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setForm({
      nameEn: cat.nameEn,
      nameTe: cat.nameTe,
      slug: cat.slug,
      description: cat.description || '',
      sortOrder: cat.sortOrder || 0,
      isActive: cat.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!profile) return;
    const cleanSlug = slugify(form.slug || form.nameEn);
    if (!form.nameEn.trim() || !form.nameTe.trim() || !cleanSlug) {
      notify('error', 'English name, Telugu name, and valid slug are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        nameEn: form.nameEn.trim().slice(0, 100),
        nameTe: form.nameTe.trim().slice(0, 100),
        slug: cleanSlug.slice(0, 100),
        description: form.description.trim().slice(0, 300),
        sortOrder: Number(form.sortOrder) || 0,
        isActive: form.isActive,
        updatedAt: serverTimestamp(),
      };
      if (editing) {
        await updateDoc(doc(db, COLLECTIONS.categories, editing.id), payload);
        await recordAuditLog({
          actor: profile,
          action: 'edit',
          module: 'categories',
          entityId: editing.id,
          entityTitle: payload.nameEn,
        });
        notify('success', 'Category updated.');
      } else {
        const ref = await addDoc(collection(db, COLLECTIONS.categories), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        await recordAuditLog({
          actor: profile,
          action: 'create',
          module: 'categories',
          entityId: ref.id,
          entityTitle: payload.nameEn,
        });
        notify('success', 'Category created.');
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
      await deleteDoc(doc(db, COLLECTIONS.categories, deleteTarget.id));
      await recordAuditLog({
        actor: profile,
        action: 'delete',
        module: 'categories',
        entityId: deleteTarget.id,
        entityTitle: deleteTarget.nameEn,
      });
      notify('success', 'Category deleted.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const filtered = items.filter((c) => {
    const t = search.trim().toLowerCase();
    if (!t) return true;
    return `${c.nameEn} ${c.nameTe} ${c.slug}`.toLowerCase().includes(t);
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="News Categories"
        description="Manage bilingual Telugu and English navigation sections displayed in the mobile app."
        actions={
          <>
            <button type="button" onClick={() => void load()} className={BTN_SECONDARY}>
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button type="button" onClick={openCreate} className={BTN_PRIMARY}>
              <Plus className="w-3.5 h-3.5" />
              Add Category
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
          placeholder="Search categories..."
          className={`${INPUT_CLS} pl-9`}
        />
      </div>

      {loading ? (
        <TableSkeleton rows={5} cols={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No categories yet"
          description="Create Telugu and English sections like తెలంగాణ, ఆంధ్రప్రదేశ్, రాజకీయాలు, and క్రీడలు."
          action={
            <button type="button" onClick={openCreate} className={BTN_PRIMARY}>
              <Plus className="w-3.5 h-3.5" />
              Add Category
            </button>
          }
        />
      ) : (
        <div className="bg-white border border-neutral-200 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-600">
                <th className="px-4 py-3 w-16">Order</th>
                <th className="px-4 py-3">Telugu Name</th>
                <th className="px-4 py-3">English Name</th>
                <th className="px-4 py-3">Slug</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 text-sm">
              {filtered.map((cat) => (
                <tr key={cat.id} className="hover:bg-neutral-50">
                  <td className="px-4 py-3 font-mono tabular-nums text-xs text-neutral-500">
                    {cat.sortOrder}
                  </td>
                  <td className="px-4 py-3 font-semibold font-telugu text-neutral-900">
                    {cat.nameTe}
                  </td>
                  <td className="px-4 py-3 text-neutral-700">{cat.nameEn}</td>
                  <td className="px-4 py-3 font-mono text-xs text-neutral-500">{cat.slug}</td>
                  <td className="px-4 py-3">
                    <StatusText status={cat.isActive ? 'active' : 'inactive'} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button type="button" onClick={() => openEdit(cat)} className={BTN_SECONDARY}>
                        Edit
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(cat)}
                          aria-label="Delete category"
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
        title={editing ? 'Edit Category' : 'Add Category'}
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="button" onClick={() => void handleSave()} disabled={saving} className={BTN_PRIMARY}>
              {saving ? 'Saving...' : 'Save'}
            </button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Field label="English Name" required>
            <input
              type="text"
              value={form.nameEn}
              onChange={(e) =>
                setForm({
                  ...form,
                  nameEn: e.target.value,
                  slug: editing ? form.slug : slugify(e.target.value),
                })
              }
              className={INPUT_CLS}
            />
          </Field>
          <Field label="Telugu Name" required>
            <input
              type="text"
              value={form.nameTe}
              onChange={(e) => setForm({ ...form, nameTe: e.target.value })}
              className={`${INPUT_CLS} font-telugu`}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Slug" required>
              <input
                type="text"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                className={`${INPUT_CLS} font-mono text-xs`}
              />
            </Field>
            <Field label="Sort Order">
              <input
                type="number"
                min={0}
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                className={INPUT_CLS}
              />
            </Field>
          </div>
          <Field label="Description">
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={INPUT_CLS}
            />
          </Field>
          <label className="flex items-center gap-2 text-xs font-medium text-neutral-800">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="accent-[#C4161C]"
            />
            Visible in mobile app
          </label>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete category?"
        message={`Remove "${deleteTarget?.nameEn || ''}" from news categories?`}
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
// 14–17. Reusable Location Hierarchy Manager
// ---------------------------------------------------------------------------
type LocationLevel = 'states' | 'districts' | 'constituencies' | 'mandals' | 'villages';

const LEVEL_CONFIG: Record<
  LocationLevel,
  {
    title: string;
    singular: string;
    collection: string;
    parentCollection?: string;
    parentLabel?: string;
    extraField?: 'code' | 'seatType' | 'pincode';
    extraLabel?: string;
  }
> = {
  states: {
    title: 'State Management',
    singular: 'State',
    collection: COLLECTIONS.states,
    extraField: 'code',
    extraLabel: 'State Code',
  },
  districts: {
    title: 'District Management',
    singular: 'District',
    collection: COLLECTIONS.districts,
    parentCollection: COLLECTIONS.states,
    parentLabel: 'State',
  },
  constituencies: {
    title: 'Constituency Management',
    singular: 'Constituency',
    collection: COLLECTIONS.constituencies,
    parentCollection: COLLECTIONS.districts,
    parentLabel: 'District',
    extraField: 'seatType',
    extraLabel: 'Type',
  },
  mandals: {
    title: 'Mandal Management',
    singular: 'Mandal',
    collection: COLLECTIONS.mandals,
    parentCollection: COLLECTIONS.constituencies,
    parentLabel: 'Constituency',
  },
  villages: {
    title: 'Village Management',
    singular: 'Village',
    collection: COLLECTIONS.villages,
    parentCollection: COLLECTIONS.mandals,
    parentLabel: 'Mandal',
    extraField: 'pincode',
    extraLabel: 'PIN Code',
  },
};

function LocationLevelTable({ level, hideHeader = false }: { level: LocationLevel; hideHeader?: boolean }) {
  const cfg = LEVEL_CONFIG[level];
  const { profile, isAdmin } = useAuth();
  const { notify } = useToast();
  const [items, setItems] = useState<LocationNode[]>([]);
  const [parents, setParents] = useState<LocationNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [parentFilter, setParentFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LocationNode | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<LocationNode | null>(null);

  const [form, setForm] = useState({
    nameEn: '',
    nameTe: '',
    parentId: '',
    extra: '',
    isActive: true,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, cfg.collection), limit(250))).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, cfg.collection)
      );
      setItems(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<LocationNode, 'id'>) }))
          .sort((a, b) => a.nameEn.localeCompare(b.nameEn))
      );
      if (cfg.parentCollection) {
        const pSnap = await getDocs(query(collection(db, cfg.parentCollection), limit(250)));
        setParents(
          pSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<LocationNode, 'id'>) }))
            .sort((a, b) => a.nameEn.localeCompare(b.nameEn))
        );
      } else {
        setParents([]);
      }
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [cfg.collection, cfg.parentCollection, notify]);

  useEffect(() => {
    void load();
    setParentFilter('all');
    setSearch('');
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      nameEn: '',
      nameTe: '',
      parentId: parents[0]?.id || '',
      extra: cfg.extraField === 'seatType' ? 'Assembly' : '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (node: LocationNode) => {
    setEditing(node);
    setForm({
      nameEn: node.nameEn,
      nameTe: node.nameTe || '',
      parentId: node.parentId || '',
      extra:
        cfg.extraField === 'code'
          ? node.code || ''
          : cfg.extraField === 'seatType'
            ? node.seatType || 'Assembly'
            : cfg.extraField === 'pincode'
              ? node.pincode || ''
              : '',
      isActive: node.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!profile) return;
    if (!form.nameEn.trim()) {
      notify('error', `${cfg.singular} name is required.`);
      return;
    }
    setSaving(true);
    try {
      const parent = parents.find((p) => p.id === form.parentId);
      const payload: Record<string, unknown> = {
        nameEn: form.nameEn.trim().slice(0, 120),
        nameTe: form.nameTe.trim().slice(0, 120),
        isActive: form.isActive,
        updatedAt: serverTimestamp(),
      };
      if (cfg.parentCollection && parent) {
        payload.parentId = parent.id;
        payload.parentName = parent.nameEn;
        if (level === 'districts') payload.stateId = parent.id;
        if (level === 'constituencies') {
          payload.districtId = parent.id;
          if (parent.stateId) payload.stateId = parent.stateId;
        }
        if (level === 'mandals') {
          payload.constituencyId = parent.id;
          if (parent.districtId) payload.districtId = parent.districtId;
        }
        if (level === 'villages') payload.mandalId = parent.id;
      }
      if (cfg.extraField === 'code') payload.code = form.extra.trim().toUpperCase().slice(0, 24);
      if (cfg.extraField === 'seatType') payload.seatType = form.extra.trim().slice(0, 40) || 'Assembly';
      if (cfg.extraField === 'pincode') payload.pincode = form.extra.trim().slice(0, 12);

      if (editing) {
        await updateDoc(doc(db, cfg.collection, editing.id), payload);
        await recordAuditLog({
          actor: profile,
          action: 'edit',
          module: level,
          entityId: editing.id,
          entityTitle: form.nameEn,
        });
        notify('success', `${cfg.singular} updated.`);
      } else {
        const ref = await addDoc(collection(db, cfg.collection), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        await recordAuditLog({
          actor: profile,
          action: 'create',
          module: level,
          entityId: ref.id,
          entityTitle: form.nameEn,
        });
        notify('success', `${cfg.singular} added.`);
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
      await deleteDoc(doc(db, cfg.collection, deleteTarget.id));
      await recordAuditLog({
        actor: profile,
        action: 'delete',
        module: level,
        entityId: deleteTarget.id,
        entityTitle: deleteTarget.nameEn,
      });
      notify('success', `${cfg.singular} deleted.`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const visible = useMemo(() => {
    const t = search.trim().toLowerCase();
    return items.filter((item) => {
      if (parentFilter !== 'all' && item.parentId !== parentFilter) return false;
      if (!t) return true;
      return `${item.nameEn} ${item.nameTe || ''} ${item.parentName || ''} ${item.pincode || ''}`
        .toLowerCase()
        .includes(t);
    });
  }, [items, parentFilter, search]);

  return (
    <div className="space-y-4">
      {!hideHeader ? (
        <PageHeader
          title={cfg.title}
          description={`Manage ${cfg.singular.toLowerCase()} records used for regional Telugu news tagging and hyperlocal mobile feeds.`}
          actions={
            <>
              <button type="button" onClick={() => void load()} className={BTN_SECONDARY}>
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
              <button type="button" onClick={openCreate} className={BTN_PRIMARY}>
                <Plus className="w-3.5 h-3.5" />
                Add {cfg.singular}
              </button>
            </>
          }
        />
      ) : (
        <div className="flex items-center justify-end gap-2">
          <button type="button" onClick={() => void load()} className={BTN_SECONDARY}>
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button type="button" onClick={openCreate} className={BTN_PRIMARY}>
            <Plus className="w-3.5 h-3.5" />
            Add {cfg.singular}
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${cfg.singular.toLowerCase()}s...`}
            className={`${INPUT_CLS} pl-9`}
          />
        </div>
        {cfg.parentLabel && parents.length > 0 && (
          <select
            value={parentFilter}
            onChange={(e) => setParentFilter(e.target.value)}
            className={`${INPUT_CLS} sm:w-52`}
          >
            <option value="all">All {cfg.parentLabel}s</option>
            {parents.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nameEn}
              </option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <TableSkeleton rows={4} cols={4} />
      ) : visible.length === 0 ? (
        <EmptyState
          title={`No ${cfg.singular.toLowerCase()}s added`}
          description={`Add ${cfg.singular.toLowerCase()} entries to enable cascading location filters in the news editor.`}
          action={
            <button type="button" onClick={openCreate} className={BTN_PRIMARY}>
              <Plus className="w-3.5 h-3.5" />
              Add {cfg.singular}
            </button>
          }
        />
      ) : (
        <div className="bg-white border border-neutral-200 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[560px]">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-600">
                <th className="px-4 py-3">English Name</th>
                <th className="px-4 py-3">Telugu Name</th>
                {cfg.parentLabel && <th className="px-4 py-3">{cfg.parentLabel}</th>}
                {cfg.extraLabel && <th className="px-4 py-3">{cfg.extraLabel}</th>}
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 text-sm">
              {visible.map((node) => (
                <tr key={node.id} className="hover:bg-neutral-50">
                  <td className="px-4 py-3 font-medium text-neutral-900">{node.nameEn}</td>
                  <td className="px-4 py-3 font-telugu text-neutral-700">{node.nameTe || '—'}</td>
                  {cfg.parentLabel && (
                    <td className="px-4 py-3 text-xs text-neutral-600">{node.parentName || '—'}</td>
                  )}
                  {cfg.extraLabel && (
                    <td className="px-4 py-3 font-mono text-xs text-neutral-600">
                      {cfg.extraField === 'code'
                        ? node.code || '—'
                        : cfg.extraField === 'seatType'
                          ? node.seatType || '—'
                          : node.pincode || '—'}
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <StatusText status={node.isActive ? 'active' : 'inactive'} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button type="button" onClick={() => openEdit(node)} className={BTN_SECONDARY}>
                        Edit
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(node)}
                          aria-label={`Delete ${cfg.singular}`}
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
        title={editing ? `Edit ${cfg.singular}` : `Add ${cfg.singular}`}
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="button" onClick={() => void handleSave()} disabled={saving} className={BTN_PRIMARY}>
              Save
            </button>
          </>
        }
      >
        <div className="space-y-3.5">
          {cfg.parentLabel && (
            <Field label={cfg.parentLabel}>
              <select
                value={form.parentId}
                onChange={(e) => setForm({ ...form, parentId: e.target.value })}
                className={INPUT_CLS}
              >
                <option value="">Select {cfg.parentLabel.toLowerCase()}...</option>
                {parents.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nameEn}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="English Name" required>
            <input
              type="text"
              value={form.nameEn}
              onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
              className={INPUT_CLS}
            />
          </Field>
          <Field label="Telugu Name">
            <input
              type="text"
              value={form.nameTe}
              onChange={(e) => setForm({ ...form, nameTe: e.target.value })}
              className={`${INPUT_CLS} font-telugu`}
            />
          </Field>
          {cfg.extraField === 'seatType' && (
            <Field label="Constituency Type">
              <select
                value={form.extra}
                onChange={(e) => setForm({ ...form, extra: e.target.value })}
                className={INPUT_CLS}
              >
                <option value="Assembly">Assembly</option>
                <option value="Parliament">Parliament</option>
              </select>
            </Field>
          )}
          {(cfg.extraField === 'code' || cfg.extraField === 'pincode') && (
            <Field label={cfg.extraLabel || 'Code'}>
              <input
                type="text"
                value={form.extra}
                onChange={(e) => setForm({ ...form, extra: e.target.value })}
                className={`${INPUT_CLS} font-mono`}
              />
            </Field>
          )}
          <label className="flex items-center gap-2 text-xs font-medium text-neutral-800">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="accent-[#C4161C]"
            />
            Active in location picker
          </label>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${cfg.singular.toLowerCase()}?`}
        message={`Remove "${deleteTarget?.nameEn || ''}" from ${cfg.title.toLowerCase()}?`}
        confirmLabel="Delete"
        destructive
        loading={saving}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export function LocationsModule({
  mode,
}: {
  mode: 'states' | 'districts' | 'constituencies' | 'mandals-villages';
}) {
  const [tab, setTab] = useState<'mandals' | 'villages'>('mandals');

  if (mode !== 'mandals-villages') {
    return <LocationLevelTable level={mode} />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Mandal and Village Management"
        description="Manage mandal and village records linked to constituencies for hyperlocal Telugu reporting."
        actions={
          <div className="flex items-center gap-1 p-1 bg-neutral-200/70 rounded-md">
            <button
              type="button"
              onClick={() => setTab('mandals')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                tab === 'mandals'
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Mandals
            </button>
            <button
              type="button"
              onClick={() => setTab('villages')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                tab === 'villages'
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Villages
            </button>
          </div>
        }
      />
      <LocationLevelTable level={tab} hideHeader />
    </div>
  );
}
