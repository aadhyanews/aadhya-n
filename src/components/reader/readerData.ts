import {
  collection,
  getDocs,
  limit,
  query,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { COLLECTIONS, GENERATED_ASSETS } from '../../config/schema';
import { db, isFirebasePlaceholder } from '../../lib/firebase';
import { safeUrl, stripHtml } from '../../lib/sanitize';
import { isValidTeluguFontId, type TeluguFontId } from '../../lib/teluguFonts';

export type ReadingMode = 'swipe' | 'feed';
export type TeluguFontSize = 'small' | 'normal' | 'large';
export type ReaderTeluguFontPref = 'auto' | TeluguFontId;
export type ReaderTab = 'home' | 'local' | 'videos' | 'categories' | 'profile';

export interface ReaderArticle {
  id: string;
  title: string;
  shortDescription: string;
  fullContentHtml: string;
  fullPlainText: string;
  teluguFont?: TeluguFontId;
  categoryId: string;
  categoryNameTe: string;
  locationLabel: string;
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
  imageUrls: string[];
  videoUrl: string;
  reporterName: string;
  reporterPhotoUrl: string;
  source: string;
  publishedLabel: string;
  publishedEpochMs: number;
  isBreaking: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  isSponsored: boolean;
  viewCount: number;
  likeCount: number;
}

export interface ReaderCategory {
  id: string;
  nameTe: string;
  nameEn: string;
}

export interface ReaderPrefs {
  darkTheme: boolean;
  readingMode: ReadingMode;
  fontSize: TeluguFontSize;
  fontFamily: ReaderTeluguFontPref;
  language: 'te' | 'en';
  onboardingDone: boolean;
  location: {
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
  };
  notifications: {
    breaking: boolean;
    local: boolean;
    topStories: boolean;
    jobsEducation: boolean;
  };
}

export const DEFAULT_READER_PREFS: ReaderPrefs = {
  darkTheme: false,
  readingMode: 'swipe',
  fontSize: 'normal',
  fontFamily: 'auto',
  language: 'te',
  onboardingDone: false,
  location: {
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
  },
  notifications: {
    breaking: true,
    local: true,
    topStories: false,
    jobsEducation: true,
  },
};

export const FONT_SIZE_OPTIONS: Array<{
  id: TeluguFontSize;
  labelTe: string;
  headlineCls: string;
  bodyCls: string;
}> = [
  {
    id: 'small',
    labelTe: 'చిన్నది',
    headlineCls: 'text-[17px] leading-[1.45]',
    bodyCls: 'text-[13.5px] leading-[1.72]',
  },
  {
    id: 'normal',
    labelTe: 'సాధారణం',
    headlineCls: 'text-[19px] leading-[1.45]',
    bodyCls: 'text-[15px] leading-[1.78]',
  },
  {
    id: 'large',
    labelTe: 'పెద్దది',
    headlineCls: 'text-[22px] leading-[1.45]',
    bodyCls: 'text-[17px] leading-[1.84]',
  },
];

export const DEFAULT_CATEGORIES: ReaderCategory[] = [
  { id: 'latest', nameTe: 'తాజా వార్తలు', nameEn: 'Latest News' },
  { id: 'breaking', nameTe: 'బ్రేకింగ్ న్యూస్', nameEn: 'Breaking News' },
  { id: 'telangana', nameTe: 'తెలంగాణ', nameEn: 'Telangana' },
  { id: 'andhra-pradesh', nameTe: 'ఆంధ్రప్రదేశ్', nameEn: 'Andhra Pradesh' },
  { id: 'politics', nameTe: 'రాజకీయం', nameEn: 'Politics' },
  { id: 'national', nameTe: 'జాతీయ వార్తలు', nameEn: 'National' },
  { id: 'international', nameTe: 'అంతర్జాతీయ వార్తలు', nameEn: 'International' },
  { id: 'local', nameTe: 'స్థానిక వార్తలు', nameEn: 'Local News' },
  { id: 'cinema', nameTe: 'సినిమా', nameEn: 'Cinema' },
  { id: 'sports', nameTe: 'క్రీడలు', nameEn: 'Sports' },
  { id: 'education', nameTe: 'విద్య', nameEn: 'Education' },
  { id: 'jobs', nameTe: 'ఉద్యోగాలు', nameEn: 'Jobs' },
  { id: 'agriculture', nameTe: 'వ్యవసాయం', nameEn: 'Agriculture' },
  { id: 'health', nameTe: 'ఆరోగ్యం', nameEn: 'Health' },
  { id: 'business', nameTe: 'వ్యాపారం', nameEn: 'Business' },
  { id: 'devotional', nameTe: 'ఆధ్యాత్మికం', nameEn: 'Devotional' },
  { id: 'technology', nameTe: 'టెక్నాలజీ', nameEn: 'Technology' },
  { id: 'video-news', nameTe: 'వీడియో వార్తలు', nameEn: 'Video News' },
];

export const ANDROID_ZIP_URL = '/downloads/aadhyanews-android-phase3.zip';
export const ANDROID_ZIP_FILENAME = 'aadhyanews-android-phase3.zip';
export const WEBSITE_HOST = 'aadhyanews.shop';

/**
 * Development-only sample stories displayed ONLY when Firestore returns 0 published
 * articles in development mode (or when the user explicitly toggles sample preview),
 * always accompanied by a visible DEV SAMPLE banner.
 */
export function buildDevSampleArticles(): ReaderArticle[] {
  const now = Date.now();
  return [
    {
      id: 'dev_metro_phase2',
      title: 'హైదరాబాద్ మెట్రో రెండో దశ విస్తరణకు కొత్త కారిడార్ల ప్రతిపాదనలు ఖరారు',
      shortDescription:
        'ఐటీ కారిడార్ నుంచి శంషాబాద్ విమానాశ్రయం వరకు ప్రయాణ సమయాన్ని తగ్గించే దిశగా రాష్ట్ర ప్రభుత్వం డీపీఆర్ సమీక్ష పూర్తి చేసింది. మాదాపూర్, గచ్చిబౌలి, కోకాపేట్ మార్గాల్లో కొత్త స్టేషన్ల అనుసంధానంతో రోజువారీ ప్రయాణికులకు వేగవంతమైన రవాణా సదుపాయం అందనుంది.',
      fullContentHtml:
        '<p>హైదరాబాద్ నగరంలో పెరుగుతున్న ట్రాఫిక్ రద్దీని తగ్గించేందుకు మెట్రో రైలు రెండో దశ విస్తరణ పనులపై ప్రభుత్వం కీలక నిర్ణయాలు తీసుకుంది.</p><p>మాదాపూర్, గచ్చిబౌలి, శంషాబాద్ మార్గాల్లో కొత్త స్టేషన్ల అనుసంధానంతో రోజువారీ ప్రయాణికులకు వేగవంతమైన రవాణా సదుపాయం అందనుంది.</p><p>కేంద్ర ప్రభుత్వ అనుమతులు అందిన వెంటనే టెండర్ల ప్రక్రియ ప్రారంభించి, మొదటి దశలో ప్రధాన రద్దీ మార్గాలను పూర్తి చేయాలని అధికారులు లక్ష్యంగా పెట్టుకున్నారు.</p>',
      fullPlainText:
        'హైదరాబాద్ నగరంలో పెరుగుతున్న ట్రాఫిక్ రద్దీని తగ్గించేందుకు మెట్రో రైలు రెండో దశ విస్తరణ పనులపై ప్రభుత్వం కీలక నిర్ణయాలు తీసుకుంది. మాదాపూర్, గచ్చిబౌలి, శంషాబాద్ మార్గాల్లో కొత్త స్టేషన్ల అనుసంధానంతో రోజువారీ ప్రయాణికులకు వేగవంతమైన రవాణా సదుపాయం అందనుంది.',
      categoryId: 'telangana',
      categoryNameTe: 'తెలంగాణ',
      locationLabel: 'హైదరాబాద్, తెలంగాణ',
      stateId: 'telangana',
      stateName: 'తెలంగాణ',
      districtId: 'hyderabad',
      districtName: 'హైదరాబాద్',
      constituencyId: 'khairatabad',
      constituencyName: 'ఖైరతాబాద్',
      mandalId: 'khairatabad-m',
      mandalName: 'ఖైరతాబాద్',
      villageId: '',
      villageName: '',
      imageUrls: [GENERATED_ASSETS.hyderabad],
      videoUrl: '',
      reporterName: 'రవి కుమార్ రెడ్డి',
      reporterPhotoUrl: '',
      source: 'AADHYA NEWS',
      publishedLabel: '15 ని. క్రితం',
      publishedEpochMs: now - 15 * 60_000,
      isBreaking: true,
      isFeatured: true,
      isTrending: true,
      isSponsored: false,
      viewCount: 14820,
      likeCount: 612,
    },
    {
      id: 'dev_godavari_rabi',
      title: 'గోదావరి డెల్టాలో రబీ సాగునీటి విడుదలపై రైతులకు భారీ ఊరట',
      shortDescription:
        'ప్రధాన పంట కాలువల మరమ్మతులు పూర్తి కావడంతో చివరి ఆయకట్టు వరకు సకాలంలో సాగునీరు అందేలా నీటిపారుదల శాఖ ప్రణాళిక రూపొందించింది. వరి నాట్లు వేసే సమయానికి నీటి కొరత రాకుండా రిజర్వాయర్ స్థాయిలను ప్రతిరోజూ పర్యవేక్షిస్తున్నట్లు అధికారులు తెలిపారు.',
      fullContentHtml:
        '<p>తూర్పు గోదావరి జిల్లా వ్యాప్తంగా ప్రధాన పంట కాలువలకు రబీ సాగునీటి విడుదల ప్రారంభమైంది. రైతు సంఘాల విజ్ఞప్తి మేరకు ప్రత్యేక పర్యవేక్షణ బృందాలను నియమించారు.</p><p>వరి నాట్లు వేసే సమయానికి నీటి కొరత రాకుండా రిజర్వాయర్ స్థాయిలను ప్రతిరోజూ సమీక్షిస్తున్నారు. చివరి ఆయకట్టు రైతులకు ఎలాంటి అంతరాయం కలగకుండా షట్టర్ల నిర్వహణను పకడ్బందీగా చేపడుతున్నట్లు నీటిపారుదల శాఖ స్పష్టం చేసింది.</p>',
      fullPlainText:
        'తూర్పు గోదావరి జిల్లా వ్యాప్తంగా ప్రధాన పంట కాలువలకు రబీ సాగునీటి విడుదల ప్రారంభమైంది. వరి నాట్లు వేసే సమయానికి నీటి కొరత రాకుండా రిజర్వాయర్ స్థాయిలను ప్రతిరోజూ సమీక్షిస్తున్నారు.',
      categoryId: 'agriculture',
      categoryNameTe: 'వ్యవసాయం',
      locationLabel: 'రాజమండ్రి, తూర్పు గోదావరి, ఆంధ్రప్రదేశ్',
      stateId: 'andhra-pradesh',
      stateName: 'ఆంధ్రప్రదేశ్',
      districtId: 'east-godavari',
      districtName: 'తూర్పు గోదావరి',
      constituencyId: 'rajahmundry-city',
      constituencyName: 'రాజమండ్రి సిటీ',
      mandalId: 'rajahmundry-urban',
      mandalName: 'రాజమండ్రి అర్బన్',
      villageId: 'dowleswaram',
      villageName: 'ధవళేశ్వరం',
      imageUrls: [GENERATED_ASSETS.agriculture],
      videoUrl: '',
      reporterName: 'లక్ష్మీ ప్రసన్న',
      reporterPhotoUrl: '',
      source: 'AADHYA NEWS',
      publishedLabel: '45 ని. క్రితం',
      publishedEpochMs: now - 45 * 60_000,
      isBreaking: false,
      isFeatured: true,
      isTrending: true,
      isSponsored: false,
      viewCount: 9340,
      likeCount: 418,
    },
    {
      id: 'dev_budget_review',
      title: 'రాష్ట్ర బడ్జెట్ సమావేశాల షెడ్యూల్‌పై సచివాలయంలో ఉన్నత స్థాయి సమీక్ష',
      shortDescription:
        'సంక్షేమ పథకాలు, విద్య, వైద్యం మరియు గ్రామీణ మౌలిక వసతుల కేటాయింపులపై శాఖల వారీగా ప్రతిపాదనలను సిద్ధం చేయాలని అధికారులకు ఆదేశాలు జారీ అయ్యాయి. రానున్న సమావేశాల్లో ప్రవేశపెట్టాల్సిన ప్రధాన బిల్లులపై మంత్రివర్గ ఉపసంఘం విస్తృతంగా చర్చించింది.',
      fullContentHtml:
        '<p>రానున్న బడ్జెట్ సమావేశాల్లో ప్రవేశపెట్టాల్సిన ప్రధాన బిల్లులపై సచివాలయంలో మంత్రివర్గ ఉపసంఘం చర్చించింది.</p><p>విద్య, వైద్యం, గ్రామీణ రహదారుల అభివృద్ధికి అధిక ప్రాధాన్యం ఇవ్వనున్నట్లు అధికార వర్గాలు వెల్లడించాయి. అన్ని శాఖల కార్యదర్శులు తమ వార్షిక వ్యయ అంచనాలను శుక్రవారం లోగా ఆర్థిక శాఖకు సమర్పించాలని సూచించారు.</p>',
      fullPlainText:
        'రానున్న బడ్జెట్ సమావేశాల్లో ప్రవేశపెట్టాల్సిన ప్రధాన బిల్లులపై సచివాలయంలో మంత్రివర్గ ఉపసంఘం చర్చించింది. విద్య, వైద్యం, గ్రామీణ రహదారుల అభివృద్ధికి అధిక ప్రాధాన్యం ఇవ్వనున్నట్లు అధికార వర్గాలు వెల్లడించాయి.',
      categoryId: 'politics',
      categoryNameTe: 'రాజకీయం',
      locationLabel: 'హైదరాబాద్, తెలంగాణ',
      stateId: 'telangana',
      stateName: 'తెలంగాణ',
      districtId: 'hyderabad',
      districtName: 'హైదరాబాద్',
      constituencyId: 'khairatabad',
      constituencyName: 'ఖైరతాబాద్',
      mandalId: '',
      mandalName: '',
      villageId: '',
      villageName: '',
      imageUrls: [GENERATED_ASSETS.civic],
      videoUrl: '',
      reporterName: 'రవి కుమార్ రెడ్డి',
      reporterPhotoUrl: '',
      source: 'AADHYA NEWS',
      publishedLabel: '2 గం. క్రితం',
      publishedEpochMs: now - 120 * 60_000,
      isBreaking: false,
      isFeatured: false,
      isTrending: true,
      isSponsored: false,
      viewCount: 6210,
      likeCount: 249,
    },
    {
      id: 'dev_digital_workshop',
      title: 'డిజిటల్ జర్నలిజంలో యువ రిపోర్టర్లకు హైదరాబాద్‌లో ప్రత్యేక శిక్షణ శిబిరం',
      shortDescription:
        'మొబైల్ రిపోర్టింగ్, ఫ్యాక్ట్ చెకింగ్, తెలుగు యూనికోడ్ ఎడిటింగ్ మరియు లైవ్ వీడియో ప్రసారాలపై మూడు రోజుల రాష్ట్ర స్థాయి వర్క్‌షాప్ నిర్వహించనున్నారు. జిల్లాల నుంచి వందలాది మంది యువ పాత్రికేయులు ఈ కార్యక్రమంలో పాల్గొననున్నారు.',
      fullContentHtml:
        '<p>ఆధునిక జర్నలిజం నైపుణ్యాలను పెంపొందించేందుకు హైదరాబాద్‌లో మూడు రోజుల రాష్ట్ర స్థాయి శిక్షణ కార్యక్రమం నిర్వహించనున్నారు.</p><p>సోషల్ మీడియాలో వేగంగా వ్యాపించే అసత్య వార్తలను గుర్తించే విధానం, ఖచ్చితమైన తెలుగు వార్తా రచన, మరియు మొబైల్ కెమెరాతో నాణ్యమైన ఫీల్డ్ రిపోర్టింగ్ అందించడంపై సీనియర్ ఎడిటర్లు శిక్షణ ఇవ్వనున్నారు.</p>',
      fullPlainText:
        'ఆధునిక జర్నలిజం నైపుణ్యాలను పెంపొందించేందుకు హైదరాబాద్‌లో మూడు రోజుల రాష్ట్ర స్థాయి శిక్షణ కార్యక్రమం నిర్వహించనున్నారు.',
      categoryId: 'technology',
      categoryNameTe: 'టెక్నాలజీ',
      locationLabel: 'మాదాపూర్, రంగారెడ్డి, తెలంగాణ',
      stateId: 'telangana',
      stateName: 'తెలంగాణ',
      districtId: 'rangareddy',
      districtName: 'రంగారెడ్డి',
      constituencyId: 'serilingampally',
      constituencyName: 'శేరిలింగంపల్లి',
      mandalId: 'madhapur',
      mandalName: 'మాదాపూర్',
      villageId: 'hitec-city',
      villageName: 'హైటెక్ సిటీ',
      imageUrls: [GENERATED_ASSETS.tech],
      videoUrl: '',
      reporterName: 'సురేష్ బాబు',
      reporterPhotoUrl: '',
      source: 'AADHYA NEWS',
      publishedLabel: '4 గం. క్రితం',
      publishedEpochMs: now - 240 * 60_000,
      isBreaking: false,
      isFeatured: false,
      isTrending: false,
      isSponsored: false,
      viewCount: 3190,
      likeCount: 134,
    },
  ];
}

function extractEpochMs(raw: unknown): number | null {
  if (!raw) return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (typeof raw === 'object' && 'toMillis' in raw && typeof (raw as { toMillis: unknown }).toMillis === 'function') {
    return (raw as { toMillis: () => number }).toMillis();
  }
  return null;
}

function formatTeluguRelative(epochMs: number): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - epochMs) / 60_000));
  if (diffMin < 2) return 'ఇప్పుడే';
  if (diffMin < 60) return `${diffMin} ని. క్రితం`;
  if (diffMin < 1440) return `${Math.floor(diffMin / 60)} గం. క్రితం`;
  try {
    return new Intl.DateTimeFormat('te-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(epochMs));
  } catch {
    return new Date(epochMs).toLocaleDateString('en-IN');
  }
}

export function mapDocToArticle(id: string, d: DocumentData): ReaderArticle | null {
  const title = String(d.title || d.headline || '').trim();
  if (!title) return null;

  const shortRaw = String(d.shortDescription || d.shortSummary || '');
  const fullRaw = String(d.fullDescription || d.content || shortRaw);

  const imageUrls: string[] = [];
  const rawList = Array.isArray(d.imageUrls)
    ? d.imageUrls
    : Array.isArray(d.galleryImages)
      ? d.galleryImages
      : [];
  for (const item of rawList) {
    const clean = safeUrl(typeof item === 'string' ? item : '');
    if (clean && !imageUrls.includes(clean)) imageUrls.push(clean);
  }
  const cover = safeUrl(typeof d.coverImage === 'string' ? d.coverImage : '');
  if (cover && !imageUrls.includes(cover)) imageUrls.unshift(cover);

  const epochMs =
    extractEpochMs(d.publishedAt) ??
    extractEpochMs(d.updatedAt) ??
    extractEpochMs(d.createdAt) ??
    Date.now();

  const locParts = [d.mandalName, d.districtName, d.stateName]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim());

  const viewCount = Number(d.viewCount ?? d.viewsCount ?? 0) || 0;
  const fullPlainText = stripHtml(fullRaw);

  return {
    id,
    title,
    shortDescription: stripHtml(shortRaw) || fullPlainText.slice(0, 260),
    fullContentHtml: fullRaw,
    fullPlainText,
    teluguFont: isValidTeluguFontId(d.teluguFont) ? d.teluguFont : undefined,
    categoryId: String(d.categoryId || 'latest').trim() || 'latest',
    categoryNameTe: String(d.categoryName || 'తాజా వార్తలు').trim() || 'తాజా వార్తలు',
    locationLabel: locParts.join(', ') || 'తెలంగాణ',
    stateId: String(d.stateId || '').trim(),
    stateName: String(d.stateName || '').trim(),
    districtId: String(d.districtId || '').trim(),
    districtName: String(d.districtName || '').trim(),
    constituencyId: String(d.constituencyId || '').trim(),
    constituencyName: String(d.constituencyName || '').trim(),
    mandalId: String(d.mandalId || '').trim(),
    mandalName: String(d.mandalName || '').trim(),
    villageId: String(d.villageId || '').trim(),
    villageName: String(d.villageName || '').trim(),
    imageUrls,
    videoUrl: safeUrl(typeof d.videoUrl === 'string' ? d.videoUrl : ''),
    reporterName: String(d.reporterName || 'ఆధ్య న్యూస్ డెస్క్').trim() || 'ఆధ్య న్యూస్ డెస్క్',
    reporterPhotoUrl: safeUrl(typeof d.reporterPhotoUrl === 'string' ? d.reporterPhotoUrl : ''),
    source: String(d.source || 'AADHYA NEWS').trim() || 'AADHYA NEWS',
    publishedLabel: formatTeluguRelative(epochMs),
    publishedEpochMs: epochMs,
    isBreaking: Boolean(d.isBreaking),
    isFeatured: Boolean(d.isFeatured),
    isTrending: viewCount >= 5000,
    isSponsored: Boolean(d.isSponsored),
    viewCount,
    likeCount: Number(d.likeCount ?? 0) || 0,
  };
}

export async function fetchPublishedFeed(limitCount = 30): Promise<{
  articles: ReaderArticle[];
  categories: ReaderCategory[];
  isDevSampleData: boolean;
}> {
  if (isFirebasePlaceholder) {
    return {
      articles: import.meta.env.DEV ? buildDevSampleArticles() : [],
      categories: DEFAULT_CATEGORIES,
      isDevSampleData: import.meta.env.DEV,
    };
  }

  const newsSnap = await getDocs(
    query(collection(db, COLLECTIONS.news), where('status', '==', 'published'), limit(limitCount))
  );
  const articles = newsSnap.docs
    .map((docSnap) => mapDocToArticle(docSnap.id, docSnap.data()))
    .filter((item): item is ReaderArticle => item !== null)
    .sort((a, b) => b.publishedEpochMs - a.publishedEpochMs);

  let categories: ReaderCategory[] = DEFAULT_CATEGORIES;
  try {
    const catSnap = await getDocs(
      query(collection(db, COLLECTIONS.categories), where('isActive', '==', true), limit(50))
    );
    const remoteCats = catSnap.docs
      .sort((a, b) => Number(a.data().sortOrder ?? 999) - Number(b.data().sortOrder ?? 999))
      .map((docSnap) => {
        const data = docSnap.data();
        const nameTe = String(data.nameTe || '').trim();
        const nameEn = String(data.nameEn || '').trim();
        if (!nameTe && !nameEn) return null;
        return {
          id: String(data.slug || docSnap.id).trim() || docSnap.id,
          nameTe: nameTe || nameEn,
          nameEn: nameEn || nameTe,
        };
      })
      .filter((c): c is ReaderCategory => c !== null);

    if (remoteCats.length > 0) {
      const merged: ReaderCategory[] = [];
      if (!remoteCats.some((c) => c.id === 'latest')) {
        merged.push({ id: 'latest', nameTe: 'తాజా వార్తలు', nameEn: 'Latest News' });
      }
      if (!remoteCats.some((c) => c.id === 'breaking')) {
        merged.push({ id: 'breaking', nameTe: 'బ్రేకింగ్ న్యూస్', nameEn: 'Breaking News' });
      }
      merged.push(...remoteCats);
      categories = merged;
    }
  } catch {
    categories = DEFAULT_CATEGORIES;
  }

  if (articles.length === 0 && import.meta.env.DEV) {
    return {
      articles: buildDevSampleArticles(),
      categories,
      isDevSampleData: true,
    };
  }

  return { articles, categories, isDevSampleData: false };
}

const PREFS_KEY = 'aadhya_reader_prefs_v1';
const BOOKMARKS_KEY = 'aadhya_reader_bookmarks_v1';
const LIKES_KEY = 'aadhya_reader_likes_v1';

export function loadReaderPrefs(): ReaderPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_READER_PREFS;
    const parsed = JSON.parse(raw) as Partial<ReaderPrefs>;
    return {
      darkTheme: Boolean(parsed.darkTheme),
      readingMode: parsed.readingMode === 'feed' ? 'feed' : 'swipe',
      fontSize:
        parsed.fontSize === 'small' || parsed.fontSize === 'large' ? parsed.fontSize : 'normal',
      fontFamily: isValidTeluguFontId(parsed.fontFamily) ? parsed.fontFamily : 'auto',
      language: parsed.language === 'en' ? 'en' : 'te',
      onboardingDone: Boolean(parsed.onboardingDone),
      location: {
        ...DEFAULT_READER_PREFS.location,
        ...(parsed.location && typeof parsed.location === 'object' ? parsed.location : {}),
      },
      notifications: {
        ...DEFAULT_READER_PREFS.notifications,
        ...(parsed.notifications && typeof parsed.notifications === 'object'
          ? parsed.notifications
          : {}),
      },
    };
  } catch {
    return DEFAULT_READER_PREFS;
  }
}

export function saveReaderPrefs(prefs: ReaderPrefs): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadIdSet(key: 'bookmarks' | 'likes'): string[] {
  try {
    const raw = window.localStorage.getItem(key === 'bookmarks' ? BOOKMARKS_KEY : LIKES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveIdSet(key: 'bookmarks' | 'likes', ids: string[]): void {
  try {
    window.localStorage.setItem(
      key === 'bookmarks' ? BOOKMARKS_KEY : LIKES_KEY,
      JSON.stringify(ids)
    );
  } catch {
    // Ignore storage quota errors
  }
}
