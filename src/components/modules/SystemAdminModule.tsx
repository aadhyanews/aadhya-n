import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Download, Plus, RefreshCw, Search, Trash2, CheckCircle2, Globe, Play } from 'lucide-react';
import { COLLECTIONS } from '../../config/schema';
import { useAuth } from '../../contexts/AuthContext';
import { useBranding } from '../../contexts/BrandingContext';
import { useToast } from '../../contexts/ToastContext';
import { fetchWordPressPosts, testWordPressConnection } from '../../lib/api';
import { recordAuditLog } from '../../lib/audit';
import {
  db,
  FIREBASE_PROJECT_INFO,
  formatUserFriendlyError,
  handleFirestoreError,
  OperationType,
} from '../../lib/firebase';
import { ALL_PERMISSIONS } from '../../lib/navigation';
import { csvCell, downloadBlob, formatTimestamp, safeUrl, slugify } from '../../lib/sanitize';
import {
  BrandLogoImg,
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
import { PWAInstallButton } from '../ui/PWAInstallButton';
import { BrandingEditorPanel } from './BrandingEditorPanel';
import type {
  AppSettings,
  AuditLog,
  BackupRecord,
  RoleDefinition,
  UserProfile,
  UserRole,
  UserStatus,
  WordPressConfig,
  WordPressPostPreview,
} from '../../types';

// ---------------------------------------------------------------------------
// 25. WordPress API Integration
// ---------------------------------------------------------------------------
export function WordPressModule() {
  const { profile } = useAuth();
  const { notify } = useToast();
  const [configs, setConfigs] = useState<WordPressConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [fetchedPosts, setFetchedPosts] = useState<WordPressPostPreview[]>([]);
  const [activeSource, setActiveSource] = useState<WordPressConfig | null>(null);
  const [importingId, setImportingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WordPressConfig | null>(null);

  const [form, setForm] = useState({
    siteName: '',
    baseUrl: '',
    defaultCategoryName: 'తెలంగాణ',
    defaultStatus: 'draft' as 'draft' | 'pending',
    isActive: true,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, COLLECTIONS.wordpressConfig), limit(50))).catch(
        (err) => handleFirestoreError(err, OperationType.LIST, COLLECTIONS.wordpressConfig)
      );
      setConfigs(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WordPressConfig, 'id'>) })));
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
    if (form.siteName.trim().length < 2 || !safeUrl(form.baseUrl)) {
      notify('error', 'Site name and valid WordPress base URL are required.');
      return;
    }
    setSaving(true);
    try {
      await addDoc(collection(db, COLLECTIONS.wordpressConfig), {
        siteName: form.siteName.trim().slice(0, 120),
        baseUrl: safeUrl(form.baseUrl).replace(/\/$/, '').slice(0, 500),
        defaultCategoryName: form.defaultCategoryName.trim().slice(0, 120),
        defaultStatus: form.defaultStatus,
        isActive: form.isActive,
        lastSyncCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      notify('success', 'WordPress source added.');
      setModalOpen(false);
      setForm({ siteName: '', baseUrl: '', defaultCategoryName: 'తెలంగాణ', defaultStatus: 'draft', isActive: true });
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async (cfg: WordPressConfig) => {
    setTestingId(cfg.id);
    try {
      const res = await testWordPressConnection(cfg.baseUrl);
      notify('success', `Connected to ${res.host} (${res.totalPosts} posts available).`);
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setTestingId(null);
    }
  };

  const handleFetch = async (cfg: WordPressConfig) => {
    setTestingId(cfg.id);
    setActiveSource(cfg);
    try {
      const posts = await fetchWordPressPosts(cfg.baseUrl, 10);
      setFetchedPosts(posts);
      if (posts.length === 0) notify('info', 'No posts returned from WordPress.');
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
      setFetchedPosts([]);
    } finally {
      setTestingId(null);
    }
  };

  const handleImport = async (post: WordPressPostPreview) => {
    if (!profile || !activeSource) return;
    setImportingId(post.id);
    try {
      const ref = await addDoc(collection(db, COLLECTIONS.news), {
        headline: post.title.slice(0, 300),
        shortSummary: post.excerpt.slice(0, 600),
        content: post.content.slice(0, 120000),
        slug: (post.slug || slugify(post.title) || `wp-${post.id}`).slice(0, 200),
        coverImage: safeUrl(post.featuredImage).slice(0, 800),
        galleryImages: [],
        categoryName: activeSource.defaultCategoryName || 'General',
        reporterName: activeSource.siteName,
        authorId: profile.uid,
        status: activeSource.defaultStatus,
        isBreaking: false,
        isFeatured: false,
        isSponsored: false,
        viewsCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, COLLECTIONS.wordpressConfig, activeSource.id), {
        lastSyncAt: new Date().toISOString(),
        lastSyncCount: (activeSource.lastSyncCount || 0) + 1,
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        actor: profile,
        action: 'import_wp',
        module: 'wordpress',
        entityId: ref.id,
        entityTitle: post.title,
        details: `Imported from ${activeSource.siteName}`,
      });
      notify('success', `Imported "${post.title.slice(0, 40)}..." as ${activeSource.defaultStatus}.`);
      setFetchedPosts((prev) => prev.filter((p) => p.id !== post.id));
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setImportingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="WordPress API Integration"
        description="Fetch and import posts from a WordPress REST API source directly into the AADHYA NEWS draft or review queue."
        actions={
          <button type="button" onClick={() => setModalOpen(true)} className={BTN_PRIMARY}>
            <Plus className="w-3.5 h-3.5" />
            Add WordPress Site
          </button>
        }
      />

      <div className="p-4 bg-white border border-neutral-200 rounded-lg text-xs text-neutral-600 leading-relaxed">
        All WordPress requests are proxied and validated on the Node.js server. Never paste WordPress passwords into the browser — for authenticated sites, set{' '}
        <span className="font-mono text-neutral-900">WORDPRESS_API_USER</span>,{' '}
        <span className="font-mono text-neutral-900">WORDPRESS_APP_PASSWORD</span>, and optionally{' '}
        <span className="font-mono text-neutral-900">WORDPRESS_ALLOWED_HOSTS</span> in server environment secrets.
      </div>

      {loading ? (
        <TableSkeleton rows={3} cols={3} />
      ) : configs.length === 0 ? (
        <EmptyState
          title="No WordPress sources connected"
          description="Add a WordPress site URL (e.g. https://news.example.com) to test and import posts."
        />
      ) : (
        <div className="bg-white border border-neutral-200 rounded-lg divide-y divide-neutral-200">
          {configs.map((cfg) => (
            <div key={cfg.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-xs">
                  <StatusText status={cfg.isActive ? 'active' : 'inactive'} />
                  <span className="text-neutral-300">·</span>
                  <span className="text-neutral-500">Default: {cfg.defaultStatus}</span>
                  <span className="text-neutral-300">·</span>
                  <span className="font-mono tabular-nums text-neutral-500">{cfg.lastSyncCount || 0} imported</span>
                </div>
                <p className="text-sm font-semibold text-neutral-900">{cfg.siteName}</p>
                <p className="text-xs font-mono text-neutral-500 truncate">{cfg.baseUrl}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleTest(cfg)}
                  disabled={testingId === cfg.id}
                  className={BTN_SECONDARY}
                >
                  Test
                </button>
                <button
                  type="button"
                  onClick={() => void handleFetch(cfg)}
                  disabled={testingId === cfg.id}
                  className={BTN_PRIMARY}
                >
                  <Globe className="w-3.5 h-3.5" />
                  Fetch Posts
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(cfg)}
                  aria-label="Delete source"
                  className="p-1.5 text-neutral-400 hover:text-[#C4161C]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {fetchedPosts.length > 0 && activeSource && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-neutral-900">
            Fetched from {activeSource.siteName} ({fetchedPosts.length})
          </h2>
          <div className="bg-white border border-neutral-200 rounded-lg divide-y divide-neutral-200">
            {fetchedPosts.map((p) => (
              <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-semibold text-neutral-900 font-telugu">{p.title}</p>
                  <p className="text-xs text-neutral-600 line-clamp-2 font-telugu">{p.excerpt}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleImport(p)}
                  disabled={importingId === p.id}
                  className={BTN_PRIMARY}
                >
                  {importingId === p.id ? 'Importing...' : `Import as ${activeSource.defaultStatus}`}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add WordPress Site"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="button" onClick={() => void handleSave()} disabled={saving} className={BTN_PRIMARY}>Save Source</button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Field label="Site Name" required>
            <input type="text" value={form.siteName} onChange={(e) => setForm({ ...form, siteName: e.target.value })} className={INPUT_CLS} />
          </Field>
          <Field label="WordPress Base URL" required hint="Public HTTPS site exposing /wp-json/wp/v2/posts">
            <input type="url" value={form.baseUrl} onChange={(e) => setForm({ ...form, baseUrl: e.target.value })} placeholder="https://example.com" className={INPUT_CLS} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Default Category">
              <input type="text" value={form.defaultCategoryName} onChange={(e) => setForm({ ...form, defaultCategoryName: e.target.value })} className={`${INPUT_CLS} font-telugu`} />
            </Field>
            <Field label="Import Status">
              <select value={form.defaultStatus} onChange={(e) => setForm({ ...form, defaultStatus: e.target.value as 'draft' | 'pending' })} className={INPUT_CLS}>
                <option value="draft">Draft</option>
                <option value="pending">Pending Review</option>
              </select>
            </Field>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete WordPress source?"
        message={`Remove "${deleteTarget?.siteName || ''}"?`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteDoc(doc(db, COLLECTIONS.wordpressConfig, deleteTarget.id));
          setDeleteTarget(null);
          notify('success', 'Source removed.');
          void load();
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 26. User Management
// ---------------------------------------------------------------------------
export function UserManagementModule() {
  const { profile } = useAuth();
  const { notify } = useToast();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, COLLECTIONS.users), orderBy('updatedAt', 'desc'), limit(150))
      ).catch((err) => handleFirestoreError(err, OperationType.LIST, COLLECTIONS.users));
      setUsers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserProfile, 'id'>) })));
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateAccess = async (target: UserProfile, role: UserRole, status: UserStatus) => {
    if (!profile) return;
    if (target.uid === profile.uid && (role !== 'admin' || status !== 'active')) {
      notify('error', 'You cannot demote or suspend your own active admin account.');
      return;
    }
    try {
      await updateDoc(doc(db, COLLECTIONS.users, target.uid), {
        role,
        status,
        updatedAt: serverTimestamp(),
      });
      const adminRef = doc(db, COLLECTIONS.admins, target.uid);
      if (role === 'admin' && status === 'active') {
        await setDoc(adminRef, {
          uid: target.uid,
          email: target.email,
          displayName: target.displayName,
          addedBy: profile.uid,
          createdAt: serverTimestamp(),
        });
      } else {
        const snap = await getDoc(adminRef);
        if (snap.exists() && target.uid !== profile.uid) {
          await deleteDoc(adminRef);
        }
      }
      await recordAuditLog({
        actor: profile,
        action: 'update_role',
        module: 'users',
        entityId: target.uid,
        entityTitle: target.email,
        details: `Set role=${role}, status=${status}`,
      });
      notify('success', `Updated access for ${target.displayName}.`);
      await load();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    }
  };

  const visible = users.filter((u) =>
    `${u.displayName} ${u.email} ${u.role}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="User Management"
        description="Assign verified staff roles (Admin, Editor, Reporter, Viewer) and activate or suspend dashboard access."
        actions={
          <button type="button" onClick={() => void load()} className={BTN_SECONDARY}>
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        }
      />

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search users by name or email..."
          className={`${INPUT_CLS} pl-9`}
        />
      </div>

      {loading ? (
        <TableSkeleton rows={4} cols={4} />
      ) : (
        <div className="bg-white border border-neutral-200 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-600">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 text-sm">
              {visible.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-medium text-neutral-900">
                    {u.displayName} {u.uid === profile?.uid && <span className="text-xs text-neutral-400">(You)</span>}
                  </td>
                  <td className="px-4 py-3 text-xs text-neutral-600">{u.email}</td>
                  <td className="px-4 py-3">
                    <select
                      value={u.role}
                      disabled={u.uid === profile?.uid}
                      onChange={(e) => void updateAccess(u, e.target.value as UserRole, u.status)}
                      className="px-2.5 py-1 text-xs border border-neutral-300 rounded bg-white disabled:opacity-60"
                    >
                      <option value="admin">admin</option>
                      <option value="editor">editor</option>
                      <option value="reporter">reporter</option>
                      <option value="viewer">viewer</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={u.status}
                      disabled={u.uid === profile?.uid}
                      onChange={(e) => void updateAccess(u, u.role, e.target.value as UserStatus)}
                      className="px-2.5 py-1 text-xs border border-neutral-300 rounded bg-white disabled:opacity-60"
                    >
                      <option value="active">active</option>
                      <option value="pending">pending</option>
                      <option value="suspended">suspended</option>
                    </select>
                  </td>
                  <td className="px-4 py-3 text-xs font-mono tabular-nums text-neutral-500">
                    {formatTimestamp(u.updatedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 27. Role and Permission Management
// ---------------------------------------------------------------------------
export function RolesPermissionsModule() {
  const { profile } = useAuth();
  const { notify } = useToast();
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RoleDefinition | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<RoleDefinition | null>(null);

  const [form, setForm] = useState({
    name: '',
    label: '',
    description: '',
    permissions: [] as string[],
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, COLLECTIONS.roles), limit(50))).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, COLLECTIONS.roles)
      );
      setRoles(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RoleDefinition, 'id'>) })));
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const togglePerm = (key: string) => {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(key)
        ? prev.permissions.filter((p) => p !== key)
        : [...prev.permissions, key],
    }));
  };

  const handleSave = async () => {
    if (!profile) return;
    const cleanName = slugify(form.name || form.label).replace(/-/g, '_');
    if (cleanName.length < 2 || form.label.trim().length < 2) {
      notify('error', 'Role key and display label are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: cleanName.slice(0, 64),
        label: form.label.trim().slice(0, 80),
        description: form.description.trim().slice(0, 300),
        permissions: form.permissions.slice(0, 40),
        isSystem: editing ? editing.isSystem : false,
        updatedAt: serverTimestamp(),
      };
      if (editing) {
        await updateDoc(doc(db, COLLECTIONS.roles, editing.id), {
          name: payload.name,
          label: payload.label,
          description: payload.description,
          permissions: payload.permissions,
          updatedAt: serverTimestamp(),
        });
        notify('success', 'Role updated.');
      } else {
        await addDoc(collection(db, COLLECTIONS.roles), { ...payload, createdAt: serverTimestamp() });
        notify('success', 'Role created.');
      }
      setModalOpen(false);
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
        title="Role and Permission Management"
        description="Define editorial permission matrices enforced alongside Firestore security rules."
        actions={
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setForm({ name: '', label: '', description: '', permissions: ['news.create'] });
              setModalOpen(true);
            }}
            className={BTN_PRIMARY}
          >
            <Plus className="w-3.5 h-3.5" />
            Add Role
          </button>
        }
      />

      {loading ? (
        <TableSkeleton rows={3} cols={3} />
      ) : roles.length === 0 ? (
        <EmptyState
          title="No role definitions saved yet"
          description="Load starter sample data from the Dashboard or create role matrices below."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {roles.map((r) => (
            <div key={r.id} className="bg-white border border-neutral-200 rounded-lg p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-neutral-900">{r.label}</h3>
                  <span className="text-xs font-mono text-neutral-500">{r.name}</span>
                </div>
                <p className="text-xs text-neutral-600 leading-relaxed">{r.description || '—'}</p>
                <p className="text-xs font-semibold text-neutral-800 pt-1 font-mono tabular-nums">
                  {r.permissions.length} permissions enabled
                </p>
                <p className="text-[11px] text-neutral-500 leading-relaxed">
                  {r.permissions.join(' · ') || 'None'}
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-neutral-100">
                <span className="text-[11px] text-neutral-400">
                  {r.isSystem ? 'System role' : 'Custom role'}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(r);
                      setForm({
                        name: r.name,
                        label: r.label,
                        description: r.description || '',
                        permissions: [...r.permissions],
                      });
                      setModalOpen(true);
                    }}
                    className={BTN_SECONDARY}
                  >
                    Edit
                  </button>
                  {!r.isSystem && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(r)}
                      aria-label="Delete role"
                      className="p-1.5 text-neutral-400 hover:text-[#C4161C]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Role Permissions' : 'Create Role'}
        maxWidth="max-w-2xl"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="button" onClick={() => void handleSave()} disabled={saving} className={BTN_PRIMARY}>Save Role</button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Display Label" required>
              <input type="text" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} className={INPUT_CLS} />
            </Field>
            <Field label="Role Key" required>
              <input type="text" value={form.name} disabled={Boolean(editing?.isSystem)} onChange={(e) => setForm({ ...form, name: e.target.value })} className={`${INPUT_CLS} font-mono`} />
            </Field>
          </div>
          <Field label="Description">
            <input type="text" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={INPUT_CLS} />
          </Field>
          <div className="space-y-2">
            <p className="text-xs font-semibold text-neutral-800">Permissions</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto p-1">
              {ALL_PERMISSIONS.map((perm) => (
                <label key={perm.key} className="flex items-start gap-2 text-xs text-neutral-700 p-2 border border-neutral-200 rounded cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.permissions.includes(perm.key)}
                    onChange={() => togglePerm(perm.key)}
                    className="mt-0.5 accent-[#C4161C]"
                  />
                  <span>
                    <span className="font-medium text-neutral-900 block">{perm.label}</span>
                    <span className="font-mono text-[10px] text-neutral-400">{perm.key}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete role?"
        message={`Remove custom role "${deleteTarget?.label || ''}"?`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteDoc(doc(db, COLLECTIONS.roles, deleteTarget.id));
          setDeleteTarget(null);
          notify('success', 'Role deleted.');
          void load();
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 28. App Settings
// ---------------------------------------------------------------------------
export function AppSettingsModule() {
  const { profile } = useAuth();
  const { branding, replayIntro } = useBranding();
  const { notify } = useToast();
  const [activeTab, setActiveTab] = useState<'branding' | 'general'>('branding');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Omit<AppSettings, 'updatedBy' | 'updatedAt'>>({
    appName: 'AADHYA NEWS',
    appNameTe: 'ఆధ్య న్యూస్',
    tagline: 'నిజం నిక్కచ్చిగా — Telugu 24x7 News',
    supportEmail: 'desk@aadhyanews.in',
    supportPhone: '',
    websiteUrl: '',
    breakingTickerEnabled: true,
    citizenSubmissionsEnabled: true,
    reporterRegistrationEnabled: true,
    maintenanceMode: false,
    minAndroidVersion: '1.0.0',
    privacyPolicyUrl: '',
    termsUrl: '',
  });

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const snap = await getDoc(doc(db, COLLECTIONS.settings, 'general'));
        if (snap.exists()) {
          const data = snap.data() as AppSettings;
          setForm({
            appName: data.appName || 'AADHYA NEWS',
            appNameTe: data.appNameTe || '',
            tagline: data.tagline || '',
            supportEmail: data.supportEmail || '',
            supportPhone: data.supportPhone || '',
            websiteUrl: data.websiteUrl || '',
            breakingTickerEnabled: Boolean(data.breakingTickerEnabled),
            citizenSubmissionsEnabled: Boolean(data.citizenSubmissionsEnabled),
            reporterRegistrationEnabled: Boolean(data.reporterRegistrationEnabled),
            maintenanceMode: Boolean(data.maintenanceMode),
            minAndroidVersion: data.minAndroidVersion || '1.0.0',
            privacyPolicyUrl: data.privacyPolicyUrl || '',
            termsUrl: data.termsUrl || '',
          });
        }
      } catch (err) {
        notify('error', formatUserFriendlyError(err));
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [notify]);

  const handleSave = async () => {
    if (!profile || !form.appName.trim()) {
      notify('error', 'App name is required.');
      return;
    }
    setSaving(true);
    try {
      await setDoc(doc(db, COLLECTIONS.settings, 'general'), {
        appName: form.appName.trim().slice(0, 120),
        appNameTe: (form.appNameTe || '').trim().slice(0, 120),
        tagline: (form.tagline || '').trim().slice(0, 200),
        supportEmail: (form.supportEmail || '').trim().slice(0, 200),
        supportPhone: (form.supportPhone || '').trim().slice(0, 40),
        websiteUrl: safeUrl(form.websiteUrl).slice(0, 400),
        breakingTickerEnabled: form.breakingTickerEnabled,
        citizenSubmissionsEnabled: form.citizenSubmissionsEnabled,
        reporterRegistrationEnabled: form.reporterRegistrationEnabled,
        maintenanceMode: form.maintenanceMode,
        minAndroidVersion: (form.minAndroidVersion || '1.0.0').trim().slice(0, 32),
        privacyPolicyUrl: safeUrl(form.privacyPolicyUrl).slice(0, 400),
        termsUrl: safeUrl(form.termsUrl).slice(0, 400),
        updatedBy: profile.uid,
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        actor: profile,
        action: 'update_settings',
        module: 'settings',
        entityId: 'general',
        entityTitle: 'App Settings',
      });
      notify('success', 'App settings saved.');
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="App Settings"
        description="Configure your brand logo, app open intro animation, and global settings read by the Android application."
        actions={
          activeTab === 'general' ? (
            <button type="button" onClick={() => void handleSave()} disabled={saving || loading} className={BTN_PRIMARY}>
              <CheckCircle2 className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          ) : undefined
        }
      />

      <div className="inline-flex items-center gap-1 p-1 bg-neutral-200/70 rounded-md">
        <button
          type="button"
          onClick={() => setActiveTab('branding')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
            activeTab === 'branding'
              ? 'bg-white text-neutral-900 shadow-sm'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          Logo & Intro Animation
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('general')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
            activeTab === 'general'
              ? 'bg-white text-neutral-900 shadow-sm'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          General Settings
        </button>
      </div>

      {activeTab === 'branding' ? (
        <BrandingEditorPanel />
      ) : loading ? (
        <TableSkeleton rows={5} cols={2} />
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-neutral-200 rounded-lg p-5 space-y-4">
          <h2 className="text-sm font-bold text-neutral-900">Branding & Contact</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="App Name" required>
              <input type="text" value={form.appName} onChange={(e) => setForm({ ...form, appName: e.target.value })} className={INPUT_CLS} />
            </Field>
            <Field label="Telugu Name">
              <input type="text" value={form.appNameTe || ''} onChange={(e) => setForm({ ...form, appNameTe: e.target.value })} className={`${INPUT_CLS} font-telugu`} />
            </Field>
          </div>
          <Field label="Tagline">
            <input type="text" value={form.tagline || ''} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className={`${INPUT_CLS} font-telugu`} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Support Email">
              <input type="email" value={form.supportEmail || ''} onChange={(e) => setForm({ ...form, supportEmail: e.target.value })} className={INPUT_CLS} />
            </Field>
            <Field label="Support Phone">
              <input type="tel" value={form.supportPhone || ''} onChange={(e) => setForm({ ...form, supportPhone: e.target.value })} className={INPUT_CLS} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Website URL">
              <input type="url" value={form.websiteUrl || ''} onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })} className={INPUT_CLS} />
            </Field>
            <Field label="Minimum Android Version">
              <input type="text" value={form.minAndroidVersion || ''} onChange={(e) => setForm({ ...form, minAndroidVersion: e.target.value })} className={`${INPUT_CLS} font-mono`} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Privacy Policy URL">
              <input type="url" value={form.privacyPolicyUrl || ''} onChange={(e) => setForm({ ...form, privacyPolicyUrl: e.target.value })} className={INPUT_CLS} />
            </Field>
            <Field label="Terms of Service URL">
              <input type="url" value={form.termsUrl || ''} onChange={(e) => setForm({ ...form, termsUrl: e.target.value })} className={INPUT_CLS} />
            </Field>
          </div>

          <div className="pt-4 border-t border-neutral-200 space-y-3">
            <h2 className="text-sm font-bold text-neutral-900">Mobile Feature Controls</h2>
            {[
              { key: 'breakingTickerEnabled', label: 'Show breaking news ticker on home screen' },
              { key: 'citizenSubmissionsEnabled', label: 'Accept citizen news submissions from app' },
              { key: 'reporterRegistrationEnabled', label: 'Allow new reporter registration requests' },
              { key: 'maintenanceMode', label: 'Enable maintenance mode (pause reader feed)' },
            ].map((item) => (
              <label key={item.key} className="flex items-center gap-2.5 text-sm text-neutral-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form[item.key as keyof typeof form])}
                  onChange={(e) => setForm({ ...form, [item.key]: e.target.checked })}
                  className="accent-[#C4161C]"
                />
                {item.label}
              </label>
            ))}
          </div>
        </div>

        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-neutral-200 rounded-lg p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-neutral-900">Logo & App Open Intro</h2>
            <div className="flex items-center gap-3">
              <BrandLogoImg className="w-12 h-12" />
              <div className="min-w-0">
                <p className="font-semibold text-neutral-900 truncate">
                  {branding.introTitle || 'AADHYA NEWS'}
                </p>
                <p className="text-neutral-500 capitalize">
                  {branding.introEnabled
                    ? `${branding.introStyle} · ${(branding.introDurationMs / 1000).toFixed(1)}s`
                    : 'Intro animation off'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setActiveTab('branding')}
                className={BTN_SECONDARY}
              >
                Edit Logo & Intro
              </button>
              <button
                type="button"
                onClick={() => replayIntro()}
                className={BTN_SECONDARY}
              >
                <Play className="w-3.5 h-3.5" />
                Replay
              </button>
            </div>
          </div>

          <div className="bg-white border border-neutral-200 rounded-lg p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-neutral-900">Install App on Device</h2>
            <p className="text-neutral-500 leading-relaxed">
              Install the AADHYA NEWS admin dashboard as a standalone app on Android, iPhone, or desktop for quick home-screen access.
            </p>
            <PWAInstallButton variant="secondary" label="Install App" />
          </div>

          <div className="bg-white border border-neutral-200 rounded-lg p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-neutral-900">Connected Firebase Backend</h2>
            <div className="space-y-1.5">
              <p className="text-neutral-500">Project ID</p>
              <p className="font-mono text-neutral-900 break-all">{FIREBASE_PROJECT_INFO.projectId}</p>
            </div>
            <div className="space-y-1.5">
              <p className="text-neutral-500">Firestore Database ID</p>
              <p className="font-mono text-neutral-900 break-all">{FIREBASE_PROJECT_INFO.databaseId}</p>
            </div>
            <div className="space-y-1.5">
              <p className="text-neutral-500">Auth Domain</p>
              <p className="font-mono text-neutral-900 break-all">{FIREBASE_PROJECT_INFO.authDomain}</p>
            </div>
            <p className="pt-2 border-t border-neutral-100 text-neutral-500 leading-relaxed">
              To remap collection names to match an existing AADHYA NEWS Android app schema, edit{' '}
              <span className="font-mono text-neutral-800">src/config/schema.ts</span> and update{' '}
              <span className="font-mono text-neutral-800">firestore.rules</span>.
            </p>
          </div>
        </aside>
      </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 29. Audit Logs
// ---------------------------------------------------------------------------
export function AuditLogsModule() {
  const { notify } = useToast();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, COLLECTIONS.auditLogs), orderBy('createdAt', 'desc'), limit(200))
      ).catch((err) => handleFirestoreError(err, OperationType.LIST, COLLECTIONS.auditLogs));
      setLogs(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) })));
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const actions = useMemo(() => Array.from(new Set(logs.map((l) => l.action))), [logs]);

  const visible = useMemo(() => {
    const t = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (actionFilter !== 'all' && l.action !== actionFilter) return false;
      if (!t) return true;
      return `${l.action} ${l.module} ${l.entityTitle} ${l.actorEmail} ${l.details || ''}`
        .toLowerCase()
        .includes(t);
    });
  }, [logs, actionFilter, search]);

  const exportCsv = () => {
    const header = ['Timestamp', 'Action', 'Module', 'Entity ID', 'Title', 'Actor Email', 'Role', 'Details']
      .map(csvCell)
      .join(',');
    const rows = visible.map((l) =>
      [
        formatTimestamp(l.createdAt),
        l.action,
        l.module,
        l.entityId,
        l.entityTitle,
        l.actorEmail,
        l.actorRole,
        l.details || '',
      ]
        .map(csvCell)
        .join(',')
    );
    downloadBlob(`aadhya-audit-logs-${Date.now()}.csv`, [header, ...rows].join('\n'), 'text/csv;charset=utf-8');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit Logs"
        description="Immutable, append-only record of publish, edit, delete, approval, and role changes."
        actions={
          <>
            <button type="button" onClick={() => void load()} className={BTN_SECONDARY}>
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button type="button" onClick={exportCsv} disabled={visible.length === 0} className={BTN_PRIMARY}>
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </>
        }
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by actor, headline, module, or action..."
            className={`${INPUT_CLS} pl-9`}
          />
        </div>
        <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} className={`${INPUT_CLS} sm:w-48`}>
          <option value="all">All actions</option>
          {actions.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <TableSkeleton rows={6} cols={4} />
      ) : visible.length === 0 ? (
        <EmptyState title="No audit logs yet" description="Editorial actions are recorded automatically here and cannot be altered or deleted." />
      ) : (
        <div className="bg-white border border-neutral-200 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-600">
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Module</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 text-xs">
              {visible.map((l) => (
                <tr key={l.id} className="hover:bg-neutral-50">
                  <td className="px-4 py-2.5 font-mono tabular-nums text-neutral-500 whitespace-nowrap">
                    {formatTimestamp(l.createdAt)}
                  </td>
                  <td className="px-4 py-2.5 font-mono font-semibold text-neutral-900">{l.action}</td>
                  <td className="px-4 py-2.5 text-neutral-600">{l.module}</td>
                  <td className="px-4 py-2.5 font-telugu text-neutral-900 max-w-[240px] truncate">{l.entityTitle}</td>
                  <td className="px-4 py-2.5 text-neutral-600">
                    {l.actorEmail} <span className="text-neutral-400">({l.actorRole})</span>
                  </td>
                  <td className="px-4 py-2.5 text-neutral-500 max-w-[220px] truncate">{l.details || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 30. Backup and Export
// ---------------------------------------------------------------------------
const EXPORTABLE_COLLECTIONS = [
  { key: 'news', label: 'News Articles' },
  { key: 'categories', label: 'Categories' },
  { key: 'reporters', label: 'Reporters' },
  { key: 'reporterRequests', label: 'Reporter Requests' },
  { key: 'citizenNews', label: 'Citizen Submissions' },
  { key: 'states', label: 'States' },
  { key: 'districts', label: 'Districts' },
  { key: 'constituencies', label: 'Constituencies' },
  { key: 'mandals', label: 'Mandals' },
  { key: 'villages', label: 'Villages' },
  { key: 'bookmarks', label: 'Bookmarks' },
  { key: 'videos', label: 'Video News' },
  { key: 'liveTv', label: 'Live TV' },
  { key: 'notifications', label: 'Push Notifications' },
  { key: 'advertisements', label: 'Advertisements' },
  { key: 'polls', label: 'Polls' },
  { key: 'media', label: 'Media Library' },
  { key: 'users', label: 'Users' },
  { key: 'roles', label: 'Roles' },
  { key: 'settings', label: 'App Settings' },
] as const;

export function BackupExportModule() {
  const { profile } = useAuth();
  const { notify } = useToast();
  const [selected, setSelected] = useState<string[]>(['news', 'categories', 'reporters', 'settings']);
  const [label, setLabel] = useState(`Backup ${new Date().toISOString().slice(0, 10)}`);
  const [exporting, setExporting] = useState(false);
  const [history, setHistory] = useState<BackupRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, COLLECTIONS.backups), orderBy('createdAt', 'desc'), limit(40))
      ).catch((err) => handleFirestoreError(err, OperationType.LIST, COLLECTIONS.backups));
      setHistory(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BackupRecord, 'id'>) })));
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const toggle = (key: string) => {
    setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const runExport = async (format: 'json' | 'csv') => {
    if (!profile || selected.length === 0) {
      notify('error', 'Select at least one collection to export.');
      return;
    }
    setExporting(true);
    try {
      const dump: Record<string, Array<Record<string, unknown>>> = {};
      let totalRecords = 0;

      for (const key of selected) {
        const colName = COLLECTIONS[key as keyof typeof COLLECTIONS];
        const snap = await getDocs(query(collection(db, colName), limit(500)));
        const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        dump[colName] = rows;
        totalRecords += rows.length;
      }

      if (format === 'json') {
        downloadBlob(
          `aadhya-news-backup-${Date.now()}.json`,
          JSON.stringify(
            {
              exportedAt: new Date().toISOString(),
              projectId: FIREBASE_PROJECT_INFO.projectId,
              databaseId: FIREBASE_PROJECT_INFO.databaseId,
              collections: dump,
            },
            null,
            2
          ),
          'application/json'
        );
      } else {
        const lines: string[] = [
          ['collection', 'documentId', 'headlineOrName', 'status', 'jsonPayload'].map(csvCell).join(','),
        ];
        for (const [colName, rows] of Object.entries(dump)) {
          for (const r of rows) {
            lines.push(
              [
                colName,
                r.id,
                r.headline || r.name || r.nameEn || r.title || r.question || r.email || r.newsId || '',
                r.status ?? '',
                JSON.stringify(r),
              ]
                .map(csvCell)
                .join(',')
            );
          }
        }
        downloadBlob(`aadhya-news-export-${Date.now()}.csv`, lines.join('\n'), 'text/csv;charset=utf-8');
      }

      await addDoc(collection(db, COLLECTIONS.backups), {
        label: (label.trim() || 'Manual Export').slice(0, 160),
        format,
        collectionsCount: selected.length,
        recordsCount: totalRecords,
        createdBy: profile.uid,
        actorEmail: profile.email,
        createdAt: serverTimestamp(),
      });
      await recordAuditLog({
        actor: profile,
        action: 'backup_export',
        module: 'backup-export',
        entityId: `export_${Date.now()}`,
        entityTitle: label || 'Manual Export',
        details: `${format.toUpperCase()} · ${selected.length} collections · ${totalRecords} records`,
      });
      notify('success', `Exported ${totalRecords} records across ${selected.length} collections.`);
      await loadHistory();
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Backup and Export"
        description="Download JSON snapshots or CSV tables of your Firestore collections (up to 500 records per collection)."
      />

      <div className="bg-white border border-neutral-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex-1 max-w-md">
            <Field label="Snapshot Label">
              <input type="text" value={label} onChange={(e) => setLabel(e.target.value)} className={INPUT_CLS} />
            </Field>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelected(EXPORTABLE_COLLECTIONS.map((c) => c.key))}
              className={BTN_SECONDARY}
            >
              Select All
            </button>
            <button type="button" onClick={() => setSelected([])} className={BTN_SECONDARY}>
              Clear
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {EXPORTABLE_COLLECTIONS.map((c) => (
            <label
              key={c.key}
              className="flex items-center gap-2 p-2.5 border border-neutral-200 rounded-md text-xs font-medium text-neutral-800 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={selected.includes(c.key)}
                onChange={() => toggle(c.key)}
                className="accent-[#C4161C]"
              />
              <span className="truncate">{c.label}</span>
            </label>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-neutral-100">
          <button type="button" onClick={() => void runExport('json')} disabled={exporting} className={BTN_PRIMARY}>
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Exporting...' : 'Download JSON Backup'}
          </button>
          <button type="button" onClick={() => void runExport('csv')} disabled={exporting} className={BTN_SECONDARY}>
            <Download className="w-3.5 h-3.5" />
            Download CSV Export
          </button>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-sm font-bold text-neutral-900">Export History</h2>
        {loading ? (
          <TableSkeleton rows={3} cols={4} />
        ) : history.length === 0 ? (
          <EmptyState title="No exports yet" description="Every JSON or CSV backup downloaded by an administrator is logged here." />
        ) : (
          <div className="bg-white border border-neutral-200 rounded-lg divide-y divide-neutral-200 text-xs">
            {history.map((h) => (
              <div key={h.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-neutral-900">{h.label}</p>
                  <p className="text-neutral-500">
                    {h.format.toUpperCase()} · {h.collectionsCount} collections · {h.recordsCount} records · {h.actorEmail}
                  </p>
                </div>
                <span className="font-mono tabular-nums text-neutral-400">
                  {formatTimestamp(h.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
