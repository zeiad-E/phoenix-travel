import { DEFAULT_LANG, SUPPORTED_LANGS } from '../config/constants.js';

const supported = new Set(SUPPORTED_LANGS);

// "fr;q=1, ar-EG;q=0.9, en;q=0.5" → the supported language with the highest q ("ar").
function fromAcceptLanguage(header) {
  if (!header) return null;
  const ranked = header
    .split(',')
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(';');
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      return { lang: tag.split('-')[0].toLowerCase(), q: q ? Number(q.slice(2)) : 1, index };
    })
    .filter(({ lang, q }) => supported.has(lang) && q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  return ranked[0]?.lang ?? null;
}

// Sets req.lang, the language public responses are localized into:
// ?lang= first, then the Accept-Language header, then English.
export function lang() {
  return (req, res, next) => {
    const asked = req.query.lang;
    req.lang = typeof asked === 'string' && supported.has(asked) ? asked : (fromAcceptLanguage(req.get('accept-language')) ?? DEFAULT_LANG);
    res.vary('Accept-Language');
    res.set('Content-Language', req.lang);
    next();
  };
}
