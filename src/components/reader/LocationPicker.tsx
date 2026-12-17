import React, { useEffect, useState } from 'react';
import { Check, MapPin, RotateCcw, X } from 'lucide-react';
import {
  EMPTY_LOCATION,
  LOCATION_LEVEL_META,
  formatLocationBreadcrumb,
  getChildLocations,
  nodeDisplayName,
  type AppLanguage,
  type LocationDirectory,
  type LocationLevel,
  type SelectedLocation,
} from './readerPhase2';

export function LocationCascadeForm({
  directory,
  value,
  onChange,
  dark,
  language = 'te',
  loading = false,
}: {
  directory: LocationDirectory;
  value: SelectedLocation;
  onChange: (next: SelectedLocation) => void;
  dark: boolean;
  language?: AppLanguage;
  loading?: boolean;
}) {
  const handleSelect = (level: LocationLevel, nodeId: string) => {
    const levelIdx = LOCATION_LEVEL_META.findIndex((m) => m.level === level);
    if (levelIdx < 0) return;

    const meta = LOCATION_LEVEL_META[levelIdx];
    const parentId = meta.parentIdKey ? value[meta.parentIdKey] : '';
    const options = getChildLocations(directory, level, parentId);
    const chosen = options.find((o) => o.id === nodeId) || null;

    const next: SelectedLocation = { ...value };
    next[meta.idKey] = chosen ? chosen.id : '';
    next[meta.nameKey] = chosen ? nodeDisplayName(chosen, language) : '';

    // Clear all deeper levels when an ancestor changes
    for (let i = levelIdx + 1; i < LOCATION_LEVEL_META.length; i += 1) {
      next[LOCATION_LEVEL_META[i].idKey] = '';
      next[LOCATION_LEVEL_META[i].nameKey] = '';
    }
    onChange(next);
  };

  const breadcrumb = formatLocationBreadcrumb(value);

  return (
    <div className="space-y-3">
      {breadcrumb && (
        <div
          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-[4px] border text-xs ${
            dark
              ? 'bg-[#132436] border-[#23384F] text-slate-200'
              : 'bg-[#FDECEF]/70 border-[#C8102E]/25 text-[#111315]'
          }`}
        >
          <span className="flex items-center gap-1.5 min-w-0 font-telugu font-semibold">
            <MapPin className="w-3.5 h-3.5 text-[#C8102E] shrink-0" />
            <span className="truncate">{breadcrumb}</span>
          </span>
          <button
            type="button"
            onClick={() => onChange(EMPTY_LOCATION)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C8102E] shrink-0 font-telugu"
          >
            <RotateCcw className="w-3 h-3" />
            <span>క్లియర్</span>
          </button>
        </div>
      )}

      {LOCATION_LEVEL_META.map((meta, idx) => {
        const parentId = meta.parentIdKey ? value[meta.parentIdKey] : '';
        const isLocked = idx > 0 && !parentId;
        const options = isLocked ? [] : getChildLocations(directory, meta.level, parentId);
        const currentId = value[meta.idKey];
        const hasNoChildren = !isLocked && !loading && options.length === 0;

        return (
          <div key={meta.level} className="space-y-1">
            <label
              htmlFor={`loc_${meta.level}`}
              className={`flex items-center justify-between text-xs font-semibold font-telugu ${
                isLocked
                  ? dark
                    ? 'text-slate-500'
                    : 'text-neutral-400'
                  : dark
                    ? 'text-slate-200'
                    : 'text-neutral-800'
              }`}
            >
              <span>
                {idx + 1}. {meta.labelTe}{' '}
                <span className="font-normal opacity-70">({meta.labelEn})</span>
              </span>
              {idx > 0 && !isLocked && (
                <span className="text-[10.5px] font-normal opacity-65">ఐచ్ఛికం</span>
              )}
            </label>
            <select
              id={`loc_${meta.level}`}
              value={currentId}
              disabled={isLocked || loading || hasNoChildren}
              onChange={(e) => handleSelect(meta.level, e.target.value)}
              className={`w-full px-3 py-2.5 text-sm rounded-[4px] border focus:outline-none focus:border-[#C8102E] font-telugu disabled:opacity-55 ${
                dark
                  ? 'bg-[#132436] border-[#23384F] text-slate-100'
                  : 'bg-white border-neutral-300 text-[#111315]'
              }`}
            >
              <option value="">
                {loading && idx === 0
                  ? 'లోడ్ అవుతోంది...'
                  : isLocked
                    ? `ముందుగా ${LOCATION_LEVEL_META[idx - 1].labelTe} ఎంచుకోండి`
                    : hasNoChildren
                      ? `ఈ స్థాయిలో ${meta.labelTe} జోడించబడలేదు`
                      : `అన్నీ (${meta.labelTe} ఎంచుకోండి)`}
              </option>
              {options.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.nameTe && node.nameTe !== node.nameEn
                    ? `${node.nameTe} (${node.nameEn})`
                    : node.nameEn}
                </option>
              ))}
            </select>
          </div>
        );
      })}

      {directory.isReferenceFallback && (
        <p className={`text-[11px] font-telugu ${dark ? 'text-slate-400' : 'text-neutral-500'}`}>
          ప్రాథమిక తెలుగు రాష్ట్రాల సూచన జాబితా చూపుతున్నాము — అడ్మిన్ డెస్క్‌లో స్థానాలను జోడించిన వెంటనే అవి ఇక్కడ ప్రత్యక్షంగా కనిపిస్తాయి.
        </p>
      )}
    </div>
  );
}

export function LocationPickerModal({
  open,
  directory,
  loading,
  initialValue,
  dark,
  language,
  onClose,
  onSave,
}: {
  open: boolean;
  directory: LocationDirectory;
  loading: boolean;
  initialValue: SelectedLocation;
  dark: boolean;
  language: AppLanguage;
  onClose: () => void;
  onSave: (next: SelectedLocation) => void;
}) {
  const [draft, setDraft] = useState<SelectedLocation>(initialValue);

  useEffect(() => {
    if (open) setDraft(initialValue);
  }, [open, initialValue]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ప్రాంతం ఎంచుకోండి"
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/55"
    >
      <div
        className={`w-full max-w-md rounded-lg border flex flex-col max-h-[88vh] ${
          dark
            ? 'bg-[#0D1B2A] border-[#23384F] text-slate-100'
            : 'bg-white border-neutral-200 text-[#111315]'
        }`}
      >
        <div
          className={`flex items-start justify-between gap-3 px-5 py-4 border-b shrink-0 ${
            dark ? 'border-[#23384F]' : 'border-neutral-200'
          }`}
        >
          <div>
            <h3 className="text-base font-bold font-telugu">మీ ప్రాంతం ఎంచుకోండి</h3>
            <p className={`text-xs mt-0.5 font-telugu ${dark ? 'text-slate-400' : 'text-neutral-500'}`}>
              రాష్ట్రం నుంచి గ్రామం వరకు ఎక్కడైనా ఆపి సేవ్ చేయవచ్చు.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="మూసివేయి" className="p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          <LocationCascadeForm
            directory={directory}
            value={draft}
            onChange={setDraft}
            dark={dark}
            language={language}
            loading={loading}
          />
        </div>

        <div
          className={`px-5 py-3.5 border-t flex items-center justify-end gap-2 shrink-0 ${
            dark ? 'border-[#23384F]' : 'border-neutral-200'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold rounded-[4px] font-telugu"
          >
            రద్దు చేయండి
          </button>
          <button
            type="button"
            onClick={() => onSave(draft)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#C8102E] hover:bg-[#9E0B23] text-white rounded-[4px] font-telugu"
          >
            <Check className="w-3.5 h-3.5" />
            <span>ప్రాంతం సేవ్ చేయండి</span>
          </button>
        </div>
      </div>
    </div>
  );
}
