# Deployment

**Status:** built 2026-12-05 · **Feature:** `deployment` · skill `deploy`.

The app is four Lambforge lambdas, one app each, each described by the
`lambforge.yaml` in its folder. The project is YOURS: its id goes into
`lambforge.project.json` (empty in the starter).

| Lambda | Folder | Runtime (environment) | Reachable | Scale (from the yaml) |
|---|---|---|---|---|
| `api` | `apps/api` | `nodejs-graphql` | public: `https://functions.lambforge.com/<projectId>/api` (HTTP and WebSocket) | `minScale 1`, `maxScale 1` - always on |
| `scheduler` | `apps/scheduler` | `nodejs` | private; time trigger `daily`, `0 5 * * *` | `minScale 0`, `maxScale 1` - scale to zero |
| `mcp` | `apps/mcp` (yaml only) | `nodejs-graphql-mcp` | public: `https://functions.lambforge.com/<projectId>/mcp` | `minScale 1`, `maxScale 1` - always on |
| `web` | `apps/frontend` | `static-hosting` | public: `https://<projectId>-web.lambforge.app` (gcli prints `Site:`) | `minScale 1`, `maxScale 3` |

## The Free plan fit

What the yamls say (read 2026-12-05): three pods run all the time - `api`,
`mcp` and `web`, one each. The `scheduler` has no pod until its trigger
fires once a day; it is reaped `idleTimeout: 60` seconds after the run.
Requested at rest (`minCpu` / `minMemory`): api 50m / 96Mi, mcp 50m / 96Mi,
web 10m / 32Mi - 110m CPU and 224Mi in all; the scheduler adds 10m / 32Mi
while it runs.

What is NOT verified from this repo:

- The Free plan's limits. The api yaml's comment says "3 pods, 500m CPU /
  512Mi requested in all" (assumption - check your plan on the dashboard).
- Whether the scheduler's daily pod counts against a 3-pod limit while the
  other three run (verify on first deploy: read the scheduler log after
  05:00 UTC).
- `web` may scale to 3 pods under load (`maxScale: 3`). On a 3-pod plan,
  set `maxScale: 1` there if the platform refuses the deploy.

The api is ONE replica on purpose: live events go through process memory
(`PUBSUB=memory`). More replicas need NATS first (skill `grow`).

## How it works

`npm run deploy [-- <lambda>...]` = `scripts/deploy-lambdas.mjs`:

1. `npx gcli project:use <projectId>` FIRST, every time (the id from
   `lambforge.project.json`, or `LAMBFORGE_PROJECT_ID`) - a deploy never
   lands in whatever project the machine used last.
2. `npm run build:shared`.
3. Per lambda, in the order of `TARGETS`: api -> scheduler -> mcp -> web
   (the api first: the others call it, and mcp introspects it at start).
   For each: make the environment match the yaml's `environment:` block
   (create / update / leave), the app's own `npm run build`, `gcli
   lambda:create` the first time or `lambda:update`, then wait until the
   build log says succeeded (fails on `failed` or after 10 minutes).
4. The web app is built with `GRAPH_URL` (the api's `https` URL),
   `GRAPH_WS_URL` (the same route over `wss`), `MCP_URL`, plus the keys of an
   optional `web` object in `lambforge.project.json` (branding:
   `APP_NAME`, `APP_THEME`..., `theming.md`).
5. It prints the API, WebSocket and MCP addresses and a smoke-test command.

The URLs the script computes (`functionsUrl` from `lambforge.project.json`):

| | URL |
|---|---|
| API (GraphQL over HTTP) | `https://functions.lambforge.com/<projectId>/api` |
| WebSocket (subscriptions) | `wss://functions.lambforge.com/<projectId>/api` |
| MCP | `https://functions.lambforge.com/<projectId>/mcp` |

Verified 2026-12-05 against a deployed public `nodejs-graphql` lambda:
GraphQL answers at the route itself (`.../<route>/graphql` is a 404), and
the WebSocket is at the same route.

What ships: `apps/api/index.js` (the bundle of `src/main.ts`, with
`@starter/shared` inside; `@gapi/core`, `@rxdi/*`, `graphql`, `rxjs`... are
external - the runtime image ships them), `apps/scheduler/index.js`,
`apps/frontend/dist/`, and the mcp yaml. One lambda by hand:
`npm run deploy -- <lambda>` at the root.

## First-time setup

1. `npx gcli login`, `npx gcli project:list`, then put your project id into
   `lambforge.project.json` (`"projectId"`).
2. Check the plan: the runtime / builder image tags in the yamls must be
   allowed, and four environments must fit (`nodejs-graphql`, `nodejs`,
   `nodejs-graphql-mcp`, `static-hosting`).
3. Create the secret `environment` (dashboard -> Secrets). The api copies it
   into `process.env` before the bundle loads (`envSecrets`); the scheduler
   reads it with `context.getSecret('environment')`. mcp and web do not
   mount it.

   | Key | Read by | Required | Meaning |
   |---|---|---|---|
   | `NODE_ENV` | api | recommended: `production` | anything else serves the `/altair` playground (`isDevelopment()`); whether the runtime image sets it already is not verified |
   | `SERVICE_KEY` | api + scheduler | yes, for the daily job | a long random string; the scheduler sends it as `x-service-key`, the api makes that caller SYSTEM. Empty = nobody is SYSTEM, the daily job is refused |
   | `API_URL` | scheduler | yes | `https://functions.lambforge.com/<projectId>/api` - where it POSTs `runDailyJobs` |
   | `FIREBASE_PROJECT_ID` | api | no (default: the Lambforge accounts project `graphql-server-2ea53`) | whose ID tokens are accepted |
   | `PLATFORM_ADMIN_EMAIL` | api | no | comma-separated e-mails that are ADMIN (when verified) |
   | `MONGO_URI` | api | no - but without it data lives in memory and is LOST on every restart or deploy | MongoDB Atlas or the marketplace MongoDB plugin; it switches `PERSISTENCE` to `mongo` |
   | `KEEP_DONE_DAYS` | api | no (default 30) | the daily cleanup |
   | `PUBSUB`, `NATS_SERVER_URI` | api | only when growing | `PUBSUB=nats` + the NATS plugin, before raising `maxScale` (skill `grow`) |

   `APP_URL` and `APP_NAME` are read into `ENVIRONMENT` but nothing uses them
   yet. Changing a value restarts the lambdas that mount the secret - no
   redeploy.
4. `npm run deploy`.
5. Add the site's host to the Firebase project's authorized domains (sign-in
   answers `auth/unauthorized-domain` otherwise).

A custom name (`<name>.lambforge.app`): a `domains:` block in
`apps/frontend/lambforge.yaml` (the `lambforge` skill).

## CI

- `.github/workflows/tests.yml` - every push: lint, types, specs, API e2e,
  changelog check, browser e2e (traces of failures uploaded).
- `.github/workflows/lambforge-deploy.yml` - push to `main`: deploys the
  lambdas whose folder changed (`apps/api/` -> `api` + `mcp`,
  `apps/scheduler/` -> `scheduler`, `apps/mcp/` -> `mcp`, `apps/frontend/`
  -> `web`; `packages/shared/`, the lockfile, the project file, the deploy
  script or the workflow itself = all). A push that touches no lambda
  (docs, skills) deploys nothing: the pick step says `skip=true`, because an
  EMPTY list means ALL to `deploy-lambdas.mjs`. Then it smoke-tests the api
  (`{ viewer { role } }` on `/<projectId>/api` -> `GUEST`). Needs the
  repository variable `LAMBFORGE_PROJECT_ID` and the secret
  `LAMBFORGE_API_TOKEN` (a CI/CD token); skipped until the variable exists,
  and for a commit message with `[ci-skip]`. Manual run: name the lambdas
  (`api scheduler mcp web`) or leave empty for all.

## How to test

```bash
npx gcli validate        # every yaml: 0 errors
npm run verify
```

After a deploy:

```bash
curl -s -X POST https://functions.lambforge.com/<projectId>/api \
  -H 'content-type: application/json' -d '{"query":"{ viewer { role } }"}'   # {"data":{"viewer":{"role":"GUEST"}}}
```

The scheduler is private: read its `[scheduler]` log after 05:00 UTC
(`npx gcli lambda:log --name scheduler`).

## How to debug

| Symptom | Look at |
|---|---|
| `No project id` | `lambforge.project.json` / `LAMBFORGE_PROJECT_ID` |
| A create fails on a limit | the plan: image tags, environments, pod count, scale values |
| `<name>: build failed` | the printed log tail; `npx gcli lambda:build:log --name <name>` |
| The site loads but every call fails | the bundle's `GRAPH_URL` (built without the project id); the CORS preflight (`config.ts`); the curl above |
| Everything is gone after a deploy | no `MONGO_URI` in the secret (`[database] in-memory persistence` in the log) |
| The api pod never becomes ready | `MONGO_URI` wrong or unreachable (`connection-modules.md`); with `PUBSUB=nats`, NATS unreachable |
| Mutations work, live updates do not | `GRAPH_WS_URL` in the bundle; more than one replica without NATS (`subscriptions.md`) |
| `the environment secret needs API_URL and SERVICE_KEY` | the scheduler's log: add them |
| The scheduler logs `Sign in required` | its `SERVICE_KEY` differs from the api's, or `API_URL` points elsewhere |
| The mcp lambda refuses `mcpGraph: api` | `assistant.md`, "an assumption" |
| An assistant does not see a new field | redeploy `mcp` (it reads the schema at pod start) |
