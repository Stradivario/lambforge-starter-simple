## 2026-12-05 - repo: One lambda: the whole API (queries, mutations, subscriptions) in apps/api, a cron scheduler, a yaml-only MCP server and the web app

**Feature:** repo · **Type:** feat

- The starter is cut down from lambforge-starter to ONE public GraphQL
  lambda, `apps/api`: queries, mutations and the WebSocket subscriptions
  (`todoChanged`) in one app (`src/app/{base,database,auth,account,forms,todos}`),
  relative imports, no gateway, no `packages/server`. Each request and each
  socket proves itself with its own Firebase token; no `user` header is
  trusted. Pub/sub in memory (`maxScale: 1`); data in memory unless
  `MONGO_URI` is set (`base/constants.ts`) - the first deploy needs nothing
  else. Removed: the notification pipeline (bell, e-mail, push, outbox),
  the audit trail, the admin panel and announcements, the PWA, the todo
  `remind` field.
- `apps/scheduler` calls `mutation { runDailyJobs { date removed } }` on the
  api with `x-service-key` (SYSTEM may call nothing else); the job
  (`todos/todos.jobs.ts`) deletes todos done more than KEEP_DONE_DAYS ago.
- `apps/mcp`: `mcpGraph: api` (ASSUMPTION, unverified: the platform recipe
  names a federation lambda there - docs/features/assistant.md).
- `apps/frontend`: shell, sign-in (two-step), themes, languages, dynamic
  forms, todos with live changes, welcome, not-found. Playwright runs its
  own Parcel on :1240 (`.e2e-dist`, `.parcel-cache-e2e`).
- Deploy: `scripts/deploy-lambdas.mjs` = api, scheduler, mcp, web; the api's
  URL is its route (`/<projectId>/api`, HTTP and WebSocket - checked
  2026-12-05 on a deployed public nodejs-graphql lambda); CI picks only
  changed lambdas and smoke-tests the api.
- Two starters: `starter-sync.json` + `scripts/sync-check.mjs` (also in
  lambforge-starter) list and compare the files both share;
  `npm run sync:check`, a warning in `verify`. Skill `grow`: when and how to
  move to lambforge-starter's shape. Docs, handbook and skills describe the
  one-lambda app.
- **Test:** `npm run verify` (lint, typecheck, unit specs, the API e2e
  against the built bundle: auth incl. a forged `user` header and the CORS
  preflight, todos, live changes, the daily job), `npm run e2e:frontend`,
  `npm run sync:check` with ../lambforge-starter checked out.
- **Debug:** api log `[database] in-memory persistence` = no MONGO_URI
  (data lost on restart); `[auth] rejected token` = wrong
  FIREBASE_PROJECT_ID; the scheduler's "Sign in required" = SERVICE_KEY
  differs; a live change missing on a device after raising maxScale =
  PUBSUB=nats needed (skill `grow`).
- **Verification:** see the commit - verify and the browser suite run
  before it.
