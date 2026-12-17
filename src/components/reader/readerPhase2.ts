import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { COLLECTIONS } from '../../config/schema';
import { db, isFirebasePlaceholder } from '../../lib/firebase';
import { safeUrl } from '../../lib/sanitize';
import { mapDocToArticle, type ReaderArticle } from './readerData';

export type LocationLevel = 'states' | 'districts' | 'constituencies' | 'mandals' | 'villages';
export type AppLanguage = 'te' | 'en';

export interface LocationNode {
  id: string;
  level: LocationLevel;
  nameEn: string;
  nameTe: string;
  parentId: string;
  stateId?: string;
  districtId?: string;
  constituencyId?: string;
  mandalId?: string;
}

export interface SelectedLocation {
  stateId: string;
  stateName: string;
  districtId: string;
  districtName: string;
  constituencyId: string;
  constituencyName: string;
  mandalId: string;
  mandalName: string;
  villageId: string;
  villageName: string;
}

export interface NotificationPrefs {
  breaking: boolean;
  local: boolean;
  topStories: boolean;
  jobsEducation: boolean;
}

export interface CloudBookmark {
  docId: string;
  newsId: string;
  headline: string;
  coverImage: string;
  categoryName: string;
  createdAtMs: number;
}

export const EMPTY_LOCATION: SelectedLocation = {
  stateId: '',
  stateName: '',
  districtId: '',
  districtName: '',
  constituencyId: '',
  constituencyName: '',
  mandalId: '',
  mandalName: '',
  villageId: '',
  villageName: '',
};

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  breaking: true,
  local: true,
  topStories: false,
  jobsEducation: true,
};

export const LOCATION_LEVEL_META: Array<{
  level: LocationLevel;
  labelTe: string;
  labelEn: string;
  idKey: keyof SelectedLocation;
  nameKey: keyof SelectedLocation;
  parentLevel?: LocationLevel;
  parentIdKey?: keyof SelectedLocation;
}> = [
  {
    level: 'states',
    labelTe: 'రాష్ట్రం',
    labelEn: 'State',
    idKey: 'stateId',
    nameKey: 'stateName',
  },
  {
    level: 'districts',
    labelTe: 'జిల్లా',
    labelEn: 'District',
    idKey: 'districtId',
    nameKey: 'districtName',
    parentLevel: 'states',
    parentIdKey: 'stateId',
  },
  {
    level: 'constituencies',
    labelTe: 'నియోజకవర్గం',
    labelEn: 'Constituency',
    idKey: 'constituencyId',
    nameKey: 'constituencyName',
    parentLevel: 'districts',
    parentIdKey: 'districtId',
  },
  {
    level: 'mandals',
    labelTe: 'మండలం',
    labelEn: 'Mandal',
    idKey: 'mandalId',
    nameKey: 'mandalName',
    parentLevel: 'constituencies',
    parentIdKey: 'constituencyId',
  },
  {
    level: 'villages',
    labelTe: 'గ్రామం / పట్టణం',
    labelEn: 'Village / Town',
    idKey: 'villageId',
    nameKey: 'villageName',
    parentLevel: 'mandals',
    parentIdKey: 'mandalId',
  },
];

export function formatLocationLabel(loc: SelectedLocation, fallback = 'తెలంగాణ · ఆంధ్రప్రదేశ్'): string {
  const parts = [
    loc.villageName,
    loc.mandalName,
    loc.constituencyName,
    loc.districtName,
    loc.stateName,
  ].filter((v) => v.trim().length > 0);
  if (parts.length === 0) return fallback;
  return parts.slice(0, 3).join(', ');
}

export function formatLocationBreadcrumb(loc: SelectedLocation): string {
  const parts = [
    loc.stateName,
    loc.districtName,
    loc.constituencyName,
    loc.mandalName,
    loc.villageName,
  ].filter((v) => v.trim().length > 0);
  return parts.join(' › ');
}

export function getDeepestLocationLevel(loc: SelectedLocation): LocationLevel | 'all' {
  if (loc.villageId || loc.villageName) return 'villages';
  if (loc.mandalId || loc.mandalName) return 'mandals';
  if (loc.constituencyId || loc.constituencyName) return 'constituencies';
  if (loc.districtId || loc.districtName) return 'districts';
  if (loc.stateId || loc.stateName) return 'states';
  return 'all';
}

export function nodeDisplayName(node: LocationNode, lang: AppLanguage = 'te'): string {
  if (lang === 'en') return node.nameEn || node.nameTe;
  return node.nameTe || node.nameEn;
}

/**
 * Built-in Telangana & Andhra Pradesh geographic reference used only when
 * Firestore's `states` collection has no active records yet. Automatically
 * replaced by live Admin Desk records as soon as active states exist.
 */
export const REFERENCE_LOCATIONS: Record<LocationLevel, LocationNode[]> = {
  states: [
    { id: 'telangana', level: 'states', nameEn: 'Telangana', nameTe: 'తెలంగాణ', parentId: '' },
    { id: 'andhra-pradesh', level: 'states', nameEn: 'Andhra Pradesh', nameTe: 'ఆంధ్రప్రదేశ్', parentId: '' },
  ],
  districts: [
    { id: 'hyderabad', level: 'districts', nameEn: 'Hyderabad', nameTe: 'హైదరాబాద్', parentId: 'telangana', stateId: 'telangana' },
    { id: 'rangareddy', level: 'districts', nameEn: 'Rangareddy', nameTe: 'రంగారెడ్డి', parentId: 'telangana', stateId: 'telangana' },
    { id: 'warangal', level: 'districts', nameEn: 'Warangal', nameTe: 'వరంగల్', parentId: 'telangana', stateId: 'telangana' },
    { id: 'karimnagar', level: 'districts', nameEn: 'Karimnagar', nameTe: 'కరీంనగర్', parentId: 'telangana', stateId: 'telangana' },
    { id: 'khammam', level: 'districts', nameEn: 'Khammam', nameTe: 'ఖమ్మం', parentId: 'telangana', stateId: 'telangana' },
    { id: 'nizamabad', level: 'districts', nameEn: 'Nizamabad', nameTe: 'నిజామాబాద్', parentId: 'telangana', stateId: 'telangana' },
    { id: 'nalgonda', level: 'districts', nameEn: 'Nalgonda', nameTe: 'నల్గొండ', parentId: 'telangana', stateId: 'telangana' },
    { id: 'visakhapatnam', level: 'districts', nameEn: 'Visakhapatnam', nameTe: 'విశాఖపట్నం', parentId: 'andhra-pradesh', stateId: 'andhra-pradesh' },
    { id: 'ntr-vijayawada', level: 'districts', nameEn: 'NTR (Vijayawada)', nameTe: 'ఎన్టీఆర్ (విజయవాడ)', parentId: 'andhra-pradesh', stateId: 'andhra-pradesh' },
    { id: 'east-godavari', level: 'districts', nameEn: 'East Godavari', nameTe: 'తూర్పు గోదావరి', parentId: 'andhra-pradesh', stateId: 'andhra-pradesh' },
    { id: 'guntur', level: 'districts', nameEn: 'Guntur', nameTe: 'గుంటూరు', parentId: 'andhra-pradesh', stateId: 'andhra-pradesh' },
    { id: 'tirupati', level: 'districts', nameEn: 'Tirupati', nameTe: 'తిరుపతి', parentId: 'andhra-pradesh', stateId: 'andhra-pradesh' },
    { id: 'kurnool', level: 'districts', nameEn: 'Kurnool', nameTe: 'కర్నూలు', parentId: 'andhra-pradesh', stateId: 'andhra-pradesh' },
  ],
  constituencies: [
    { id: 'serilingampally', level: 'constituencies', nameEn: 'Serilingampally', nameTe: 'శేరిలింగంపల్లి', parentId: 'rangareddy', districtId: 'rangareddy', stateId: 'telangana' },
    { id: 'jubilee-hills', level: 'constituencies', nameEn: 'Jubilee Hills', nameTe: 'జూబ్లీహిల్స్', parentId: 'hyderabad', districtId: 'hyderabad', stateId: 'telangana' },
    { id: 'khairatabad', level: 'constituencies', nameEn: 'Khairatabad', nameTe: 'ఖైరతాబాద్', parentId: 'hyderabad', districtId: 'hyderabad', stateId: 'telangana' },
    { id: 'secunderabad', level: 'constituencies', nameEn: 'Secunderabad', nameTe: 'సికింద్రాబాద్', parentId: 'hyderabad', districtId: 'hyderabad', stateId: 'telangana' },
    { id: 'warangal-east', level: 'constituencies', nameEn: 'Warangal East', nameTe: 'వరంగల్ తూర్పు', parentId: 'warangal', districtId: 'warangal', stateId: 'telangana' },
    { id: 'rajahmundry-city', level: 'constituencies', nameEn: 'Rajahmundry City', nameTe: 'రాజమండ్రి సిటీ', parentId: 'east-godavari', districtId: 'east-godavari', stateId: 'andhra-pradesh' },
    { id: 'visakhapatnam-east', level: 'constituencies', nameEn: 'Visakhapatnam East', nameTe: 'విశాఖపట్నం తూర్పు', parentId: 'visakhapatnam', districtId: 'visakhapatnam', stateId: 'andhra-pradesh' },
    { id: 'vijayawada-central', level: 'constituencies', nameEn: 'Vijayawada Central', nameTe: 'విజయవాడ సెంట్రల్', parentId: 'ntr-vijayawada', districtId: 'ntr-vijayawada', stateId: 'andhra-pradesh' },
    { id: 'guntur-west', level: 'constituencies', nameEn: 'Guntur West', nameTe: 'గుంటూరు పశ్చిమ', parentId: 'guntur', districtId: 'guntur', stateId: 'andhra-pradesh' },
  ],
  mandals: [
    { id: 'madhapur', level: 'mandals', nameEn: 'Serilingampally / Madhapur', nameTe: 'మాదాపూర్', parentId: 'serilingampally', constituencyId: 'serilingampally', districtId: 'rangareddy' },
    { id: 'shaikpet', level: 'mandals', nameEn: 'Shaikpet', nameTe: 'షేక్‌పేట్', parentId: 'jubilee-hills', constituencyId: 'jubilee-hills', districtId: 'hyderabad' },
    { id: 'khairatabad-m', level: 'mandals', nameEn: 'Khairatabad', nameTe: 'ఖైరతాబాద్', parentId: 'khairatabad', constituencyId: 'khairatabad', districtId: 'hyderabad' },
    { id: 'rajahmundry-urban', level: 'mandals', nameEn: 'Rajahmundry Urban', nameTe: 'రాజమండ్రి అర్బన్', parentId: 'rajahmundry-city', constituencyId: 'rajahmundry-city', districtId: 'east-godavari' },
    { id: 'kadiam', level: 'mandals', nameEn: 'Kadiam', nameTe: 'కడియం', parentId: 'rajahmundry-city', constituencyId: 'rajahmundry-city', districtId: 'east-godavari' },
    { id: 'vijayawada-urban', level: 'mandals', nameEn: 'Vijayawada Urban', nameTe: 'విజయవాడ అర్బన్', parentId: 'vijayawada-central', constituencyId: 'vijayawada-central', districtId: 'ntr-vijayawada' },
  ],
  villages: [
    { id: 'hitec-city', level: 'villages', nameEn: 'HITEC City', nameTe: 'హైటెక్ సిటీ', parentId: 'madhapur', mandalId: 'madhapur' },
    { id: 'gachibowli', level: 'villages', nameEn: 'Gachibowli', nameTe: 'గచ్చిబౌలి', parentId: 'madhapur', mandalId: 'madhapur' },
    { id: 'dowleswaram', level: 'villages', nameEn: 'Dowleswaram', nameTe: 'ధవళేశ్వరం', parentId: 'rajahmundry-urban', mandalId: 'rajahmundry-urban' },
    { id: 'kadiam-v', level: 'villages', nameEn: 'Kadiam', nameTe: 'కడియం', parentId: 'kadiam', mandalId: 'kadiam' },
  ],
};

function mapLocationDoc(id: string, level: LocationLevel, d: DocumentData): LocationNode | null {
  const nameEn = String(d.nameEn || '').trim();
  const nameTe = String(d.nameTe || '').trim();
  if (!nameEn && !nameTe) return null;
  return {
    id,
    level,
    nameEn: nameEn || nameTe,
    nameTe: nameTe || nameEn,
    parentId: String(d.parentId || '').trim(),
    stateId: typeof d.stateId === 'string' ? d.stateId : undefined,
    districtId: typeof d.districtId === 'string' ? d.districtId : undefined,
    constituencyId: typeof d.constituencyId === 'string' ? d.constituencyId : undefined,
    mandalId: typeof d.mandalId === 'string' ? d.mandalId : undefined,
  };
}

export interface LocationDirectory {
  states: LocationNode[];
  districts: LocationNode[];
  constituencies: LocationNode[];
  mandals: LocationNode[];
  villages: LocationNode[];
  isReferenceFallback: boolean;
}

export async function fetchLocationDirectory(): Promise<LocationDirectory> {
  if (isFirebasePlaceholder) {
    return { ...REFERENCE_LOCATIONS, isReferenceFallback: true };
  }

  try {
    const [stSnap, dtSnap, cnSnap, mnSnap, vlSnap] = await Promise.all([
      getDocs(query(collection(db, COLLECTIONS.states), where('isActive', '==', true), limit(60))),
      getDocs(query(collection(db, COLLECTIONS.districts), where('isActive', '==', true), limit(250))),
      getDocs(query(collection(db, COLLECTIONS.constituencies), where('isActive', '==', true), limit(450))),
      getDocs(query(collection(db, COLLECTIONS.mandals), where('isActive', '==', true), limit(600))),
      getDocs(query(collection(db, COLLECTIONS.villages), where('isActive', '==', true), limit(600))),
    ]);

    const sortNodes = (list: LocationNode[]) =>
      list.sort((a, b) => a.nameEn.localeCompare(b.nameEn));

    const states = sortNodes(
      stSnap.docs.map((d) => mapLocationDoc(d.id, 'states', d.data())).filter((x): x is LocationNode => x !== null)
    );

    if (states.length === 0) {
      return { ...REFERENCE_LOCATIONS, isReferenceFallback: true };
    }

    return {
      states,
      districts: sortNodes(
        dtSnap.docs.map((d) => mapLocationDoc(d.id, 'districts', d.data())).filter((x): x is LocationNode => x !== null)
      ),
      constituencies: sortNodes(
        cnSnap.docs.map((d) => mapLocationDoc(d.id, 'constituencies', d.data())).filter((x): x is LocationNode => x !== null)
      ),
      mandals: sortNodes(
        mnSnap.docs.map((d) => mapLocationDoc(d.id, 'mandals', d.data())).filter((x): x is LocationNode => x !== null)
      ),
      villages: sortNodes(
        vlSnap.docs.map((d) => mapLocationDoc(d.id, 'villages', d.data())).filter((x): x is LocationNode => x !== null)
      ),
      isReferenceFallback: false,
    };
  } catch {
    return { ...REFERENCE_LOCATIONS, isReferenceFallback: true };
  }
}

export function getChildLocations(
  dir: LocationDirectory,
  level: LocationLevel,
  parentId: string
): LocationNode[] {
  if (level === 'states') return dir.states;
  if (!parentId) return [];
  return dir[level].filter((node) => {
    if (node.parentId === parentId) return true;
    if (level === 'districts' && node.stateId === parentId) return true;
    if (level === 'constituencies' && node.districtId === parentId) return true;
    if (level === 'mandals' && node.constituencyId === parentId) return true;
    if (level === 'villages' && node.mandalId === parentId) return true;
    return false;
  });
}

function norm(v?: string): string {
  return (v || '').trim().toLowerCase();
}

export function articleMatchesLocation(
  article: ReaderArticle,
  loc: SelectedLocation,
  scope: LocationLevel | 'all'
): boolean {
  if (scope === 'all') return true;
  const hay = norm(article.locationLabel);

  const matchPair = (
    targetId: string,
    targetName: string,
    artId: string,
    artName: string,
    altAliases: string[] = []
  ): boolean => {
    const tid = norm(targetId);
    const tname = norm(targetName);
    if (!tid && !tname) return true;
    if (tid && norm(artId) === tid) return true;
    if (tname && norm(artName) === tname) return true;
    if (tname && (norm(artName).includes(tname) || hay.includes(tname))) return true;
    for (const alias of altAliases) {
      const a = norm(alias);
      if (a && (norm(artName).includes(a) || hay.includes(a) || norm(artId) === a)) return true;
    }
    return false;
  };

  if (scope === 'villages') {
    return matchPair(loc.villageId, loc.villageName, article.villageId, article.villageName);
  }
  if (scope === 'mandals') {
    return matchPair(loc.mandalId, loc.mandalName, article.mandalId, article.mandalName);
  }
  if (scope === 'constituencies') {
    return matchPair(
      loc.constituencyId,
      loc.constituencyName,
      article.constituencyId,
      article.constituencyName
    );
  }
  if (scope === 'districts') {
    return matchPair(loc.districtId, loc.districtName, article.districtId, article.districtName);
  }
  return matchPair(loc.stateId, loc.stateName, article.stateId, article.stateName, [
    article.categoryId === loc.stateId ? loc.stateId : '',
    article.categoryNameTe === loc.stateName ? loc.stateName : '',
  ]);
}

// ------------------------------------------------------------------
// Firestore Cloud Bookmarks (matches firestore.rules isValidBookmark)
// ------------------------------------------------------------------

export function buildBookmarkDocId(uid: string, newsId: string): string {
  const cleanUid = uid.replace(/[^a-zA-Z0-9_-]/g, '');
  const cleanNews = newsId.replace(/[^a-zA-Z0-9_-]/g, '');
  return `${cleanUid}_${cleanNews}`.slice(0, 128);
}

export function isSyncableArticleId(newsId: string): boolean {
  return (
    Boolean(newsId) &&
    !newsId.startsWith('dev_') &&
    /^[a-zA-Z0-9_-]{1,128}$/.test(newsId)
  );
}

export async function fetchUserBookmarks(uid: string): Promise<CloudBookmark[]> {
  if (isFirebasePlaceholder || !uid) return [];
  const snap = await getDocs(
    query(collection(db, COLLECTIONS.bookmarks), where('userId', '==', uid), limit(100))
  );
  return snap.docs
    .map((d) => {
      const data = d.data();
      const createdRaw = data.createdAt;
      const createdAtMs =
        createdRaw && typeof createdRaw.toMillis === 'function' ? createdRaw.toMillis() : 0;
      return {
        docId: d.id,
        newsId: String(data.newsId || ''),
        headline: String(data.headline || ''),
        coverImage: safeUrl(typeof data.coverImage === 'string' ? data.coverImage : ''),
        categoryName: String(data.categoryName || ''),
        createdAtMs,
      };
    })
    .filter((b) => b.newsId.length > 0)
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export async function addCloudBookmark(uid: string, article: ReaderArticle): Promise<CloudBookmark | null> {
  if (isFirebasePlaceholder || !uid || !isSyncableArticleId(article.id)) return null;
  const docId = buildBookmarkDocId(uid, article.id);
  const ref = doc(db, COLLECTIONS.bookmarks, docId);
  const existing = await getDoc(ref);
  if (!existing.exists()) {
    await setDoc(ref, {
      userId: uid,
      newsId: article.id.slice(0, 128),
      headline: article.title.slice(0, 300),
      coverImage: (article.imageUrls[0] || '').slice(0, 800),
      categoryName: article.categoryNameTe.slice(0, 120),
      createdAt: serverTimestamp(),
    });
  }
  return {
    docId,
    newsId: article.id,
    headline: article.title,
    coverImage: article.imageUrls[0] || '',
    categoryName: article.categoryNameTe,
    createdAtMs: Date.now(),
  };
}

export async function removeCloudBookmark(uid: string, newsId: string, knownDocId?: string): Promise<void> {
  if (isFirebasePlaceholder || !uid || !newsId) return;
  const docId = knownDocId || buildBookmarkDocId(uid, newsId);
  await deleteDoc(doc(db, COLLECTIONS.bookmarks, docId));
}

export async function fetchArticleById(newsId: string): Promise<ReaderArticle | null> {
  if (isFirebasePlaceholder || !isSyncableArticleId(newsId)) return null;
  const snap = await getDoc(doc(db, COLLECTIONS.news, newsId));
  if (!snap.exists()) return null;
  return mapDocToArticle(snap.id, snap.data());
}
