import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, MapPin, Newspaper, Share2, SlidersHorizontal } from 'lucide-react';
import { FallbackImage } from '../ui/Primitives';
import type { ReaderArticle } from './readerData';
import {
  LOCATION_LEVEL_META,
  articleMatchesLocation,
  formatLocationBreadcrumb,
  getDeepestLocationLevel,
  type LocationLevel,
  type SelectedLocation,
} from './readerPhase2';

export function LocalNewsTab({
  articles,
  location,
  dark,
  respectArticleFont = false,
  bookmarkedIds,
  onChangeLocation,
  onOpenArticle,
  onToggleBookmark,
  onShare,
  onOpenAdmin,
}: {
  articles: ReaderArticle[];
  location: SelectedLocation;
  dark: boolean;
  respectArticleFont?: boolean;
  bookmarkedIds: Set<string>;
  onChangeLocation: () => void;
  onOpenArticle: (article: ReaderArticle) => void;
  onToggleBookmark: (id: string) => void;
  onShare: (article: ReaderArticle) => void;
  onOpenAdmin: () => void;
}) {
  const deepest = getDeepestLocationLevel(location);
  const [scope, setScope] = useState<LocationLevel | 'all'>(deepest);

  useEffect(() => {
    setScope(getDeepestLocationLevel(location));
  }, [
    location.stateId,
    location.districtId,
    location.constituencyId,
    location.mandalId,
    location.villageId,
  ]);

  const availableScopes = useMemo(() => {
    const list: Array<{ id: LocationLevel | 'all'; label: string }> = [
      { id: 'all', label: 'అన్నీ' },
    ];
    for (const meta of LOCATION_LEVEL_META) {
      const name = location[meta.nameKey];
      if (name) {
        list.push({ id: meta.level, label: name });
      }
    }
    return list;
  }, [location]);

  const matched = useMemo(
    () => articles.filter((a) => articleMatchesLocation(a, location, scope)),
    [articles, location, scope]
  );

  const breadcrumb = formatLocationBreadcrumb(location);
  const currentScopeIdx = availableScopes.findIndex((s) => s.id === scope);
  const parentScope = currentScopeIdx > 0 ? availableScopes[currentScopeIdx - 1] : null;

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-[960px] mx-auto px-4 py-4 space-y-4 pb-10">
        {/* Selected location header */}
        <section className="bg-[#0D1B2A] text-white rounded-lg p-4 border border-[#23384F] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[#D4A017] uppercase tracking-wider font-telugu">
              మీ స్థానిక వార్తలు
            </p>
            <h2 className="mt-0.5 text-base sm:text-lg font-bold flex items-center gap-1.5 font-telugu">
              <MapPin className="w-4 h-4 text-[#C8102E] shrink-0" />
              <span className="truncate">
                {breadcrumb || 'తెలంగాణ · ఆంధ్రప్రదేశ్ (అన్నీ)'}
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onChangeLocation}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#C8102E] hover:bg-[#9E0B23] text-white text-xs font-semibold rounded-[4px] shrink-0 font-telugu"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{breadcrumb ? 'ప్రాంతం మార్చు' : 'ప్రాంతం ఎంచుకోండి'}</span>
          </button>
        </section>

        {/* Scope zoom tabs */}
        {availableScopes.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-0.5">
            {availableScopes.map((item) => {
              const active = item.id === scope;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScope(item.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-[4px] border whitespace-nowrap shrink-0 font-telugu transition-colors ${
                    active
                      ? 'bg-[#C8102E] border-[#C8102E] text-white'
                      : dark
                        ? 'bg-[#0D1B2A] border-[#23384F] text-slate-300'
                        : 'bg-white border-neutral-200 text-neutral-700'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Matching articles */}
        {matched.length === 0 ? (
          <div
            className={`rounded-lg border py-14 px-6 text-center flex flex-col items-center ${
              dark ? 'bg-[#0D1B2A] border-[#23384F]' : 'bg-white border-neutral-200'
            }`}
          >
            <Newspaper className={`w-10 h-10 ${dark ? 'text-slate-500' : 'text-neutral-400'}`} />
            <h3 className="mt-3 text-base font-bold font-telugu">
              ఈ ప్రాంతంలో ఇంకా వార్తలు లేవు
            </h3>
            <p
              className={`mt-1.5 text-sm max-w-md font-telugu ${
                dark ? 'text-slate-400' : 'text-neutral-600'
              }`}
            >
              {parentScope
                ? `${parentScope.label} స్థాయికి విస్తరించి సమీప వార్తలను చూడండి లేదా మరో ప్రాంతాన్ని ఎంచుకోండి.`
                : 'అడ్మిన్ డెస్క్‌లో ప్రాంతం ట్యాగ్ చేసి వార్తను ప్రచురించిన వెంటనే ఇక్కడ కనిపిస్తుంది.'}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              {parentScope && (
                <button
                  type="button"
                  onClick={() => setScope(parentScope.id)}
                  className="px-4 py-2 bg-[#C8102E] text-white text-xs font-semibold rounded-[4px] font-telugu"
                >
                  {parentScope.label} వార్తలు చూడు
                </button>
              )}
              <button
                type="button"
                onClick={onChangeLocation}
                className={`px-4 py-2 text-xs font-semibold rounded-[4px] border font-telugu ${
                  dark
                    ? 'border-[#23384F] text-slate-200'
                    : 'border-neutral-300 text-neutral-800 bg-white'
                }`}
              >
                ప్రాంతం మార్చు
              </button>
              <button
                type="button"
                onClick={onOpenAdmin}
                className={`px-4 py-2 text-xs font-semibold rounded-[4px] border font-telugu ${
                  dark
                    ? 'border-[#23384F] text-slate-300'
                    : 'border-neutral-300 text-neutral-700 bg-white'
                }`}
              >
                Admin Desk
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <p className={`text-xs font-semibold font-telugu ${dark ? 'text-slate-400' : 'text-neutral-500'}`}>
              {matched.length} స్థానిక వార్తలు
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {matched.map((article) => {
                const isBookmarked = bookmarkedIds.has(article.id);
                return (
                  <article
                    key={article.id}
                    data-telugu-font={respectArticleFont ? article.teluguFont : undefined}
                    className={`rounded-lg border p-3 flex flex-col justify-between gap-2.5 ${
                      dark
                        ? 'bg-[#0D1B2A] border-[#23384F]'
                        : 'bg-white border-neutral-200'
                    }`}
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onOpenArticle(article)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onOpenArticle(article);
                        }
                      }}
                      className="flex gap-3 cursor-pointer"
                    >
                      <FallbackImage
                        src={article.imageUrls[0]}
                        alt={article.title}
                        loading="lazy"
                        className="w-[108px] h-[82px] rounded-[6px] shrink-0 object-cover"
                        fallbackClassName="w-[108px] h-[82px] rounded-[6px] shrink-0 object-contain p-2 bg-black"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold text-[#C8102E] font-telugu">
                          {article.isBreaking ? 'బ్రేకింగ్ · ' : ''}
                          {article.categoryNameTe}
                        </p>
                        <h3 className="mt-1 text-[14.5px] font-bold leading-snug line-clamp-3 font-telugu">
                          {article.title}
                        </h3>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[11px] truncate flex items-center gap-1 font-telugu ${
                          dark ? 'text-slate-400' : 'text-neutral-500'
                        }`}
                      >
                        <MapPin className="w-3 h-3 text-[#C8102E] shrink-0" />
                        <span className="truncate">{article.locationLabel}</span>
                        <span>· {article.publishedLabel}</span>
                      </span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleBookmark(article.id)}
                          aria-label="సేవ్"
                          className={`p-1.5 rounded-[4px] ${
                            isBookmarked
                              ? 'text-[#C8102E]'
                              : dark
                                ? 'text-slate-400'
                                : 'text-neutral-500'
                          }`}
                        >
                          <Bookmark
                            className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => onShare(article)}
                          aria-label="షేర్"
                          className={`p-1.5 rounded-[4px] ${
                            dark ? 'text-slate-400' : 'text-neutral-500'
                          }`}
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
