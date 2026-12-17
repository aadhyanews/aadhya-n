export const TELUGU_FONT_IDS = [
  'noto-sans-telugu',
  'noto-serif-telugu',
  'anek-telugu',
  'tiro-telugu',
  'mandali',
  'ramabhadra',
  'mallanna',
  'ntr',
  'baloo-tammudu-2',
] as const;

export type TeluguFontId = (typeof TELUGU_FONT_IDS)[number];

export interface TeluguFontOption {
  id: TeluguFontId;
  labelEn: string;
  labelTe: string;
  styleNote: string;
  cssFamily: string;
  canvasFamily: string;
  cssClass: string;
  hasBoldWeight: boolean;
  sampleTe: string;
}

export const DEFAULT_TELUGU_FONT_ID: TeluguFontId = 'noto-sans-telugu';

export const TELUGU_FONTS: readonly TeluguFontOption[] = [
  {
    id: 'noto-sans-telugu',
    labelEn: 'Noto Sans Telugu',
    labelTe: 'నోటో సాన్స్ (డిఫాల్ట్)',
    styleNote: 'Modern News Sans',
    cssFamily: '"Noto Sans Telugu", "Plus Jakarta Sans", sans-serif',
    canvasFamily: 'Noto Sans Telugu',
    cssClass: 'font-te-noto-sans-telugu',
    hasBoldWeight: true,
    sampleTe: 'తాజా వార్తలు — ఆధ్య న్యూస్',
  },
  {
    id: 'noto-serif-telugu',
    labelEn: 'Noto Serif Telugu',
    labelTe: 'నోటో సెరిఫ్',
    styleNote: 'Classic Editorial Serif',
    cssFamily: '"Noto Serif Telugu", "Noto Sans Telugu", serif',
    canvasFamily: 'Noto Serif Telugu',
    cssClass: 'font-te-noto-serif-telugu',
    hasBoldWeight: true,
    sampleTe: 'తాజా వార్తలు — ఆధ్య న్యూస్',
  },
  {
    id: 'anek-telugu',
    labelEn: 'Anek Telugu',
    labelTe: 'అనేక్ తెలుగు',
    styleNote: 'Crisp Headline Sans',
    cssFamily: '"Anek Telugu", "Noto Sans Telugu", sans-serif',
    canvasFamily: 'Anek Telugu',
    cssClass: 'font-te-anek-telugu',
    hasBoldWeight: true,
    sampleTe: 'తాజా వార్తలు — ఆధ్య న్యూస్',
  },
  {
    id: 'tiro-telugu',
    labelEn: 'Tiro Telugu',
    labelTe: 'టిరో తెలుగు',
    styleNote: 'Broadsheet Print Serif',
    cssFamily: '"Tiro Telugu", "Noto Serif Telugu", serif',
    canvasFamily: 'Tiro Telugu',
    cssClass: 'font-te-tiro-telugu',
    hasBoldWeight: false,
    sampleTe: 'తాజా వార్తలు — ఆధ్య న్యూస్',
  },
  {
    id: 'mandali',
    labelEn: 'Mandali',
    labelTe: 'మండలి',
    styleNote: 'Newspaper Body',
    cssFamily: '"Mandali", "Noto Sans Telugu", sans-serif',
    canvasFamily: 'Mandali',
    cssClass: 'font-te-mandali',
    hasBoldWeight: false,
    sampleTe: 'తాజా వార్తలు — ఆధ్య న్యూస్',
  },
  {
    id: 'ramabhadra',
    labelEn: 'Ramabhadra',
    labelTe: 'రామభద్ర',
    styleNote: 'Bold Breaking Display',
    cssFamily: '"Ramabhadra", "Noto Sans Telugu", sans-serif',
    canvasFamily: 'Ramabhadra',
    cssClass: 'font-te-ramabhadra',
    hasBoldWeight: false,
    sampleTe: 'తాజా వార్తలు — ఆధ్య న్యూస్',
  },
  {
    id: 'mallanna',
    labelEn: 'Mallanna',
    labelTe: 'మల్లన్న',
    styleNote: 'Compact Short-News',
    cssFamily: '"Mallanna", "Noto Sans Telugu", sans-serif',
    canvasFamily: 'Mallanna',
    cssClass: 'font-te-mallanna',
    hasBoldWeight: false,
    sampleTe: 'తాజా వార్తలు — ఆధ్య న్యూస్',
  },
  {
    id: 'ntr',
    labelEn: 'NTR',
    labelTe: 'ఎన్టీఆర్',
    styleNote: 'Traditional Crisp',
    cssFamily: '"NTR", "Noto Sans Telugu", sans-serif',
    canvasFamily: 'NTR',
    cssClass: 'font-te-ntr',
    hasBoldWeight: false,
    sampleTe: 'తాజా వార్తలు — ఆధ్య న్యూస్',
  },
  {
    id: 'baloo-tammudu-2',
    labelEn: 'Baloo Tammudu 2',
    labelTe: 'బాలు తమ్ముడు 2',
    styleNote: 'Rounded Feature',
    cssFamily: '"Baloo Tammudu 2", "Noto Sans Telugu", sans-serif',
    canvasFamily: 'Baloo Tammudu 2',
    cssClass: 'font-te-baloo-tammudu-2',
    hasBoldWeight: true,
    sampleTe: 'తాజా వార్తలు — ఆధ్య న్యూస్',
  },
] as const;

const FONT_MAP = new Map<TeluguFontId, TeluguFontOption>(
  TELUGU_FONTS.map((font) => [font.id, font])
);

export const ALLOWED_TELUGU_FONT_CLASSES = new Set<string>(
  TELUGU_FONTS.map((font) => font.cssClass)
);

export function isValidTeluguFontId(value: unknown): value is TeluguFontId {
  return typeof value === 'string' && FONT_MAP.has(value as TeluguFontId);
}

export function normalizeTeluguFontId(value: unknown): TeluguFontId {
  return isValidTeluguFontId(value) ? value : DEFAULT_TELUGU_FONT_ID;
}

export function getTeluguFont(id?: string | null): TeluguFontOption {
  if (id && isValidTeluguFontId(id)) {
    return FONT_MAP.get(id)!;
  }
  return FONT_MAP.get(DEFAULT_TELUGU_FONT_ID)!;
}

export function getTeluguFontClass(id?: string | null): string {
  return getTeluguFont(id).cssClass;
}

export function applyTeluguFontToDocument(id?: string | null): void {
  if (typeof document === 'undefined') return;
  const font = getTeluguFont(id);
  document.documentElement.setAttribute('data-telugu-font', font.id);
}

export async function loadTeluguFontForCanvas(id?: string | null): Promise<TeluguFontOption> {
  const font = getTeluguFont(id);
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      const weights = font.hasBoldWeight ? ['400', '700'] : ['400'];
      await Promise.all(
        weights.map((w) => document.fonts.load(`${w} 40px "${font.canvasFamily}"`, 'ఆధ్య న్యూస్'))
      );
    } catch {
      // Fall back silently if the browser rejects custom font loading
    }
  }
  return font;
}
