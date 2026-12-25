// The app's configuration: read once from the environment, validated with zod, then frozen.
//
// A missing or malformed variable stops the process at start with a clear message,
// instead of failing later in the middle of a request.
//
// The one .env at the repo root serves Docker Compose and every app. Variables already set
// in the environment win (Docker, CI). Under NODE_ENV=test the app talks to
// DATABASE_URL_TEST, so a test run can never touch the development database.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadEnv } from 'dotenv';
import { z } from 'zod';

const backendDir = fileURLToPath(new URL('../../', import.meta.url));
loadEnv({ path: path.join(backendDir, '../.env'), quiet: true });

const port = z.coerce.number().int().min(1).max(65535);
const secret = z.string().trim().min(32, 'must be at least 32 characters');
// Values copied from .env.example still contain this marker. The repo is public, so a
// published placeholder must never become a production secret.
const PLACEHOLDER = 'change-me';

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),

    DATABASE_URL: z.string().trim().min(1, 'is required'),
    DATABASE_URL_TEST: z.string().trim().optional(),
    DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),

    BACKEND_PORT: port.default(4000),
    // Reduced to its origin ("https://site.com/" → "https://site.com"): CORS compares it exactly.
    FRONTEND_ORIGIN: z
      .url()
      .default('http://localhost:3000')
      .transform((url) => new URL(url).origin),
    // Proxies between the visitor and the app (Nginx, a load balancer...). Getting it right
    // makes req.ip the visitor's real address, which per-visitor rate limits depend on.
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),

    JWT_ACCESS_SECRET: secret.optional(),
    ACCESS_TOKEN_TTL: z.string().trim().regex(/^\d+[smhd]$/, 'must look like 15m, 1h or 7d').default('15m'),
    REFRESH_TOKEN_DAYS: z.coerce.number().int().min(1).max(90).default(7),

    UPLOAD_DIR: z.string().trim().default('./uploads'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'test' && !env.DATABASE_URL_TEST) {
      ctx.addIssue({ code: 'custom', path: ['DATABASE_URL_TEST'], message: 'is required when NODE_ENV=test' });
    }
    if (env.NODE_ENV !== 'production') return;
    if (!env.JWT_ACCESS_SECRET) {
      ctx.addIssue({ code: 'custom', path: ['JWT_ACCESS_SECRET'], message: 'is required in production' });
    } else if (env.JWT_ACCESS_SECRET.includes(PLACEHOLDER)) {
      ctx.addIssue({ code: 'custom', path: ['JWT_ACCESS_SECRET'], message: `still has the "${PLACEHOLDER}" example value; generate a random one` });
    }
  });

// Validates raw environment variables. Returns { config, problems }: `problems` lists one
// readable line per invalid variable, and `config` is null when there are any.
export function parseEnv(source) {
  // Empty strings count as "not set", so `KEY=` in .env falls back to the default.
  const raw = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
  const parsed = EnvSchema.safeParse(raw);
  if (!parsed.success) {
    return { config: null, problems: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`) };
  }
  return { config: toConfig(parsed.data), problems: [] };
}

function toConfig(env) {
  const isTest = env.NODE_ENV === 'test';
  return Object.freeze({
    nodeEnv: env.NODE_ENV,
    isProduction: env.NODE_ENV === 'production',
    isTest,
    logLevel: env.LOG_LEVEL ?? (isTest ? 'silent' : 'info'),

    databaseUrl: isTest ? env.DATABASE_URL_TEST : env.DATABASE_URL,
    dbPoolMax: env.DB_POOL_MAX,

    port: env.BACKEND_PORT,
    frontendOrigin: env.FRONTEND_ORIGIN,
    trustProxyHops: env.TRUST_PROXY_HOPS,

    // Outside production a missing secret is allowed (P3 generates a per-process one).
    jwtAccessSecret: env.JWT_ACCESS_SECRET ?? null,
    accessTokenTtl: env.ACCESS_TOKEN_TTL,
    refreshTokenDays: env.REFRESH_TOKEN_DAYS,

    uploadDir: path.resolve(backendDir, env.UPLOAD_DIR),
  });
}

const { config: loaded, problems } = parseEnv(process.env);
if (problems.length) {
  console.error(`Invalid environment configuration:\n${problems.map((line) => `  - ${line}`).join('\n')}`);
  process.exit(1);
}

export const config = loaded;
