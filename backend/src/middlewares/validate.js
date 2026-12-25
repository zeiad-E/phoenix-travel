import { badRequest } from '../utils/httpError.js';

const PARTS = ['params', 'query', 'body'];

// PostgreSQL cannot store the NUL character: without this check it would end in a 500.
const hasNul = (value) =>
  typeof value === 'string' ? value.includes('\0') : value !== null && typeof value === 'object' && Object.values(value).some(hasNul);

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
      if (hasNul(req[part])) {
        details.push({ path: part, message: 'contains a character that cannot be saved' });
        continue;
      }
      const result = schema.safeParse(req[part] ?? {});
      if (result.success) {
        valid[part] = result.data;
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
