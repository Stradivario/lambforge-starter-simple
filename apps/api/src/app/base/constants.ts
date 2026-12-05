export const isDevelopment = () => process.env.NODE_ENV !== 'production';

export type Persistence = 'memory' | 'mongo';
export type PubSub = 'nats' | 'memory';

/**
 * Everything the app reads from the environment, in one place. Deployed, the
 * values come from the `environment` secret (lambforge.yaml `envSecrets`
 * copies it into process.env before this file loads); locally from `.env`.
 */
export const ENVIRONMENT = {
  GRAPHQL_API_ENDPOINT: process.env.GRAPHQL_API_ENDPOINT ?? '/graphql',
  GRAPHQL_API_PORT: Number(process.env.GRAPHQL_API_PORT) || 9000,
  /**
   * Where data lives. `mongo` when a MONGO_URI is given (the `environment`
   * secret: MongoDB Atlas or the marketplace MongoDB plugin), otherwise
   * `memory`: kept in the process, LOST on every restart or deploy - fine
   * to try the app, never for real data. PERSISTENCE overrides both.
   */
  PERSISTENCE: (process.env.PERSISTENCE ??
    (process.env.MONGO_URI ? 'mongo' : 'memory')) as Persistence,
  MONGO_URI: process.env.MONGO_URI ?? 'mongodb://localhost:27017/starter',
  /**
   * How published events reach subscribers. `memory` (the default): this
   * process only - right for ONE replica (lambforge.yaml maxScale 1).
   * `nats` (the marketplace NATS plugin): every replica shares events -
   * set it before raising maxScale (skill `grow`).
   */
  PUBSUB: (process.env.PUBSUB ?? 'memory') as PubSub,
  NATS_SERVER_URI: process.env.NATS_SERVER_URI ?? 'nats://localhost:4222',
  NATS_SERVER_NAME: process.env.NATS_SERVER_NAME ?? 'starter-api',
  NATS_SERVER_LOGGING: process.env.NATS_SERVER_LOGGING === 'true',
  // No NATS within this time at startup -> the app does not start (pod fails).
  NATS_STARTUP_TIMEOUT_MS: Number(process.env.NATS_STARTUP_TIMEOUT_MS ?? 30000),
  /** The web app's address. */
  APP_URL: (process.env.APP_URL ?? 'http://localhost:1234').replace(/\/$/, ''),
  APP_NAME: process.env.APP_NAME ?? 'Lambforge starter',
  /** Done todos older than this many days are deleted by the daily job. */
  KEEP_DONE_DAYS: Number(process.env.KEEP_DONE_DAYS ?? 30),
  /** `YYYY-MM-DD`: freezes "today" (the e2e suite; never set in production). */
  FIXED_TODAY: process.env.FIXED_TODAY ?? '',
};

/** Today as `YYYY-MM-DD` (UTC). The only clock the services read. */
export const today = (): string =>
  ENVIRONMENT.FIXED_TODAY || new Date().toISOString().slice(0, 10);

/** Now as an ISO string; on a frozen day, noon of it. */
export const now = (): string =>
  ENVIRONMENT.FIXED_TODAY
    ? `${ENVIRONMENT.FIXED_TODAY}T12:00:00.000Z`
    : new Date().toISOString();
