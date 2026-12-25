import { badRequest } from '../utils/httpError.js';

const PARTS = ['params', 'query', 'body'];

// The fields that hold a NUL character. PostgreSQL cannot store it: without this check it would
// end in a 500.
function nulPaths(value, path) {
  if (typeof value === 'string') return value.includes('\0') ? [path] : [];
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, inner]) => nulPaths(inner, `${path}.${key}`));
}

// Checks the request against zod schemas, e.g. validate({ params: IdParam, body: CreateItem }).
// Parsed values (coerced, defaults applied, unknown keys dropped) go on req.valid.params,
// req.valid.query and req.valid.body; controllers read only those, never raw req.body.
// Every problem in every part is reported at once as 400 VALIDATION_FAILED.
export function validate(schemas) {
  return (req, _res, next) => {
    const valid = {};
    const details = [];

    for (const part of PARTS) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part] ?? {});
      if (result.success) {
        valid[part] = result.data;
        for (const path of nulPaths(result.data, part)) details.push({ path, message: 'contains a character that cannot be saved' });
      } else {
        for (const issue of result.error.issues) {
          details.push({ path: [part, ...issue.path].join('.'), message: issue.message });
        }
      }
    }

    if (details.length) return next(badRequest('VALIDATION_FAILED', 'Some fields are invalid.', details));
    req.valid = valid;
    return next();
  };
}
