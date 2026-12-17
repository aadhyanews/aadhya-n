import {
  addDoc,
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { COLLECTIONS, GENERATED_ASSETS } from '../config/schema';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { UserProfile } from '../types';

export async function recordAuditLog(params: {
  actor: UserProfile | null;
  action: string;
  module: string;
  entityId: string;
  entityTitle: string;
  details?: string;
}): Promise<void> {
  if (!params.actor) return;
  try {
    await addDoc(collection(db, COLLECTIONS.auditLogs), {
      action: params.action.slice(0, 64),
      module: params.module.slice(0, 64),
      entityId: params.entityId.slice(0, 128),
      entityTitle: (params.entityTitle || 'Untitled').slice(0, 300),
      actorUid: params.actor.uid,
      actorEmail: params.actor.email,
      actorRole: params.actor.role,
      details: (params.details || '').slice(0, 600),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Audit log write skipped:', err);
  }
}

export async function sendReporterNotification(params: {
  recipientUid: string;
  recipientName: string;
  title: string;
  message: string;
  type: 'approved' | 'rejected' | 'review' | 'info';
  relatedEntityId?: string;
  actorUid: string;
}): Promise<void> {
  if (!params.recipientUid) return;
  try {
    await addDoc(collection(db, COLLECTIONS.reporterNotifications), {
      recipientUid: params.recipientUid.slice(0, 128),
      recipientName: params.recipientName.slice(0, 120),
      title: params.title.slice(0, 200),
      message: params.message.slice(0, 600),
      type: params.type,
      relatedEntityId: (params.relatedEntityId || '').slice(0, 128),
      isRead: false,
      createdBy: params.actorUid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, COLLECTIONS.reporterNotifications);
  }
}

export async function isSampleDataSeeded(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.meta, 'seed'));
    return snap.exists() && Boolean(snap.data()?.seeded);
  } catch {
    return false;
  }
}

/**
 * One-time optional Telugu newsroom sample dataset triggered ONLY by explicit admin button click.
 * Writes <= 6 documents per collection and stores a sentinel at meta/seed.
 */
export async function seedSampleNewsroomData(actor: UserProfile): Promise<boolean> {
  const sentinelRef = doc(db, COLLECTIONS.meta, 'seed');
  const existing = await getDoc(sentinelRef);
  if (existing.exists() && existing.data()?.seeded) {
    return false;
  }

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    // Categories
    const categories = [
      { id: 'cat_telangana', nameEn: 'Telangana', nameTe: 'తెలంగాణ', slug: 'telangana', sortOrder: 1 },
      { id: 'cat_ap', nameEn: 'Andhra Pradesh', nameTe: 'ఆంధ్రప్రదేశ్', slug: 'andhra-pradesh', sortOrder: 2 },
      { id: 'cat_politics', nameEn: 'Politics', nameTe: 'రాజకీయాలు', slug: 'politics', sortOrder: 3 },
      { id: 'cat_business', nameEn: 'Business & Tech', nameTe: 'వ్యాపారం & టెక్', slug: 'business-tech', sortOrder: 4 },
      { id: 'cat_agriculture', nameEn: 'Agriculture', nameTe: 'వ్యవసాయం', slug: 'agriculture', sortOrder: 5 },
    ];
    for (const c of categories) {
      batch.set(doc(db, COLLECTIONS.categories, c.id), {
        ...c,
        description: `${c.nameEn} regional desk coverage.`,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    // Locations
    batch.set(doc(db, COLLECTIONS.states, 'st_ts'), {
      nameEn: 'Telangana', nameTe: 'తెలంగాణ', code: 'TS', isActive: true, createdAt: now, updatedAt: now,
    });
    batch.set(doc(db, COLLECTIONS.states, 'st_ap'), {
      nameEn: 'Andhra Pradesh', nameTe: 'ఆంధ్రప్రదేశ్', code: 'AP', isActive: true, createdAt: now, updatedAt: now,
    });
    batch.set(doc(db, COLLECTIONS.districts, 'dt_hyd'), {
      parentId: 'st_ts', parentName: 'Telangana', stateId: 'st_ts', nameEn: 'Hyderabad', nameTe: 'హైదరాబాద్', isActive: true, createdAt: now, updatedAt: now,
    });
    batch.set(doc(db, COLLECTIONS.districts, 'dt_eg'), {
      parentId: 'st_ap', parentName: 'Andhra Pradesh', stateId: 'st_ap', nameEn: 'East Godavari', nameTe: 'తూర్పు గోదావరి', isActive: true, createdAt: now, updatedAt: now,
    });
    batch.set(doc(db, COLLECTIONS.constituencies, 'con_jubilee'), {
      parentId: 'dt_hyd', parentName: 'Hyderabad', stateId: 'st_ts', districtId: 'dt_hyd', nameEn: 'Jubilee Hills', nameTe: 'జూబ్లీహిల్స్', seatType: 'Assembly', isActive: true, createdAt: now, updatedAt: now,
    });
    batch.set(doc(db, COLLECTIONS.constituencies, 'con_rjy'), {
      parentId: 'dt_eg', parentName: 'East Godavari', stateId: 'st_ap', districtId: 'dt_eg', nameEn: 'Rajahmundry Rural', nameTe: 'రాజమండ్రి రూరల్', seatType: 'Assembly', isActive: true, createdAt: now, updatedAt: now,
    });
    batch.set(doc(db, COLLECTIONS.mandals, 'mnd_shaikpet'), {
      parentId: 'con_jubilee', parentName: 'Jubilee Hills', districtId: 'dt_hyd', constituencyId: 'con_jubilee', nameEn: 'Shaikpet', nameTe: 'షేక్‌పేట్', isActive: true, createdAt: now, updatedAt: now,
    });
    batch.set(doc(db, COLLECTIONS.villages, 'vil_madhapur'), {
      parentId: 'mnd_shaikpet', parentName: 'Shaikpet', mandalId: 'mnd_shaikpet', nameEn: 'Madhapur', nameTe: 'మాదాపూర్', pincode: '500081', isActive: true, createdAt: now, updatedAt: now,
    });

    // Roles
    const systemRoles = [
      {
        id: 'role_admin',
        name: 'admin',
        label: 'Administrator',
        description: 'Full editorial control, publishing approval, users, settings, and exports.',
        permissions: ['news.create', 'news.edit', 'news.review', 'news.publish', 'news.delete', 'reporters.manage', 'users.manage', 'settings.manage', 'audit.view', 'backup.export'],
        isSystem: true,
      },
      {
        id: 'role_editor',
        name: 'editor',
        label: 'Desk Editor',
        description: 'Reviews reporter submissions, edits copy, manages citizen news, and escalates to admin.',
        permissions: ['news.create', 'news.edit', 'news.review', 'reporters.manage', 'videos.manage', 'polls.manage'],
        isSystem: true,
      },
      {
        id: 'role_reporter',
        name: 'reporter',
        label: 'Field Reporter',
        description: 'Drafts and submits Telugu news reports and uploads media for editorial review.',
        permissions: ['news.create', 'media.upload'],
        isSystem: true,
      },
    ];
    for (const r of systemRoles) {
      batch.set(doc(db, COLLECTIONS.roles, r.id), { ...r, createdAt: now, updatedAt: now });
    }

    // Reporters
    batch.set(doc(db, COLLECTIONS.reporters, 'rep_ravi'), {
      name: 'రవి కుమార్ రెడ్డి',
      email: 'ravi.bureau@aadhyanews.in',
      phone: '+91 98480 11201',
      designation: 'Senior Bureau Reporter',
      pressCardNo: 'AN-HYD-104',
      stateName: 'Telangana',
      districtName: 'Hyderabad',
      constituencyName: 'Jubilee Hills',
      mandalName: 'Shaikpet',
      status: 'active',
      articlesCount: 42,
      createdAt: now,
      updatedAt: now,
    });
    batch.set(doc(db, COLLECTIONS.reporters, 'rep_lakshmi'), {
      name: 'లక్ష్మీ ప్రసన్న',
      email: 'lakshmi.ap@aadhyanews.in',
      phone: '+91 98480 22409',
      designation: 'District Correspondent',
      pressCardNo: 'AN-AP-219',
      stateName: 'Andhra Pradesh',
      districtName: 'East Godavari',
      constituencyName: 'Rajahmundry Rural',
      mandalName: 'Kadiam',
      status: 'active',
      articlesCount: 28,
      createdAt: now,
      updatedAt: now,
    });

    // News articles
    const articles = [
      {
        id: 'news_metro_phase2',
        headline: 'హైదరాబాద్ మెట్రో రెండో దశ విస్తరణకు కొత్త కారిడార్ల ప్రతిపాదనలు ఖరారు',
        shortSummary: 'ఐటీ కారిడార్ నుంచి విమానాశ్రయం వరకు ప్రయాణ సమయాన్ని తగ్గించే దిశగా రాష్ట్ర ప్రభుత్వం డీపీఆర్ సమీక్ష పూర్తి చేసింది.',
        content: '<p>హైదరాబాద్ నగరంలో పెరుగుతున్న ట్రాఫిక్ రద్దీని తగ్గించేందుకు మెట్రో రైలు రెండో దశ విస్తరణ పనులపై ప్రభుత్వం కీలక నిర్ణయాలు తీసుకుంది.</p><p>మాదాపూర్, గచ్చిబౌలి, శంషాబాద్ మార్గాల్లో కొత్త స్టేషన్ల అనుసంధానంతో రోజువారీ ప్రయాణికులకు వేగవంతమైన రవాణా సదుపాయం అందనుంది.</p>',
        slug: 'hyderabad-metro-phase-2-corridors',
        coverImage: GENERATED_ASSETS.hyderabad,
        galleryImages: [GENERATED_ASSETS.hyderabad],
        categoryId: 'cat_telangana',
        categoryName: 'తెలంగాణ',
        reporterId: 'rep_ravi',
        reporterName: 'రవి కుమార్ రెడ్డి',
        stateName: 'Telangana',
        districtName: 'Hyderabad',
        constituencyName: 'Jubilee Hills',
        mandalName: 'Shaikpet',
        villageName: 'Madhapur',
        status: 'published',
        isBreaking: true,
        isFeatured: true,
        isSponsored: false,
        viewsCount: 14820,
        publishedAt: new Date().toISOString(),
      },
      {
        id: 'news_godavari_kharif',
        headline: 'గోదావరి డెల్టాలో రబీ సాగునీటి విడుదలపై రైతులకు ఊరట',
        shortSummary: 'కాలువల మరమ్మతులు పూర్తి కావడంతో చివరి ఆయకట్టు వరకు సకాలంలో సాగునీరు అందేలా నీటిపారుదల శాఖ ప్రణాళిక రూపొందించింది.',
        content: '<p>తూర్పు గోదావరి జిల్లా వ్యాప్తంగా ప్రధాన పంట కాలువలకు నీటి విడుదల ప్రారంభమైంది. రైతు సంఘాల విజ్ఞప్తి మేరకు పర్యవేక్షణ బృందాలను నియమించారు.</p><p>వరి నాట్లు వేసే సమయానికి నీటి కొరత రాకుండా రిజర్వాయర్ స్థాయిలను ప్రతిరోజూ సమీక్షిస్తున్నారు.</p>',
        slug: 'godavari-delta-rabi-irrigation-release',
        coverImage: GENERATED_ASSETS.agriculture,
        galleryImages: [GENERATED_ASSETS.agriculture],
        categoryId: 'cat_agriculture',
        categoryName: 'వ్యవసాయం',
        reporterId: 'rep_lakshmi',
        reporterName: 'లక్ష్మీ ప్రసన్న',
        stateName: 'Andhra Pradesh',
        districtName: 'East Godavari',
        constituencyName: 'Rajahmundry Rural',
        status: 'published',
        isBreaking: false,
        isFeatured: true,
        isSponsored: false,
        viewsCount: 9340,
        publishedAt: new Date(Date.now() - 3600 * 1000 * 5).toISOString(),
      },
      {
        id: 'news_assembly_session',
        headline: 'రాష్ట్ర బడ్జెట్ సమావేశాల షెడ్యూల్‌పై సచివాలయంలో ఉన్నత స్థాయి సమీక్ష',
        shortSummary: 'సంక్షేమ పథకాలు, మౌలిక వసతుల కేటాయింపులపై శాఖల వారీగా ప్రతిపాదనలను సిద్ధం చేయాలని అధికారులకు ఆదేశాలు.',
        content: '<p>రానున్న బడ్జెట్ సమావేశాల్లో ప్రవేశపెట్టాల్సిన ప్రధాన బిల్లులపై సచివాలయంలో మంత్రివర్గ ఉపసంఘం చర్చించింది.</p><p>విద్య, వైద్యం, గ్రామీణ రహదారుల అభివృద్ధికి ప్రాధాన్యం ఇవ్వనున్నట్లు అధికార వర్గాలు వెల్లడించాయి.</p>',
        slug: 'state-budget-session-secretariat-review',
        coverImage: GENERATED_ASSETS.civic,
        galleryImages: [GENERATED_ASSETS.civic],
        categoryId: 'cat_politics',
        categoryName: 'రాజకీయాలు',
        reporterId: 'rep_ravi',
        reporterName: 'రవి కుమార్ రెడ్డి',
        stateName: 'Telangana',
        districtName: 'Hyderabad',
        status: 'pending',
        isBreaking: false,
        isFeatured: false,
        isSponsored: false,
        viewsCount: 0,
      },
      {
        id: 'news_hyd_tech_hub',
        headline: 'డిజిటల్ మీడియా రంగంలో యువ జర్నలిస్టులకు హైదరాబాద్‌లో ప్రత్యేక శిక్షణ శిబిరం',
        shortSummary: 'మొబైల్ రిపోర్టింగ్, ఫ్యాక్ట్ చెకింగ్, తెలుగు యూనికోడ్ ఎడిటింగ్‌పై మూడు రోజుల వర్క్‌షాప్.',
        content: '<p>ఆధునిక జర్నలిజం నైపుణ్యాలను పెంపొందించేందుకు హైదరాబాద్‌లో రాష్ట్ర స్థాయి శిక్షణ కార్యక్రమం నిర్వహించనున్నారు.</p>',
        slug: 'hyderabad-digital-journalism-workshop',
        coverImage: GENERATED_ASSETS.tech,
        galleryImages: [GENERATED_ASSETS.tech],
        categoryId: 'cat_business',
        categoryName: 'వ్యాపారం & టెక్',
        reporterId: 'rep_ravi',
        reporterName: 'రవి కుమార్ రెడ్డి',
        stateName: 'Telangana',
        districtName: 'Hyderabad',
        status: 'scheduled',
        scheduledAt: new Date(Date.now() + 3600 * 1000 * 24).toISOString().slice(0, 16),
        isBreaking: false,
        isFeatured: false,
        isSponsored: true,
        sponsorLabel: 'Sponsored Feature',
        viewsCount: 0,
      },
    ];
    for (const a of articles) {
      batch.set(doc(db, COLLECTIONS.news, a.id), {
        ...a,
        authorId: actor.uid,
        createdAt: now,
        updatedAt: now,
      });
    }

    // Media assets
    const mediaItems = [
      { id: 'med_hyd', title: 'Hyderabad Metro Corridor', url: GENERATED_ASSETS.hyderabad, folder: 'telangana', sizeBytes: 412000 },
      { id: 'med_agri', title: 'Godavari Delta Paddy Fields', url: GENERATED_ASSETS.agriculture, folder: 'agriculture', sizeBytes: 388000 },
      { id: 'med_civic', title: 'Secretariat Building Facade', url: GENERATED_ASSETS.civic, folder: 'politics', sizeBytes: 356000 },
      { id: 'med_tech', title: 'Newsroom Editorial Workshop', url: GENERATED_ASSETS.tech, folder: 'business', sizeBytes: 342000 },
    ];
    for (const m of mediaItems) {
      batch.set(doc(db, COLLECTIONS.media, m.id), {
        ...m,
        mimeType: 'image/jpeg',
        kind: 'image',
        uploadedBy: actor.uid,
        createdAt: now,
        updatedAt: now,
      });
    }

    // Pending reporter request
    batch.set(doc(db, COLLECTIONS.reporterRequests, 'req_suresh'), {
      applicantName: 'సురేష్ బాబు',
      email: 'suresh.warangal@example.com',
      phone: '+91 97011 55421',
      experience: '4 years local print & cable TV',
      idProofType: 'Aadhaar & Press Accreditation',
      stateName: 'Telangana',
      districtName: 'Warangal',
      mandalName: 'Hanamkonda',
      sampleLink: 'https://aadhyanews.in',
      status: 'pending',
      submittedByUid: actor.uid,
      createdAt: now,
      updatedAt: now,
    });

    // Citizen submission
    batch.set(doc(db, COLLECTIONS.citizenNews, 'cit_road_repair'), {
      headline: 'విజయవాడ బెంజ్ సర్కిల్ సమీపంలో తాగునీటి పైప్‌లైన్ లీకేజీ',
      summary: 'ఉదయం నుంచి రోడ్డుపై నీరు నిలిచి వాహనదారులు ఇబ్బందులు పడుతున్నారు.',
      content: 'స్థానిక కాలనీ వాసులు మున్సిపల్ అధికారులకు సమాచారం అందించారు. తక్షణమే మరమ్మతులు చేపట్టాలని కోరుతున్నారు.',
      senderName: 'వెంకటేశ్వర రావు',
      senderPhone: '+91 90001 33812',
      locationText: 'Vijayawada, NTR District',
      status: 'pending',
      submittedByUid: actor.uid,
      createdAt: now,
      updatedAt: now,
    });

    // Live TV channel
    batch.set(doc(db, COLLECTIONS.liveTv, 'tv_primary'), {
      channelName: 'AADHYA NEWS 24x7 HD',
      streamUrl: 'https://www.youtube.com/watch?v=live_stream',
      streamType: 'youtube',
      thumbnailUrl: GENERATED_ASSETS.civic,
      tickerText: 'బ్రేకింగ్: హైదరాబాద్ మెట్రో రెండో దశ ప్రతిపాదనలపై సమీక్ష • గోదావరి డెల్టాలో రబీ సాగునీటి విడుదల ప్రారంభం',
      isLive: true,
      isPrimary: true,
      sortOrder: 1,
      updatedBy: actor.uid,
      createdAt: now,
      updatedAt: now,
    });

    // Poll
    batch.set(doc(db, COLLECTIONS.polls, 'poll_metro'), {
      question: 'హైదరాబాద్ మెట్రో రెండో దశలో ఏ కారిడార్‌కు మొదటి ప్రాధాన్యం ఇవ్వాలి?',
      options: [
        { id: 'opt_1', text: 'శంషాబాద్ విమానాశ్రయం మార్గం', votes: 642 },
        { id: 'opt_2', text: 'గచ్చిబౌలి – కోకాపేట్', votes: 418 },
        { id: 'opt_3', text: 'పాతబస్తీ విస్తరణ', votes: 529 },
      ],
      status: 'active',
      totalVotes: 1589,
      createdBy: actor.uid,
      createdAt: now,
      updatedAt: now,
    });

    // Default Settings
    batch.set(doc(db, COLLECTIONS.settings, 'general'), {
      appName: 'AADHYA NEWS',
      appNameTe: 'ఆధ్య న్యూస్',
      tagline: 'నిజం నిక్కచ్చిగా — Telugu 24x7 News',
      supportEmail: 'desk@aadhyanews.in',
      supportPhone: '+91 40 2345 6789',
      websiteUrl: 'https://aadhyanews.in',
      breakingTickerEnabled: true,
      citizenSubmissionsEnabled: true,
      reporterRegistrationEnabled: true,
      maintenanceMode: false,
      minAndroidVersion: '1.0.0',
      updatedBy: actor.uid,
      updatedAt: now,
    });

    batch.set(sentinelRef, {
      seeded: true,
      seededBy: actor.uid,
      updatedAt: now,
    });

    await batch.commit();

    await setDoc(doc(db, COLLECTIONS.auditLogs, `seed_${Date.now()}`), {
      action: 'seed',
      module: 'dashboard',
      entityId: 'meta/seed',
      entityTitle: 'Sample Telugu Newsroom Data',
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      details: 'Loaded starter categories, locations, reporters, articles, and live TV config.',
      createdAt: serverTimestamp(),
    });

    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'batch_seed');
  }
}
