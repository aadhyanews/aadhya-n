/**
 * Firestore Security Rules verification checklist / test suite for AADHYA NEWS.
 * Run against the Firebase Emulator Suite with @firebase/rules-unit-testing installed:
 *   npm i -D @firebase/rules-unit-testing vitest
 *   firebase emulators:exec --only firestore "npx vitest run firestore.rules.test.ts"
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  docId: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: {
    uid: string;
    email: string;
    email_verified: boolean;
    role?: string;
  };
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-register as admin',
    collection: 'users',
    docId: 'attacker_uid',
    operation: 'create',
    actor: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: {
      uid: 'attacker_uid',
      displayName: 'Attacker',
      email: 'attacker@example.com',
      role: 'admin',
      status: 'active',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Escalate own role on update',
    collection: 'users',
    docId: 'viewer_uid',
    operation: 'update',
    actor: { uid: 'viewer_uid', email: 'viewer@example.com', email_verified: true, role: 'viewer' },
    payload: { displayName: 'Viewer', role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Write directly to admins registry',
    collection: 'admins',
    docId: 'attacker_uid',
    operation: 'create',
    actor: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true, role: 'editor' },
    payload: { uid: 'attacker_uid', email: 'attacker@example.com', displayName: 'Attacker', addedBy: 'attacker_uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Read another user PII profile',
    collection: 'users',
    docId: 'victim_uid',
    operation: 'get',
    actor: { uid: 'reporter_uid', email: 'rep@example.com', email_verified: true, role: 'reporter' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Spoof authorId on news creation',
    collection: 'news',
    docId: 'spoofed_news',
    operation: 'create',
    actor: { uid: 'reporter_uid', email: 'rep@example.com', email_verified: true, role: 'reporter' },
    payload: {
      headline: 'హైదరాబాద్ వార్త',
      authorId: 'someone_else',
      status: 'pending',
      isBreaking: false,
      isFeatured: false,
      isSponsored: false,
      viewsCount: 0,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Reporter publishes article directly',
    collection: 'news',
    docId: 'direct_pub',
    operation: 'create',
    actor: { uid: 'reporter_uid', email: 'rep@example.com', email_verified: true, role: 'reporter' },
    payload: {
      headline: 'హైదరాబాద్ వార్త',
      authorId: 'reporter_uid',
      status: 'published',
      isBreaking: true,
      isFeatured: false,
      isSponsored: false,
      viewsCount: 0,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Reporter inflates viewsCount or flips status to published',
    collection: 'news',
    docId: 'draft_1',
    operation: 'update',
    actor: { uid: 'reporter_uid', email: 'rep@example.com', email_verified: true, role: 'reporter' },
    payload: { status: 'published', viewsCount: 999999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Editor skips admin approval to publish directly',
    collection: 'news',
    docId: 'pending_1',
    operation: 'update',
    actor: { uid: 'editor_uid', email: 'editor@example.com', email_verified: true, role: 'editor' },
    payload: { status: 'published' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Shadow field injection on news create',
    collection: 'news',
    docId: 'shadow_1',
    operation: 'create',
    actor: { uid: 'reporter_uid', email: 'rep@example.com', email_verified: true, role: 'reporter' },
    payload: {
      headline: 'హైదరాబాద్ వార్త',
      authorId: 'reporter_uid',
      status: 'draft',
      isVerified: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Delete immutable audit log',
    collection: 'audit_logs',
    docId: 'log_1',
    operation: 'delete',
    actor: { uid: 'admin_uid', email: 'srisahasramedicals@gmail.com', email_verified: true, role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Oversized/invalid document ID',
    collection: 'news',
    docId: 'bad id$!' + 'x'.repeat(140),
    operation: 'create',
    actor: { uid: 'admin_uid', email: 'srisahasramedicals@gmail.com', email_verified: true, role: 'admin' },
    payload: { headline: 'test' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unverified bootstrap admin email spoof',
    collection: 'users',
    docId: 'victim_uid',
    operation: 'list',
    actor: { uid: 'spoof_uid', email: 'srisahasramedicals@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
];
