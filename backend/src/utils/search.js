// Text search that ignores case, accents, Arabic diacritics and the usual Arabic spelling
// variants, and reads Arabic-Indic digits as Western ones: "بانوراما ٥٠٢" matches "بانوراما 502".

const ARABIC_DIGITS = /[٠-٩]/g;

export function searchKey(text) {
  return String(text ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '') // accents, tashkeel, tatweel
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627') // آ أ إ ٱ → ا
    .replace(/\u0649/g, '\u064a') // ى → ي
    .replace(/\u0629/g, '\u0647') // ة → ه
    .replace(ARABIC_DIGITS, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .toLowerCase();
}

// True when `query` appears in any language of a LocalizedText value.
export const matchesText = (lt, query) => Object.values(lt ?? {}).some((text) => searchKey(text).includes(searchKey(query)));
