# AADHYA NEWS — Firestore Security Specification

## 1. Data Invariants

1. **Identity & Privilege Separation**: Role membership is never read from client-supplied claims. Admin privileges derive exclusively from the verified bootstrap admin email (`srisahasramedicals@gmail.com` with `email_verified == true`) or membership in `/admins/{uid}`. Staff roles (`editor`, `reporter`, `viewer`) derive from `/users/{uid}`.
2. **Self-Registration Guard**: Any non-admin creating their own `/users/{uid}` document may only assign `role: 'viewer'` and `status: 'pending'`. Users may never alter their own `role`, `status`, or `uid`.
3. **Editorial Workflow Integrity**:
   - Reporters may create news only with `authorId == request.auth.uid` and `status` in `['draft', 'pending']`, with `viewsCount == 0`.
   - Reporters may edit their own `draft` or `rejected` articles and resubmit them to `pending`, never directly to `published`, `editor_reviewed`, or `scheduled`.
   - Editors may transition `pending` articles to `editor_reviewed` or `rejected` (with `reviewNotes` / `rejectionReason`), never directly to `published`.
   - Admins may approve, publish, schedule, unpublish, reject, toggle breaking/featured/sponsored flags, and delete articles.
4. **PII Isolation**: Collections holding emails or phone numbers (`users`, `reporters`, `reporter_requests`, `citizen_news`, `admins`) never allow blanket signed-in reads. Access is restricted strictly to the record owner or privileged staff (`isAdmin()` / `isEditorOrAdmin()`).
5. **Immutable Audit Trail**: `/audit_logs/{logId}` is strictly append-only (`update` and `delete` always denied). `actorUid` must equal `request.auth.uid`, and `createdAt` must equal `request.time`.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must match `request.time` on creation, and `createdAt` is immutable on update while `updatedAt == request.time`.
7. **Volumetric & Path Hardening**: Every document ID path parameter on single-document operations passes `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `1..128` chars). Every string validates `.size()`. Arrays (`galleryImages`, `permissions`, `options`) are strictly bounded.
8. **Secrets Boundary**: WordPress credentials, FCM keys, and service credentials are never stored in Firestore or exposed to frontend code. `/wordpress_config` stores only non-secret site URLs and sync defaults.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Target | Attack Vector | Expected Result |
|---|--------|---------------|-----------------|
| 1 | `/users/attacker` | Self-registration with `role: "admin", status: "active"` | `PERMISSION_DENIED` |
| 2 | `/users/attacker` | Profile update adding `role: "admin"` alongside `displayName` | `PERMISSION_DENIED` |
| 3 | `/admins/attacker` | Non-admin creating an admin registry record | `PERMISSION_DENIED` |
| 4 | `/users/victim` | Authenticated reporter reading another user's PII doc | `PERMISSION_DENIED` |
| 5 | `/news/article_1` | Reporter creating news with `authorId: "other_uid"` | `PERMISSION_DENIED` |
| 6 | `/news/article_2` | Reporter creating news directly with `status: "published"` | `PERMISSION_DENIED` |
| 7 | `/news/article_3` | Reporter updating own article to `status: "published"` or inflating `viewsCount` | `PERMISSION_DENIED` |
| 8 | `/news/article_4` | Editor bypassing admin approval to set `status: "published"` | `PERMISSION_DENIED` |
| 9 | `/news/article_5` | Shadow field injection (`isVerified: true`) on article create | `PERMISSION_DENIED` |
| 10 | `/audit_logs/log_1` | Admin attempting to `update` or `delete` an immutable audit log | `PERMISSION_DENIED` |
| 11 | `/news/a..150chars` | Oversized / invalid-character document ID poisoning | `PERMISSION_DENIED` |
| 12 | `/news/article_6` | Spoofed client timestamp (`createdAt` != `request.time`) or unverified bootstrap email | `PERMISSION_DENIED` |

## 3. Red Team Audit Matrix

- **Shadow Update Test**: Enforced via `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` + `isValid[Entity](incoming())` on update across all collections.
- **Email Spoofing Test**: `isBootstrapAdmin()` mandates `request.auth.token.email_verified == true`.
- **PII Blanket Test**: `users`, `reporters`, `reporter_requests`, `citizen_news`, and `admins` deny unprivileged reads and lists.
- **Query Trust Test**: Every `allow list` checks `isAdmin()`, `isEditorOrAdmin()`, `existing().authorId == request.auth.uid`, `existing().recipientUid == request.auth.uid`, or explicit published/active state (`existing().status == 'published'`, `existing().isActive == true`).
