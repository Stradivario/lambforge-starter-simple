---
name: deploy
description: Build and deploy this repo to Lambforge - your project id in lambforge.project.json, `npx gcli project:use` first, four lambdas (api, scheduler, mcp, web), scripts/deploy-lambdas.mjs, the URLs it computes, the Free plan fit, the `environment` secret (changing a value restarts the lambdas, no redeploy), MongoDB (Atlas or the plugin), first-time setup, CI, smoke tests, lambforge.yaml as the source of truth. USE BEFORE deploying, changing a lambforge.yaml (scaling, secrets, runtime image, trigger), setting up CI, or when a deploy or a build fails.
---

# Deploy

Doc: `docs/features/deployment.md`. Platform: the `lambforge` skill
(`deploy.md`, `yaml.md`, `static.md`, `config.md`, `domains.md`).

**Your project** goes into `lambforge.project.json` (`projectId`, empty in
the starter) or `LAMBFORGE_PROJECT_ID`. Before ANY `gcli` command:
`npx gcli project:use <your project id>` - gcli remembers the last project
of the machine. `npm run deploy` does it itself, first thing, and refuses
to run without an id.

| Lambda | Folder | Runtime | Network | Scale |
|---|---|---|---|---|
| `api` | `apps/api` | `nodejs-graphql` | public - queries, mutations AND the WebSocket | 1 / 1 (always on; one replica: memory pub/sub) |
| `scheduler` | `apps/scheduler` | `nodejs` | private, time trigger `0 5 * * *` | 0 / 1 (scale to zero) |
| `mcp` | `apps/mcp` (yaml only) | `nodejs-graphql-mcp` | public - AI assistants | 1 / 1 (always on) |
| `web` | `apps/frontend` | `static-hosting` | public - the site | 1 / 3 |

Three pods at rest (api, mcp, web) - sized for the Free plan (the api
yaml's comment says 3 pods, 500m CPU / 512Mi; check your plan with MCP
`GetProjectEntitlement` - assumption until checked).

## Deploy

```bash
npx gcli validate                 # every lambforge.yaml
npm run verify                    # lint, types, specs, API e2e, changelog
npm run deploy                    # all four, in order, waiting for each build
npm run deploy -- api mcp         # only these
```

`scripts/deploy-lambdas.mjs`: `gcli project:use`, `npm run build:shared`,
then per lambda in `TARGETS` order - `api`, `scheduler`, `mcp`, `web` (the
api first: the others call it, mcp introspects it at start): environment
(created / updated from the yaml's `environment:` block) -> the app's
`npm run build` -> `lambda:create` or `lambda:update` -> waits until the
platform build succeeded (10 minutes at most).

The URLs it computes (`functionsUrl` of `lambforge.project.json`):

| | |
|---|---|
| `GRAPH_URL` (API) | `https://functions.lambforge.com/<projectId>/api` |
| `GRAPH_WS_URL` (WebSocket) | `wss://functions.lambforge.com/<projectId>/api` |
| `MCP_URL` | `https://functions.lambforge.com/<projectId>/mcp` |

Verified 2026-12-05 on a deployed public `nodejs-graphql` lambda: GraphQL
answers at the route itself (`.../api/graphql` is a 404) and the WebSocket
is at the same route. The web app is built with these three plus the
optional `web` object of `lambforge.project.json` (`APP_NAME`,
`FIREBASE_*`... at build time).

After a schema change: deploy `api` AND `mcp` (it reads the schema at pod
start). The web app only through the root script (it needs the URLs).

## First time

1. `npx gcli login` (the person runs it), `npx gcli project:list`, the id into
   `lambforge.project.json`, `npx gcli project:use <id>`.
2. MCP `GetProjectEntitlement`: fit `scaleOptions` to the plan (pods, CPU,
   memory, allowed image tags).
3. Secret `environment` (MCP `CreateSecretMap`, values on the dashboard's
   Secrets page). The api mounts it with `envSecrets` (copied into
   `process.env`); the scheduler reads it with `context.getSecret`:

   | Key | Value |
   |---|---|
   | `SERVICE_KEY` | `openssl rand -hex 24` - the scheduler's proof (SYSTEM); empty = the daily job is refused |
   | `API_URL` | `https://functions.lambforge.com/<projectId>/api` - where the scheduler POSTs `runDailyJobs` |
   | `FIREBASE_PROJECT_ID` | optional: the accounts project - the same one the web build signs in with (default `graphql-server-2ea53`) |
   | `PLATFORM_ADMIN_EMAIL` | optional: who is ADMIN (verified e-mails, comma separated) |
   | `MONGO_URI` | optional, but without it data is in memory and LOST on every restart / deploy: MongoDB Atlas or the `mongodb-plugin` |
   | `NODE_ENV` | `production` recommended (else the `/altair` playground is served; whether the runtime sets it is unverified) |
   | `KEEP_DONE_DAYS` | optional (30) |
   | `PUBSUB`, `NATS_SERVER_URI` | only when growing to more replicas (skill `grow`) |
4. `npm run deploy`. Give the person the `Site:` URL of `web`.
5. The Firebase project -> Authentication -> authorized domains: EVERY host
   the site is opened on, or sign-in answers `auth/unauthorized-domain`.
6. Check `mcpGraph: api` took (the `mcp` pod is up, a client lists
   `GetMe`): it is an unverified assumption (`docs/features/assistant.md`).

**Changing a secret value** restarts every lambda that mounts it - no
redeploy. A yaml edit (which secrets, scaling, trigger) needs one.

## CI

`.github/workflows/lambforge-deploy.yml` (push to `main`) runs
`node scripts/deploy-lambdas.mjs <picked lambdas>`: `apps/api/` -> `api`
+ `mcp` (it reads the schema at start), `apps/scheduler/` -> `scheduler`,
`apps/mcp/` -> `mcp`, `apps/frontend/` -> `web`; `packages/shared/`, the
lockfile, the project file, the deploy script or the workflow = all. A
push that touches no lambda (docs, skills) deploys nothing: the pick step
says `skip=true`, because an EMPTY list means ALL to `deploy-lambdas.mjs`.
Then a smoke test (`{ viewer { role } }` on `/<projectId>/api` -> `GUEST`).
It needs the repository variable `LAMBFORGE_PROJECT_ID` and the secret
`LAMBFORGE_API_TOKEN` (a CI/CD token), and is skipped until the variable
exists or for a commit message with `[ci-skip]`. A new lambda: a pick line
there and an entry in `TARGETS`. `.github/workflows/tests.yml` runs the
tests on every push (no services needed).

gcli everywhere as `npx gcli` (the repo's own devDependency) - never
`npx @gapi/gcli`, never a bare `gcli`.

## Rules

- `lambforge.yaml` is the source of truth for route, scaling, secrets,
  trigger and runtime image; its comments carry the reasons.
- `api` stays `maxScale: 1` while `PUBSUB=memory`.
- A failed build must stop the deploy: the previous artifact would ship.
- Keep `options.bundler.external` equal to what the runtime image provides.
- Never commit `dist/`, `index.js`, `.env`. Secrets never in a yaml, a
  commit or the chat.
- Never say "deployed" without the build finished and a smoke test:

  ```bash
  P=<your project id>; A=https://functions.lambforge.com/$P/api
  curl -s -X POST $A -H 'content-type: application/json' -d '{"query":"{ viewer { role } }"}'  # GUEST
  curl -s -X POST $A -H 'content-type: application/json' -d '{"query":"{ todos { id } }"}'     # Sign in required
  curl -sI https://$P-web.lambforge.app/                                                       # 200 text/html
  ```
- The scheduler is private: its first proof is the `[scheduler]` log after
  05:00 UTC (`npx gcli lambda:log --name scheduler`).

## Debug

`npx gcli lambda:build:log --name <n>` (the `Status:` line),
`npx gcli lambda:log --name <n>`; MCP `GetLambdaBuildStatus`, `GetLambdaLogs`.

| Symptom | Cause |
|---|---|
| `No project id` | `lambforge.project.json` `projectId` empty and no `LAMBFORGE_PROJECT_ID` |
| `Unknown lambda in ...` | a name that is not in `TARGETS` (api, scheduler, mcp, web) |
| A create fails on a limit | the plan: pods, image tags, scale values |
| Data disappears / `[database] in-memory persistence` | no `MONGO_URI` in the secret |
| `not primary and secondaryOk=false` | MongoDB replica set behind one address (skill `data-access`) |
| Everyone is GUEST | `FIREBASE_PROJECT_ID` differs from the web build's project |
| The deployed page: every request fails | the CORS list in `apps/api/src/config.ts`; `GRAPH_URL` in the bundle |
| Live updates do not arrive | `GRAPH_WS_URL`; more than one api replica without NATS |
| The scheduler: `the environment secret needs API_URL and SERVICE_KEY` | the secret lacks them |
| The scheduler: `Sign in required` | `SERVICE_KEY` differs from the api's |
| The mcp lambda refuses `mcpGraph: api` | add a gateway (skill `grow`, `docs/features/assistant.md`) |
