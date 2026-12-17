import React, { useRef, useState } from 'react';
import { Crop, FolderOpen, Loader2, Trash2, Upload } from 'lucide-react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { COLLECTIONS, SCHEMA_LIMITS } from '../../config/schema';
import { db } from '../../lib/firebase';
import {
  IMAGE_FILE_ACCEPT,
  uploadAndRegisterImage,
  uploadCroppedAndRegisterImage,
  validateLocalImageFile,
} from '../../lib/mediaUpload';
import { safeUrl } from '../../lib/sanitize';
import type { MediaAsset, UserProfile } from '../../types';
import { ImageCropperModal } from './ImageCropperModal';
import { BTN_SECONDARY, INPUT_CLS, Modal, SafeImage } from './Primitives';

interface ImageUploadFieldProps {
  value: string;
  onChange: (nextUrl: string) => void;
  folder: string;
  profile?: UserProfile | null;
  placeholder?: string;
  enableCrop?: boolean;
  defaultCropPreset?: number;
  enableLibrary?: boolean;
  mediaAssets?: MediaAsset[];
  onAssetUploaded?: (asset: MediaAsset) => void;
  previewAspectClass?: string;
  showPreview?: boolean;
  maxLength?: number;
  uploadLabel?: string;
  onError?: (message: string) => void;
  onSuccess?: (message: string) => void;
}

export function ImageUploadField({
  value,
  onChange,
  folder,
  profile,
  placeholder = '/uploads/... or https://...',
  enableCrop = false,
  defaultCropPreset = 0,
  enableLibrary = true,
  mediaAssets,
  onAssetUploaded,
  previewAspectClass = 'aspect-video max-h-44',
  showPreview = true,
  maxLength = SCHEMA_LIMITS.urlMax,
  uploadLabel = 'Upload Image',
  onError,
  onSuccess,
}: ImageUploadFieldProps) {
  const directInputRef = useRef<HTMLInputElement | null>(null);
  const cropInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [cropFile, setCropFile] = useState<File | null>(null);

  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryItems, setLibraryItems] = useState<MediaAsset[]>([]);

  const reportError = (msg: string) => {
    setErrorText(msg);
    onError?.(msg);
  };

  const handleDirectUpload = async (file: File) => {
    setErrorText('');
    const check = validateLocalImageFile(file);
    if (!check.ok) {
      reportError(check.error);
      return;
    }
    setUploading(true);
    try {
      const result = await uploadAndRegisterImage({ file, folder, profile });
      onChange(result.url);
      if (result.asset) {
        onAssetUploaded?.(result.asset);
        setLibraryItems((prev) => [result.asset!, ...prev]);
      }
      onSuccess?.('Image uploaded successfully.');
    } catch (err) {
      reportError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleCropPick = (file: File) => {
    setErrorText('');
    const check = validateLocalImageFile(file);
    if (!check.ok) {
      reportError(check.error);
      return;
    }
    setCropFile(file);
  };

  const handleCroppedUpload = async (dataUrl: string, filename: string) => {
    setCropFile(null);
    setErrorText('');
    setUploading(true);
    try {
      const result = await uploadCroppedAndRegisterImage({
        dataUrl,
        filename,
        folder,
        profile,
      });
      onChange(result.url);
      if (result.asset) {
        onAssetUploaded?.(result.asset);
        setLibraryItems((prev) => [result.asset!, ...prev]);
      }
      onSuccess?.('Cropped image uploaded successfully.');
    } catch (err) {
      reportError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (uploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleDirectUpload(file);
    }
  };

  const openLibrary = async () => {
    setLibraryOpen(true);
    if (mediaAssets) {
      setLibraryItems(mediaAssets.filter((m) => m.kind === 'image'));
      return;
    }
    setLibraryLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, COLLECTIONS.media), orderBy('createdAt', 'desc'), limit(48))
      );
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<MediaAsset, 'id'>) }))
        .filter((m) => m.kind === 'image');
      setLibraryItems(list);
    } catch {
      reportError('Could not load Media Library images.');
    } finally {
      setLibraryLoading(false);
    }
  };

  const validPreview = safeUrl(value);

  return (
    <div className="space-y-2">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!uploading) setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={`rounded-md border p-2.5 transition-colors space-y-2 ${
          dragActive
            ? 'border-[#C4161C] bg-[#FDF2F2]/70'
            : 'border-dashed border-neutral-300 bg-neutral-50/70'
        }`}
      >
        {showPreview && validPreview && (
          <div className="relative rounded-md overflow-hidden border border-neutral-200 bg-neutral-100">
            <SafeImage
              src={validPreview}
              alt="Selected media preview"
              fallbackLabel={
                validPreview.startsWith('/uploads/')
                  ? 'File missing — upload again'
                  : 'Image unavailable'
              }
              className={`w-full object-cover ${previewAspectClass}`}
            />
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label="Remove image"
              className="absolute top-2 right-2 p-1.5 rounded-md bg-black/70 text-white hover:bg-[#C4161C] transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={directInputRef}
            type="file"
            accept={IMAGE_FILE_ACCEPT}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void handleDirectUpload(file);
            }}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => directInputRef.current?.click()}
            className={`${BTN_SECONDARY} text-xs py-1.5 px-3`}
          >
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            {uploading ? 'Uploading...' : uploadLabel}
          </button>

          {enableCrop && (
            <>
              <input
                ref={cropInputRef}
                type="file"
                accept={IMAGE_FILE_ACCEPT}
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) handleCropPick(file);
                }}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => cropInputRef.current?.click()}
                className={`${BTN_SECONDARY} text-xs py-1.5 px-3`}
              >
                <Crop className="w-3.5 h-3.5" />
                Upload & Crop
              </button>
            </>
          )}

          {enableLibrary && (
            <button
              type="button"
              disabled={uploading}
              onClick={() => void openLibrary()}
              className={`${BTN_SECONDARY} text-xs py-1.5 px-3`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Library
            </button>
          )}

          <span className="text-[11px] text-neutral-500">
            or drop JPG, PNG, WebP, GIF (max 8 MB)
          </span>
        </div>

        <input
          type="text"
          maxLength={maxLength}
          value={value}
          onChange={(e) => {
            setErrorText('');
            onChange(e.target.value);
          }}
          placeholder={placeholder}
          className={INPUT_CLS}
        />
      </div>

      {errorText && <p className="text-[11px] font-medium text-[#C4161C]">{errorText}</p>}

      {enableCrop && (
        <ImageCropperModal
          open={cropFile !== null}
          file={cropFile}
          defaultPresetIndex={defaultCropPreset}
          onClose={() => setCropFile(null)}
          onCropped={(dataUrl, filename) => void handleCroppedUpload(dataUrl, filename)}
        />
      )}

      <Modal
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        title="Choose from Media Library"
        subtitle="Select a previously uploaded image."
        maxWidth="max-w-2xl"
      >
        {libraryLoading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-neutral-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading images...
          </div>
        ) : libraryItems.length === 0 ? (
          <p className="py-10 text-center text-sm text-neutral-500">
            No images uploaded yet. Use Upload Image to add one from your device.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {libraryItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onChange(item.url);
                  setLibraryOpen(false);
                }}
                className="group text-left rounded-md border border-neutral-200 overflow-hidden hover:border-[#C4161C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C4161C]/30 transition-colors"
              >
                <div className="aspect-video bg-neutral-100 overflow-hidden">
                  <SafeImage
                    src={item.url}
                    alt={item.title}
                    fallbackLabel={
                      item.url.startsWith('/uploads/') ? 'File missing' : 'Image unavailable'
                    }
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                  />
                </div>
                <p className="px-2 py-1.5 text-[11px] font-medium text-neutral-700 truncate">
                  {item.title}
                </p>
              </button>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
