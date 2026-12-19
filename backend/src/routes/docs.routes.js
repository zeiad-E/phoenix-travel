import { readFileSync } from 'node:fs';
import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { parse } from 'yaml';

const specFile = new URL('../../docs/openapi.yaml', import.meta.url);
const specText = readFileSync(specFile, 'utf8');
const spec = parse(specText);

// Mounted at /api/docs: Swagger UI, plus the raw spec at /api/docs/openapi.yaml.
export function docsRoutes() {
  const router = Router();
  router.get('/openapi.yaml', (_req, res) => res.type('application/yaml').send(specText));
  router.use('/', swaggerUi.serveFiles(spec), swaggerUi.setup(spec, { customSiteTitle: 'Phoenix Travel API' }));
  return router;
}
