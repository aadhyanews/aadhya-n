import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Quote,
  Heading2,
  Heading3,
  Link2,
  Upload,
  Plus,
  Trash2,
  Smartphone,
  Languages,
  Save,
  Send,
  CheckCircle2,
  CalendarClock,
  ArrowLeft,
  ArrowRight,
  Image as ImageIcon,
  ImagePlus,
  Crop,
  Type,
  EyeOff,
} from 'lucide-react';
import { COLLECTIONS, SCHEMA_LIMITS } from '../../config/schema';
import { useAuth } from '../../contexts/AuthContext';
import { useBranding } from '../../contexts/BrandingContext';
import { useToast } from '../../contexts/ToastContext';
import { uploadMediaFile } from '../../lib/api';
import { recordAuditLog, sendReporterNotification } from '../../lib/audit';
import { db, formatUserFriendlyError, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  IMAGE_FILE_ACCEPT,
  uploadAndRegisterImage,
  uploadCroppedAndRegisterImage,
} from '../../lib/mediaUpload';
import { safeUrl, sanitizeHtml, slugify } from '../../lib/sanitize';
import { TELUGU_QUICK_CHIPS, transliterateSentence } from '../../lib/telugu';
import {
  getTeluguFont,
  normalizeTeluguFontId,
  TELUGU_FONTS,
  type TeluguFontId,
} from '../../lib/teluguFonts';
import {
  BrandMark,
  BTN_GHOST,
  BTN_PRIMARY,
  BTN_SECONDARY,
  Field,
  INPUT_CLS,
  Modal,
  PageHeader,
  SafeImage,
  StatusText,
} from '../ui/Primitives';
import { ImageCropperModal } from '../ui/ImageCropperModal';
import type {
  Category,
  LocationNode,
  MediaAsset,
  NewsArticle,
  NewsStatus,
  Reporter,
} from '../../types';

export function NewsEditorModule({
  editingArticle,
  prefillData,
  onSaved,
  onCancel,
}: {
  editingArticle: NewsArticle | null;
  prefillData?: Partial<NewsArticle> | null;
  onSaved: (articleId: string, status: NewsStatus) => void;
  onCancel: () => void;
}) {
  const { profile, role, isAdmin, isEditorOrAdmin } = useAuth();
  const { branding } = useBranding();
  const { notify } = useToast();

  const [headline, setHeadline] = useState('');
  const [slug, setSlug] = useState('');
  const [shortSummary, setShortSummary] = useState('');
  const [content, setContent] = useState('');
  const [teluguFont, setTeluguFont] = useState<TeluguFontId>(() =>
    normalizeTeluguFontId(branding.teluguFont)
  );
  const [coverImage, setCoverImage] = useState('');
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [galleryUrlInput, setGalleryUrlInput] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [reporterId, setReporterId] = useState('');
  const [reporterName, setReporterName] = useState('');

  const [stateId, setStateId] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [constituencyId, setConstituencyId] = useState('');
  const [mandalId, setMandalId] = useState('');
  const [villageId, setVillageId] = useState('');

  const [isBreaking, setIsBreaking] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isSponsored, setIsSponsored] = useState(false);
  const [sponsorLabel, setSponsorLabel] = useState('Sponsored');
  const [scheduledAt, setScheduledAt] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');

  const [categories, setCategories] = useState<Category[]>([]);
  const [reporters, setReporters] = useState<Reporter[]>([]);
  const [states, setStates] = useState<LocationNode[]>([]);
  const [districts, setDistricts] = useState<LocationNode[]>([]);
  const [constituencies, setConstituencies] = useState<LocationNode[]>([]);
  const [mandals, setMandals] = useState<LocationNode[]>([]);
  const [villages, setVillages] = useState<LocationNode[]>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);

  const [showPreview, setShowPreview] = useState(true);
  const [phoneticInput, setPhoneticInput] = useState('');
  const [showTeluguHelper, setShowTeluguHelper] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [coverDragActive, setCoverDragActive] = useState(false);
  const [galleryDragActive, setGalleryDragActive] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [cropFile, setCropFile] = useState<File | null>(null);
  const [cropTarget, setCropTarget] = useState<'cover' | 'gallery'>('cover');
  const [mediaPickerOpen, setMediaPickerOpen] = useState<'cover' | 'gallery' | null>(null);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');

  const editorRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const inlineImageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const loadRefs = async () => {
      try {
        const fetchAll = async <T,>(colName: string) => {
          const snap = await getDocs(query(collection(db, colName), limit(150)));
          return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) })) as T[];
        };
        const [cats, sts, dts, cons, mnds, vils, meds] = await Promise.all([
          fetchAll<Category>(COLLECTIONS.categories),
          fetchAll<LocationNode>(COLLECTIONS.states),
          fetchAll<LocationNode>(COLLECTIONS.districts),
          fetchAll<LocationNode>(COLLECTIONS.constituencies),
          fetchAll<LocationNode>(COLLECTIONS.mandals),
          fetchAll<LocationNode>(COLLECTIONS.villages),
          fetchAll<MediaAsset>(COLLECTIONS.media),
        ]);
        setCategories(cats.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)));
        setStates(sts);
        setDistricts(dts);
        setConstituencies(cons);
        setMandals(mnds);
        setVillages(vils);
        setMediaAssets(meds);

        if (isEditorOrAdmin) {
          const reps = await fetchAll<Reporter>(COLLECTIONS.reporters);
          setReporters(reps.filter((r) => r.status === 'active'));
        }
      } catch {
        // Non-blocking reference lookup
      }
    };
    void loadRefs();
  }, [isEditorOrAdmin]);

  useEffect(() => {
    const src = editingArticle || prefillData;
    setHeadline(src?.headline || '');
    setSlug(src?.slug || '');
    setShortSummary(src?.shortSummary || '');
    const initialHtml = sanitizeHtml(src?.content || '');
    setContent(initialHtml);
    setTeluguFont(normalizeTeluguFontId(src?.teluguFont ?? branding.teluguFont));
    if (editorRef.current) {
      editorRef.current.innerHTML = initialHtml;
    }
    setCoverImage(src?.coverImage || '');
    setGalleryImages(Array.isArray(src?.galleryImages) ? src.galleryImages : []);
    setVideoUrl(src?.videoUrl || '');
    setCategoryId(src?.categoryId || '');
    setCategoryName(src?.categoryName || '');
    setReporterId(src?.reporterId || '');
    setReporterName(src?.reporterName || profile?.displayName || '');
    setStateId(src?.stateId || '');
    setDistrictId(src?.districtId || '');
    setConstituencyId(src?.constituencyId || '');
    setMandalId(src?.mandalId || '');
    setVillageId(src?.villageId || '');
    setIsBreaking(Boolean(src?.isBreaking));
    setIsFeatured(Boolean(src?.isFeatured));
    setIsSponsored(Boolean(src?.isSponsored));
    setSponsorLabel(src?.sponsorLabel || 'Sponsored');
    setScheduledAt(src?.scheduledAt || '');
    setReviewNotes(src?.reviewNotes || '');
    setErrors({});
  }, [editingArticle, prefillData, profile?.displayName, branding.teluguFont]);

  const filteredDistricts = useMemo(
    () => (stateId ? districts.filter((d) => d.stateId === stateId || d.parentId === stateId) : districts),
    [districts, stateId]
  );
  const filteredConstituencies = useMemo(
    () =>
      districtId
        ? constituencies.filter((c) => c.districtId === districtId || c.parentId === districtId)
        : constituencies,
    [constituencies, districtId]
  );
  const filteredMandals = useMemo(
    () =>
      constituencyId
        ? mandals.filter((m) => m.constituencyId === constituencyId || m.parentId === constituencyId)
        : districtId
          ? mandals.filter((m) => m.districtId === districtId)
          : mandals,
    [mandals, constituencyId, districtId]
  );
  const filteredVillages = useMemo(
    () => (mandalId ? villages.filter((v) => v.mandalId === mandalId || v.parentId === mandalId) : villages),
    [villages, mandalId]
  );

  const execFormat = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    setContent(sanitizeHtml(editorRef.current?.innerHTML || ''));
  };

  const openLinkDialog = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
    setLinkUrl('');
    setLinkModalOpen(true);
  };

  const applyLink = () => {
    const valid = safeUrl(linkUrl);
    if (!valid) {
      notify('error', 'Enter a valid http:// or https:// URL.');
      return;
    }
    editorRef.current?.focus();
    const sel = window.getSelection();
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
    document.execCommand('createLink', false, valid);
    setContent(sanitizeHtml(editorRef.current?.innerHTML || ''));
    setLinkModalOpen(false);
  };

  const insertIntoBody = (text: string) => {
    editorRef.current?.focus();
    document.execCommand('insertText', false, `${text} `);
    setContent(sanitizeHtml(editorRef.current?.innerHTML || ''));
  };

  const applySelectionFont = (fontId: TeluguFontId) => {
    const editor = editorRef.current;
    if (!editor) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed || !editor.contains(sel.anchorNode)) {
      notify('info', 'Select text inside the article body first to change its Telugu font.');
      return;
    }
    const font = getTeluguFont(fontId);
    const range = sel.getRangeAt(0);
    const span = document.createElement('span');
    span.className = font.cssClass;
    span.appendChild(range.extractContents());
    range.insertNode(span);
    range.selectNodeContents(span);
    sel.removeAllRanges();
    sel.addRange(range);
    setContent(sanitizeHtml(editor.innerHTML));
  };

  const handleDirectCoverUpload = async (file: File) => {
    setUploading(true);
    setUploadStatus('Uploading cover image...');
    try {
      const res = await uploadAndRegisterImage({ file, folder: 'articles', profile });
      setCoverImage(res.url);
      if (res.asset) setMediaAssets((prev) => [res.asset!, ...prev]);
      notify('success', 'Cover image uploaded.');
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setUploading(false);
      setUploadStatus('');
    }
  };

  const handleDirectGalleryUpload = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    const remaining = SCHEMA_LIMITS.galleryMax - galleryImages.length;
    if (remaining <= 0) {
      notify('error', `Maximum ${SCHEMA_LIMITS.galleryMax} gallery images allowed.`);
      return;
    }
    const queue = files.slice(0, remaining);
    if (files.length > remaining) {
      notify('info', `Uploading first ${remaining} image(s) to stay within the ${SCHEMA_LIMITS.galleryMax}-image limit.`);
    }
    setUploading(true);
    const uploadedUrls: string[] = [];
    const uploadedAssets: MediaAsset[] = [];
    let failedCount = 0;
    try {
      for (let i = 0; i < queue.length; i += 1) {
        setUploadStatus(`Uploading image ${i + 1} of ${queue.length}...`);
        try {
          const res = await uploadAndRegisterImage({ file: queue[i], folder: 'articles', profile });
          uploadedUrls.push(res.url);
          if (res.asset) uploadedAssets.push(res.asset);
        } catch {
          failedCount += 1;
        }
      }
      if (uploadedUrls.length > 0) {
        setGalleryImages((prev) => [...prev, ...uploadedUrls].slice(0, SCHEMA_LIMITS.galleryMax));
      }
      if (uploadedAssets.length > 0) {
        setMediaAssets((prev) => [...uploadedAssets.reverse(), ...prev]);
      }
      if (uploadedUrls.length > 0 && failedCount === 0) {
        notify('success', `${uploadedUrls.length} gallery image${uploadedUrls.length > 1 ? 's' : ''} uploaded.`);
      } else if (uploadedUrls.length > 0) {
        notify('info', `Uploaded ${uploadedUrls.length} image(s); ${failedCount} could not be uploaded.`);
      } else {
        notify('error', 'None of the selected images could be uploaded. Check format and 8 MB limit.');
      }
    } finally {
      setUploading(false);
      setUploadStatus('');
    }
  };

  const openInlineImagePicker = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    } else {
      savedRangeRef.current = null;
    }
    inlineImageInputRef.current?.click();
  };

  const handleInlineImageUpload = async (file: File) => {
    setUploading(true);
    setUploadStatus('Inserting image...');
    try {
      const res = await uploadAndRegisterImage({ file, folder: 'articles', profile });
      if (res.asset) setMediaAssets((prev) => [res.asset!, ...prev]);
      const safeSrc = safeUrl(res.url);
      const editor = editorRef.current;
      if (editor && safeSrc) {
        editor.focus();
        const p = document.createElement('p');
        const img = document.createElement('img');
        img.src = safeSrc;
        img.alt = file.name.replace(/\.[^.]+$/, '').slice(0, 120) || 'News image';
        p.appendChild(img);
        const sel = window.getSelection();
        if (sel && savedRangeRef.current && editor.contains(savedRangeRef.current.startContainer)) {
          const range = savedRangeRef.current;
          range.deleteContents();
          range.insertNode(p);
          range.setStartAfter(p);
          range.collapse(true);
          sel.removeAllRanges();
          sel.addRange(range);
        } else {
          editor.appendChild(p);
        }
        setContent(sanitizeHtml(editor.innerHTML));
      }
      notify('success', 'Image inserted into article body.');
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setUploading(false);
      setUploadStatus('');
    }
  };

  const handleFileSelect = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'cover' | 'gallery' | 'video'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (target === 'video') {
      if (!file.type.startsWith('video/')) {
        notify('error', 'Please select an MP4 or WebM video file.');
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        notify('error', 'Direct video upload supports up to 8 MB. For larger videos, paste a YouTube or HLS stream URL.');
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
          setVideoUrl(res.url);
          if (profile) {
            await addDoc(collection(db, COLLECTIONS.media), {
              title: file.name.slice(0, 180),
              url: res.url,
              mimeType: res.mimeType,
              kind: 'video',
              sizeBytes: res.sizeBytes,
              folder: 'videos',
              uploadedBy: profile.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          notify('success', 'Video uploaded and attached.');
        } catch (err) {
          notify('error', formatUserFriendlyError(err));
        } finally {
          setUploading(false);
        }
      };
      reader.readAsDataURL(file);
      return;
    }

    if (!file.type.startsWith('image/')) {
      notify('error', 'Please select a JPG, PNG, or WebP image file.');
      return;
    }
    setCropTarget(target);
    setCropFile(file);
  };

  const handleCroppedUpload = async (dataUrl: string, filename: string) => {
    setCropFile(null);
    setUploading(true);
    setUploadStatus('Uploading cropped image...');
    try {
      const res = await uploadCroppedAndRegisterImage({
        dataUrl,
        filename,
        folder: 'articles',
        profile,
      });
      if (cropTarget === 'cover') {
        setCoverImage(res.url);
      } else {
        setGalleryImages((prev) =>
          prev.length < SCHEMA_LIMITS.galleryMax ? [...prev, res.url] : prev
        );
      }
      if (res.asset) {
        setMediaAssets((prev) => [res.asset!, ...prev]);
      }
      notify('success', 'Cropped image uploaded successfully.');
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setUploading(false);
      setUploadStatus('');
    }
  };

  const addGalleryUrl = () => {
    const valid = safeUrl(galleryUrlInput);
    if (!valid) {
      notify('error', 'Enter a valid image URL.');
      return;
    }
    if (galleryImages.length >= SCHEMA_LIMITS.galleryMax) {
      notify('error', `Maximum ${SCHEMA_LIMITS.galleryMax} gallery images allowed.`);
      return;
    }
    setGalleryImages((prev) => [...prev, valid]);
    setGalleryUrlInput('');
  };

  const moveGallery = (index: number, dir: -1 | 1) => {
    const next = index + dir;
    if (next < 0 || next >= galleryImages.length) return;
    setGalleryImages((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[next];
      copy[next] = temp;
      return copy;
    });
  };

  const validate = (targetStatus: NewsStatus): boolean => {
    const next: Record<string, string> = {};
    if (headline.trim().length < 3) {
      next.headline = 'Headline must be at least 3 characters.';
    }
    if (!categoryName.trim()) {
      next.category = 'Select or enter a category.';
    }
    if (!reporterName.trim()) {
      next.reporter = 'Reporter name is required.';
    }
    if (targetStatus === 'scheduled' && !scheduledAt) {
      next.scheduledAt = 'Select a future date and time to schedule publishing.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async (targetStatus: NewsStatus) => {
    if (!profile) return;
    if (!validate(targetStatus)) {
      notify('error', 'Please complete the required fields highlighted below.');
      return;
    }

    setSaving(true);
    try {
      const cleanBody = sanitizeHtml(editorRef.current?.innerHTML || content);
      const selectedState = states.find((s) => s.id === stateId);
      const selectedDistrict = districts.find((d) => d.id === districtId);
      const selectedConstituency = constituencies.find((c) => c.id === constituencyId);
      const selectedMandal = mandals.find((m) => m.id === mandalId);
      const selectedVillage = villages.find((v) => v.id === villageId);

      const finalSlug = (slug.trim() || slugify(headline) || `news-${Date.now()}`).slice(0, 200);
      const baseFields = {
        headline: headline.trim().slice(0, SCHEMA_LIMITS.headlineMax),
        shortSummary: shortSummary.trim().slice(0, SCHEMA_LIMITS.shortSummaryMax),
        content: cleanBody.slice(0, SCHEMA_LIMITS.contentMax),
        teluguFont,
        slug: finalSlug,
        coverImage: safeUrl(coverImage).slice(0, SCHEMA_LIMITS.urlMax),
        galleryImages: galleryImages
          .map((u) => safeUrl(u))
          .filter(Boolean)
          .slice(0, SCHEMA_LIMITS.galleryMax),
        videoUrl: safeUrl(videoUrl).slice(0, SCHEMA_LIMITS.urlMax),
        categoryId,
        categoryName: categoryName.trim().slice(0, 120),
        stateId,
        stateName: selectedState?.nameEn || editingArticle?.stateName || '',
        districtId,
        districtName: selectedDistrict?.nameEn || editingArticle?.districtName || '',
        constituencyId,
        constituencyName: selectedConstituency?.nameEn || editingArticle?.constituencyName || '',
        mandalId,
        mandalName: selectedMandal?.nameEn || editingArticle?.mandalName || '',
        villageId,
        villageName: selectedVillage?.nameEn || editingArticle?.villageName || '',
        status: targetStatus,
        updatedAt: serverTimestamp(),
      };

      if (editingArticle) {
        const ref = doc(db, COLLECTIONS.news, editingArticle.id);
        const updatePayload: Record<string, unknown> = { ...baseFields };
        if (isEditorOrAdmin) {
          updatePayload.reporterId = reporterId;
          updatePayload.reporterName = reporterName.trim().slice(0, 120);
          updatePayload.reviewNotes = reviewNotes.trim().slice(0, 500);
          updatePayload.isSponsored = isSponsored;
          updatePayload.sponsorLabel = sponsorLabel.trim().slice(0, 120);
        }
        if (isAdmin) {
          updatePayload.isBreaking = isBreaking;
          updatePayload.isFeatured = isFeatured;
          updatePayload.scheduledAt = targetStatus === 'scheduled' ? scheduledAt : '';
          if (targetStatus === 'published' && !editingArticle.publishedAt) {
            updatePayload.publishedAt = new Date().toISOString();
          }
        }
        await updateDoc(ref, updatePayload).catch((err) =>
          handleFirestoreError(err, OperationType.UPDATE, `${COLLECTIONS.news}/${editingArticle.id}`)
        );
        await recordAuditLog({
          actor: profile,
          action: targetStatus === 'published' ? 'publish' : targetStatus === 'unpublished' ? 'unpublish' : 'edit',
          module: 'news',
          entityId: editingArticle.id,
          entityTitle: baseFields.headline,
          details: `Status changed to ${targetStatus}`,
        });
        if (
          isEditorOrAdmin &&
          editingArticle.authorId &&
          editingArticle.authorId !== profile.uid &&
          (targetStatus === 'published' || targetStatus === 'editor_reviewed')
        ) {
          await sendReporterNotification({
            recipientUid: editingArticle.authorId,
            recipientName: editingArticle.reporterName,
            title:
              targetStatus === 'published'
                ? 'Your story has been published'
                : 'Your story passed editor review',
            message: `"${baseFields.headline}" is now marked ${targetStatus.replace('_', ' ')}.`,
            type: targetStatus === 'published' ? 'approved' : 'review',
            relatedEntityId: editingArticle.id,
            actorUid: profile.uid,
          });
        }
        notify('success', `Article updated (${targetStatus.replace('_', ' ')}).`);
        onSaved(editingArticle.id, targetStatus);
      } else {
        const createPayload = {
          ...baseFields,
          reporterId,
          reporterName: reporterName.trim().slice(0, 120),
          authorId: profile.uid,
          isBreaking: isAdmin ? isBreaking : false,
          isFeatured: isAdmin ? isFeatured : false,
          isSponsored: isAdmin ? isSponsored : false,
          sponsorLabel: isAdmin ? sponsorLabel.trim().slice(0, 120) : '',
          reviewNotes: isEditorOrAdmin ? reviewNotes.trim().slice(0, 500) : '',
          scheduledAt: isAdmin && targetStatus === 'scheduled' ? scheduledAt : '',
          publishedAt: isAdmin && targetStatus === 'published' ? new Date().toISOString() : '',
          viewsCount: 0,
          createdAt: serverTimestamp(),
        };
        const created = await addDoc(collection(db, COLLECTIONS.news), createPayload).catch((err) =>
          handleFirestoreError(err, OperationType.CREATE, COLLECTIONS.news)
        );
        await recordAuditLog({
          actor: profile,
          action: targetStatus === 'published' ? 'publish' : 'create',
          module: 'news',
          entityId: created.id,
          entityTitle: baseFields.headline,
          details: `Created with status ${targetStatus}`,
        });
        notify('success', `Article saved (${targetStatus.replace('_', ' ')}).`);
        onSaved(created.id, targetStatus);
      }
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const previewHtml = useMemo(() => sanitizeHtml(content), [content]);
  const locationLine = [
    states.find((s) => s.id === stateId)?.nameEn || editingArticle?.stateName,
    districts.find((d) => d.id === districtId)?.nameEn || editingArticle?.districtName,
    mandals.find((m) => m.id === mandalId)?.nameEn || editingArticle?.mandalName,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="space-y-6">
      <PageHeader
        title={editingArticle ? 'Edit Telugu News' : 'Create Telugu News'}
        description={
          editingArticle
            ? 'Update story content, media attachments, regional tags, and publishing workflow.'
            : 'Compose a Telugu Unicode news report with rich formatting, cropped imagery, and live mobile preview.'
        }
        actions={
          <>
            <button type="button" onClick={onCancel} className={BTN_SECONDARY}>
              Back to List
            </button>
            <button
              type="button"
              onClick={() => setShowPreview((p) => !p)}
              className={BTN_SECONDARY}
            >
              <Smartphone className="w-3.5 h-3.5" />
              {showPreview ? 'Hide Preview' : 'Mobile Preview'}
            </button>
            <button
              type="button"
              onClick={() => void handleSave('draft')}
              disabled={saving}
              className={BTN_SECONDARY}
            >
              <Save className="w-3.5 h-3.5" />
              Save Draft
            </button>
            {role === 'reporter' && (
              <button
                type="button"
                onClick={() => void handleSave('pending')}
                disabled={saving}
                className={BTN_PRIMARY}
              >
                <Send className="w-3.5 h-3.5" />
                Submit for Review
              </button>
            )}
            {role === 'editor' && (
              <button
                type="button"
                onClick={() => void handleSave('editor_reviewed')}
                disabled={saving}
                className={BTN_PRIMARY}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Mark Editor Reviewed
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => void handleSave('published')}
                disabled={saving}
                className={BTN_PRIMARY}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Publish Now'}
              </button>
            )}
          </>
        }
      />

      {editingArticle && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-white border border-neutral-200 rounded-lg text-xs">
          <div className="flex flex-wrap items-center gap-2 text-neutral-600">
            <span>Current status:</span>
            <StatusText status={editingArticle.status} />
            <span aria-hidden="true">·</span>
            <span className="font-mono">ID: {editingArticle.id}</span>
            {editingArticle.rejectionReason && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#C4161C]">
                  Rejection reason: {editingArticle.rejectionReason}
                </span>
              </>
            )}
          </div>
          {isAdmin && editingArticle.status === 'published' && (
            <button
              type="button"
              onClick={() => void handleSave('unpublished')}
              disabled={saving}
              className={BTN_GHOST}
            >
              <EyeOff className="w-3.5 h-3.5" />
              Unpublish
            </button>
          )}
        </div>
      )}

      <div className={`grid grid-cols-1 gap-6 ${showPreview ? 'xl:grid-cols-12' : ''}`}>
        {/* Main editor column */}
        <div className={`space-y-6 ${showPreview ? 'xl:col-span-8' : ''}`}>
          {/* Telugu typing helper */}
          <div
            data-telugu-font={teluguFont}
            className="bg-white border border-neutral-200 rounded-lg p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-neutral-900">Story Copy</h2>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700">
                  <Type className="w-3.5 h-3.5 text-neutral-500" />
                  <span className="hidden sm:inline">Telugu Font:</span>
                  <select
                    value={teluguFont}
                    onChange={(e) => setTeluguFont(normalizeTeluguFontId(e.target.value))}
                    aria-label="Article Telugu font"
                    className="px-2.5 py-1 text-xs bg-white border border-neutral-300 rounded-md text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#C4161C]/20 focus:border-[#C4161C]"
                  >
                    {TELUGU_FONTS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.labelEn} — {f.labelTe}
                        {branding.teluguFont === f.id ? ' ★' : ''}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => setShowTeluguHelper((v) => !v)}
                  className={BTN_GHOST}
                >
                  <Languages className="w-3.5 h-3.5 text-[#C4161C]" />
                  {showTeluguHelper ? 'Hide Telugu Typing Pad' : 'Telugu Typing Helper'}
                </button>
              </div>
            </div>

            {showTeluguHelper && (
              <div className="p-3.5 bg-neutral-50 border border-neutral-200 rounded-md space-y-3">
                <p className="text-xs text-neutral-600">
                  Type English phonetics (e.g. <span className="font-mono">hyderabad lo varshalu</span>) or click common Telugu newsroom terms to insert. Native Telugu OS keyboards (InScript / Gboard) work directly in all fields.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={phoneticInput}
                    onChange={(e) => setPhoneticInput(e.target.value)}
                    placeholder="Type phonetics: telangana prabhutvam kotta prakatana"
                    className={INPUT_CLS}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const converted = transliterateSentence(phoneticInput);
                      if (converted.trim()) {
                        setHeadline((prev) => `${prev ? `${prev} ` : ''}${converted}`);
                        setPhoneticInput('');
                      }
                    }}
                    className={BTN_SECONDARY}
                  >
                    Insert Headline
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const converted = transliterateSentence(phoneticInput);
                      if (converted.trim()) {
                        insertIntoBody(converted);
                        setPhoneticInput('');
                      }
                    }}
                    className={BTN_SECONDARY}
                  >
                    Insert Body
                  </button>
                </div>
                {phoneticInput && (
                  <p className="text-sm font-telugu text-neutral-900 bg-white border border-neutral-200 rounded px-3 py-1.5">
                    {transliterateSentence(phoneticInput)}
                  </p>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {TELUGU_QUICK_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => insertIntoBody(chip)}
                      className="px-2 py-1 text-xs font-telugu bg-white border border-neutral-200 hover:border-[#C4161C] hover:text-[#C4161C] rounded transition-colors"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <Field
              label="Headline (Telugu or English)"
              required
              error={errors.headline}
              hint={`${headline.length}/${SCHEMA_LIMITS.headlineMax} characters`}
            >
              <input
                type="text"
                value={headline}
                onChange={(e) => {
                  setHeadline(e.target.value);
                  if (!editingArticle && !slug) {
                    const candidate = slugify(e.target.value);
                    if (candidate) setSlug(candidate);
                  }
                }}
                placeholder="హైదరాబాద్‌లో కొత్త మెట్రో కారిడార్‌పై కీలక ప్రకటన..."
                className={`${INPUT_CLS} font-telugu text-base font-semibold py-2.5`}
              />
            </Field>

            <Field label="URL Slug (Optional)" hint="Auto-generated if left blank.">
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="hyderabad-new-metro-corridor"
                className={`${INPUT_CLS} font-mono text-xs`}
              />
            </Field>

            <Field
              label="Short News Summary"
              hint={`Shown in mobile feed cards and push previews (${shortSummary.length}/${SCHEMA_LIMITS.shortSummaryMax})`}
            >
              <textarea
                rows={3}
                value={shortSummary}
                onChange={(e) => setShortSummary(e.target.value)}
                placeholder="సంక్షిప్త వార్తా సారాంశాన్ని ఇక్కడ రాయండి..."
                className={`${INPUT_CLS} font-telugu`}
              />
            </Field>

            <Field label="Full Article Content">
              <div className="border border-neutral-300 rounded-md overflow-hidden focus-within:ring-2 focus-within:ring-[#C4161C]/20 focus-within:border-[#C4161C]">
                <div className="flex flex-wrap items-center gap-0.5 px-2 py-1.5 bg-neutral-50 border-b border-neutral-200">
                  {[
                    { icon: Bold, label: 'Bold', cmd: () => execFormat('bold') },
                    { icon: Italic, label: 'Italic', cmd: () => execFormat('italic') },
                    { icon: Underline, label: 'Underline', cmd: () => execFormat('underline') },
                    { icon: Heading2, label: 'Heading 2', cmd: () => execFormat('formatBlock', 'h2') },
                    { icon: Heading3, label: 'Heading 3', cmd: () => execFormat('formatBlock', 'h3') },
                    { icon: List, label: 'Bullet List', cmd: () => execFormat('insertUnorderedList') },
                    { icon: ListOrdered, label: 'Numbered List', cmd: () => execFormat('insertOrderedList') },
                    { icon: Quote, label: 'Quote', cmd: () => execFormat('formatBlock', 'blockquote') },
                    { icon: Link2, label: 'Insert Link', cmd: openLinkDialog },
                  ].map((tool) => {
                    const Icon = tool.icon;
                    return (
                      <button
                        key={tool.label}
                        type="button"
                        onClick={tool.cmd}
                        title={tool.label}
                        aria-label={tool.label}
                        className="p-1.5 text-neutral-700 hover:bg-neutral-200/70 hover:text-neutral-900 rounded transition-colors"
                      >
                        <Icon className="w-4 h-4" />
                      </button>
                    );
                  })}
                  <span className="h-4 w-px bg-neutral-300 mx-1" aria-hidden="true" />
                  <input
                    ref={inlineImageInputRef}
                    type="file"
                    accept={IMAGE_FILE_ACCEPT}
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) void handleInlineImageUpload(file);
                    }}
                  />
                  <button
                    type="button"
                    onClick={openInlineImagePicker}
                    disabled={uploading}
                    title="Insert image from device"
                    aria-label="Insert image from device"
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-200/70 hover:text-neutral-900 rounded transition-colors disabled:opacity-50"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span className="hidden sm:inline">Insert Image</span>
                  </button>
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const val = e.target.value;
                      e.target.value = '';
                      if (val) applySelectionFont(normalizeTeluguFontId(val));
                    }}
                    aria-label="Apply Telugu font to selected text"
                    title="Apply Telugu font to selected text"
                    className="ml-1 px-2 py-1 text-xs bg-white border border-neutral-300 rounded text-neutral-700 focus:outline-none focus:border-[#C4161C]"
                  >
                    <option value="">Selection Font...</option>
                    {TELUGU_FONTS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={() => setContent(sanitizeHtml(editorRef.current?.innerHTML || ''))}
                  aria-label="Full article content"
                  className="min-h-[260px] p-4 bg-white font-telugu text-[15px] text-neutral-900 newsroom-prose focus:outline-none"
                />
              </div>
            </Field>
          </div>

          {/* Media & Video */}
          <div className="bg-white border border-neutral-200 rounded-lg p-5 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-neutral-900">Images & Video</h2>
              {uploading && (
                <span className="text-xs text-[#C4161C] font-medium">
                  {uploadStatus || 'Uploading...'}
                </span>
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!uploading) setCoverDragActive(true);
              }}
              onDragLeave={() => setCoverDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setCoverDragActive(false);
                if (uploading) return;
                const file = e.dataTransfer.files?.[0];
                if (file) void handleDirectCoverUpload(file);
              }}
              className={`grid grid-cols-1 md:grid-cols-12 gap-4 items-start rounded-lg border p-3 transition-colors ${
                coverDragActive
                  ? 'border-[#C4161C] bg-[#FDF2F2]/60'
                  : 'border-dashed border-neutral-200 bg-neutral-50/40'
              }`}
            >
              <div className="md:col-span-5 aspect-video rounded-md overflow-hidden border border-neutral-200 bg-neutral-100">
                <SafeImage src={coverImage} alt="Cover preview" fallbackLabel="Drop or upload cover" />
              </div>
              <div className="md:col-span-7 space-y-3">
                <Field
                  label="Cover Image URL"
                  hint="Upload JPG, PNG, WebP, or GIF from your device, drop a file here, or paste a URL (max 8 MB; large photos auto-resize)."
                >
                  <input
                    type="text"
                    value={coverImage}
                    onChange={(e) => setCoverImage(e.target.value)}
                    placeholder="/uploads/... or https://..."
                    className={INPUT_CLS}
                  />
                </Field>
                <div className="flex flex-wrap items-center gap-2">
                  <label className={`${BTN_PRIMARY} cursor-pointer ${uploading ? 'opacity-60 pointer-events-none' : ''}`}>
                    <Upload className="w-3.5 h-3.5" />
                    Upload from Device
                    <input
                      type="file"
                      accept={IMAGE_FILE_ACCEPT}
                      disabled={uploading}
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) void handleDirectCoverUpload(file);
                      }}
                    />
                  </label>
                  <label className={`${BTN_SECONDARY} cursor-pointer ${uploading ? 'opacity-60 pointer-events-none' : ''}`}>
                    <Crop className="w-3.5 h-3.5" />
                    Upload & Crop
                    <input
                      type="file"
                      accept={IMAGE_FILE_ACCEPT}
                      disabled={uploading}
                      className="hidden"
                      onChange={(e) => handleFileSelect(e, 'cover')}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setMediaPickerOpen('cover')}
                    className={BTN_SECONDARY}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    Media Library
                  </button>
                  {coverImage && (
                    <button
                      type="button"
                      onClick={() => setCoverImage('')}
                      className={BTN_GHOST}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!uploading) setGalleryDragActive(true);
              }}
              onDragLeave={() => setGalleryDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setGalleryDragActive(false);
                if (uploading) return;
                if (e.dataTransfer.files?.length) {
                  void handleDirectGalleryUpload(e.dataTransfer.files);
                }
              }}
              className={`pt-4 border-t border-neutral-200 space-y-3 rounded-md transition-colors ${
                galleryDragActive ? 'bg-[#FDF2F2]/60 ring-1 ring-[#C4161C] p-3' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-neutral-800">
                  Multiple Gallery Images ({galleryImages.length}/{SCHEMA_LIMITS.galleryMax})
                  <span className="font-normal text-neutral-500 ml-1.5">— drop multiple photos here</span>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className={`${BTN_SECONDARY} text-xs py-1.5 px-3 cursor-pointer ${uploading ? 'opacity-60 pointer-events-none' : ''}`}>
                    <Upload className="w-3.5 h-3.5" />
                    Upload Local Files
                    <input
                      type="file"
                      accept={IMAGE_FILE_ACCEPT}
                      multiple
                      disabled={uploading}
                      className="hidden"
                      onChange={(e) => {
                        const files = e.target.files ? Array.from(e.target.files) : [];
                        e.target.value = '';
                        if (files.length) void handleDirectGalleryUpload(files);
                      }}
                    />
                  </label>
                  <label className={`${BTN_GHOST} cursor-pointer border border-neutral-200`}>
                    <Crop className="w-3.5 h-3.5" />
                    Upload & Crop
                    <input
                      type="file"
                      accept={IMAGE_FILE_ACCEPT}
                      disabled={uploading}
                      className="hidden"
                      onChange={(e) => handleFileSelect(e, 'gallery')}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setMediaPickerOpen('gallery')}
                    className={`${BTN_GHOST} border border-neutral-200`}
                  >
                    Pick Existing
                  </button>
                </div>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={galleryUrlInput}
                  onChange={(e) => setGalleryUrlInput(e.target.value)}
                  placeholder="Paste additional image URL..."
                  className={INPUT_CLS}
                />
                <button type="button" onClick={addGalleryUrl} className={BTN_SECONDARY}>
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
              {galleryImages.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  {galleryImages.map((imgUrl, idx) => (
                    <div key={`${imgUrl}-${idx}`} className="border border-neutral-200 rounded-md overflow-hidden bg-white">
                      <div className="aspect-video">
                        <SafeImage src={imgUrl} alt={`Gallery ${idx + 1}`} />
                      </div>
                      <div className="flex items-center justify-between px-1.5 py-1 border-t border-neutral-100">
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => moveGallery(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 text-neutral-500 hover:text-neutral-900 disabled:opacity-30"
                            aria-label="Move left"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveGallery(idx, 1)}
                            disabled={idx === galleryImages.length - 1}
                            className="p-1 text-neutral-500 hover:text-neutral-900 disabled:opacity-30"
                            aria-label="Move right"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setGalleryImages((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1 text-neutral-500 hover:text-[#C4161C]"
                          aria-label="Remove image"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-neutral-200 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-9">
                <Field label="Video URL (YouTube, HLS, or MP4)" hint="Or upload an MP4/WebM clip up to 8 MB.">
                  <input
                    type="text"
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=... or /uploads/..."
                    className={INPUT_CLS}
                  />
                </Field>
              </div>
              <div className="md:col-span-3">
                <label className={`${BTN_SECONDARY} w-full cursor-pointer`}>
                  <Upload className="w-3.5 h-3.5" />
                  Upload Video
                  <input
                    type="file"
                    accept="video/mp4,video/webm"
                    className="hidden"
                    onChange={(e) => handleFileSelect(e, 'video')}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Classification & Location */}
          <div className="bg-white border border-neutral-200 rounded-lg p-5 space-y-5">
            <h2 className="text-sm font-bold text-neutral-900">Category, Reporter & Location</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Category" required error={errors.category}>
                {categories.length > 0 ? (
                  <select
                    value={categoryId}
                    onChange={(e) => {
                      const chosen = categories.find((c) => c.id === e.target.value);
                      setCategoryId(e.target.value);
                      setCategoryName(chosen ? chosen.nameTe || chosen.nameEn : '');
                    }}
                    className={INPUT_CLS}
                  >
                    <option value="">Select category...</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameTe} ({c.nameEn})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={categoryName}
                    onChange={(e) => setCategoryName(e.target.value)}
                    placeholder="తెలంగాణ / Telangana"
                    className={INPUT_CLS}
                  />
                )}
              </Field>

              <Field label="Reporter" required error={errors.reporter}>
                {isEditorOrAdmin && reporters.length > 0 ? (
                  <select
                    value={reporterId}
                    onChange={(e) => {
                      const chosen = reporters.find((r) => r.id === e.target.value);
                      setReporterId(e.target.value);
                      setReporterName(chosen ? chosen.name : profile?.displayName || '');
                    }}
                    className={INPUT_CLS}
                  >
                    <option value="">{profile?.displayName || 'Select reporter...'}</option>
                    {reporters.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} — {r.districtName || r.designation}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    readOnly={role === 'reporter' && Boolean(editingArticle)}
                    className={INPUT_CLS}
                  />
                )}
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <Field label="State">
                <select
                  value={stateId}
                  onChange={(e) => {
                    setStateId(e.target.value);
                    setDistrictId('');
                    setConstituencyId('');
                    setMandalId('');
                    setVillageId('');
                  }}
                  className={INPUT_CLS}
                >
                  <option value="">All / None</option>
                  {states.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nameEn}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="District">
                <select
                  value={districtId}
                  onChange={(e) => {
                    setDistrictId(e.target.value);
                    setConstituencyId('');
                    setMandalId('');
                    setVillageId('');
                  }}
                  className={INPUT_CLS}
                >
                  <option value="">All / None</option>
                  {filteredDistricts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nameEn}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Constituency">
                <select
                  value={constituencyId}
                  onChange={(e) => {
                    setConstituencyId(e.target.value);
                    setMandalId('');
                    setVillageId('');
                  }}
                  className={INPUT_CLS}
                >
                  <option value="">All / None</option>
                  {filteredConstituencies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameEn}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Mandal">
                <select
                  value={mandalId}
                  onChange={(e) => {
                    setMandalId(e.target.value);
                    setVillageId('');
                  }}
                  className={INPUT_CLS}
                >
                  <option value="">All / None</option>
                  {filteredMandals.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nameEn}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Village">
                <select
                  value={villageId}
                  onChange={(e) => setVillageId(e.target.value)}
                  className={INPUT_CLS}
                >
                  <option value="">All / None</option>
                  {filteredVillages.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.nameEn}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </div>

          {/* Publishing options & flags */}
          {isEditorOrAdmin && (
            <div className="bg-white border border-neutral-200 rounded-lg p-5 space-y-4">
              <h2 className="text-sm font-bold text-neutral-900">Publishing & Placement Options</h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="flex items-start gap-2.5 p-3 border border-neutral-200 rounded-md cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isBreaking}
                    disabled={!isAdmin}
                    onChange={(e) => setIsBreaking(e.target.checked)}
                    className="mt-0.5 accent-[#C4161C]"
                  />
                  <span>
                    <span className="block text-xs font-semibold text-neutral-900">Breaking News</span>
                    <span className="block text-[11px] text-neutral-500">
                      Pin to top mobile ticker (Admin)
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 p-3 border border-neutral-200 rounded-md cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    disabled={!isAdmin}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="mt-0.5 accent-[#C4161C]"
                  />
                  <span>
                    <span className="block text-xs font-semibold text-neutral-900">Featured Story</span>
                    <span className="block text-[11px] text-neutral-500">
                      Highlight in lead carousel (Admin)
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 p-3 border border-neutral-200 rounded-md cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isSponsored}
                    onChange={(e) => setIsSponsored(e.target.checked)}
                    className="mt-0.5 accent-[#C4161C]"
                  />
                  <span>
                    <span className="block text-xs font-semibold text-neutral-900">Sponsored News</span>
                    <span className="block text-[11px] text-neutral-500">
                      Display advertiser disclosure label
                    </span>
                  </span>
                </label>
              </div>

              {isSponsored && (
                <Field label="Sponsored Label">
                  <input
                    type="text"
                    value={sponsorLabel}
                    onChange={(e) => setSponsorLabel(e.target.value)}
                    placeholder="Sponsored Content / Partner Feature"
                    className={INPUT_CLS}
                  />
                </Field>
              )}

              <Field label="Internal Editorial Review Notes">
                <input
                  type="text"
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Fact-check notes visible to editors and admins..."
                  className={INPUT_CLS}
                />
              </Field>

              {isAdmin && (
                <div className="pt-3 border-t border-neutral-200 flex flex-col sm:flex-row sm:items-end gap-3">
                  <div className="flex-1">
                    <Field label="Schedule Publish Date & Time" error={errors.scheduledAt}>
                      <input
                        type="datetime-local"
                        value={scheduledAt}
                        onChange={(e) => setScheduledAt(e.target.value)}
                        className={INPUT_CLS}
                      />
                    </Field>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSave('scheduled')}
                    disabled={saving}
                    className={BTN_SECONDARY}
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    Schedule Publish
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Live mobile news preview */}
        {showPreview && (
          <aside className="xl:col-span-4">
            <div className="sticky top-20 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-neutral-600">Mobile App Preview</h2>
                <span className="text-[11px] text-neutral-400">375px feed width</span>
              </div>
              <div
                data-telugu-font={teluguFont}
                className="mx-auto max-w-[375px] bg-white border border-neutral-300 rounded-2xl overflow-hidden shadow-sm"
              >
                <div className="px-4 py-3 border-b border-neutral-200 flex items-center justify-between bg-white">
                  <BrandMark compact />
                  <span className="text-xs font-extrabold tracking-tight text-neutral-900">
                    AADHYA <span className="text-[#C4161C]">NEWS</span>
                  </span>
                  <span className="text-[11px] text-neutral-400 font-telugu">తెలుగు</span>
                </div>
                <div className="max-h-[640px] overflow-y-auto">
                  {coverImage && (
                    <div className="aspect-video bg-neutral-100">
                      <SafeImage src={coverImage} alt="Mobile preview" />
                    </div>
                  )}
                  <div className="p-4 space-y-3">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                      {isBreaking && <span className="text-[#C4161C]">BREAKING</span>}
                      {isBreaking && categoryName && <span className="text-neutral-300">·</span>}
                      {categoryName && (
                        <span className="text-neutral-700 font-telugu">{categoryName}</span>
                      )}
                      {isSponsored && (
                        <>
                          <span className="text-neutral-300">·</span>
                          <span className="text-amber-700">{sponsorLabel || 'Sponsored'}</span>
                        </>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-neutral-900 leading-snug font-telugu">
                      {headline || 'మీ వార్తా శీర్షిక ఇక్కడ కనిపిస్తుంది'}
                    </h3>
                    {shortSummary && (
                      <p className="text-xs text-neutral-600 leading-relaxed font-telugu">
                        {shortSummary}
                      </p>
                    )}
                    <div className="text-[11px] text-neutral-500 pt-2 border-t border-neutral-100 flex flex-wrap gap-x-2 gap-y-0.5">
                      <span className="font-medium text-neutral-700 font-telugu">
                        {reporterName || 'Aadhya Desk'}
                      </span>
                      {locationLine && (
                        <>
                          <span>·</span>
                          <span>{locationLine}</span>
                        </>
                      )}
                    </div>
                    {videoUrl && (
                      <div className="p-2.5 bg-neutral-100 rounded text-[11px] text-neutral-700 truncate">
                        Video attached: {videoUrl}
                      </div>
                    )}
                    <div
                      className="text-[13px] text-neutral-800 font-telugu newsroom-prose pt-1"
                      dangerouslySetInnerHTML={{
                        __html:
                          previewHtml ||
                          '<p class="text-neutral-400">పూర్తి వార్తా వివరాలు ఇక్కడ ప్రివ్యూలో కనిపిస్తాయి.</p>',
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>

      <ImageCropperModal
        open={Boolean(cropFile)}
        file={cropFile}
        onClose={() => setCropFile(null)}
        onCropped={(dataUrl, filename) => void handleCroppedUpload(dataUrl, filename)}
      />

      <Modal
        open={Boolean(mediaPickerOpen)}
        onClose={() => setMediaPickerOpen(null)}
        title="Select from Media Library"
        maxWidth="max-w-3xl"
      >
        {mediaAssets.filter((m) => m.kind === 'image').length === 0 ? (
          <p className="text-sm text-neutral-500 py-8 text-center">
            No uploaded images yet. Use Upload & Crop or open the Media Library module.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {mediaAssets
              .filter((m) => m.kind === 'image')
              .map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => {
                    if (mediaPickerOpen === 'cover') {
                      setCoverImage(asset.url);
                    } else if (galleryImages.length < SCHEMA_LIMITS.galleryMax) {
                      setGalleryImages((prev) => [...prev, asset.url]);
                    }
                    setMediaPickerOpen(null);
                  }}
                  className="text-left border border-neutral-200 hover:border-[#C4161C] rounded-md overflow-hidden transition-colors"
                >
                  <div className="aspect-video">
                    <SafeImage src={asset.url} alt={asset.title} />
                  </div>
                  <p className="p-2 text-xs font-medium text-neutral-800 truncate">{asset.title}</p>
                </button>
              ))}
          </div>
        )}
      </Modal>

      <Modal
        open={linkModalOpen}
        onClose={() => setLinkModalOpen(false)}
        title="Insert Link"
        maxWidth="max-w-md"
        footer={
          <>
            <button type="button" onClick={() => setLinkModalOpen(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="button" onClick={applyLink} className={BTN_PRIMARY}>
              Apply Link
            </button>
          </>
        }
      >
        <Field label="Destination URL" required>
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://example.com"
            className={INPUT_CLS}
          />
        </Field>
      </Modal>
    </div>
  );
}
