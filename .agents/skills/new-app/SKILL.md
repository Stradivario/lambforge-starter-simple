---
name: new-app
description: Turn this starter into a real application - right after cloning (rename.mjs, your Lambforge project id, the `environment` secret, first deploy), replace the `todos` example with the app's first domain (the exact files it spans across apps/api / packages/shared / frontend / e2e / mcp / scheduler), add another lambda (a REST webhook, a cron job). USE WHEN starting a new product from this repo, right after cloning it, or when adding a new app under apps/.
---

# Start a new app from the starter

## Right after cloning

```bash
git clone <starter> my-app && cd my-app
node tools/setup/rename.mjs my-app "My App"   # scope @my-app/*, display name, db name (--dry-run first)
npm install                                   # regenerates the lockfile
cp apps/api/.env.example apps/api/.env
npm run build:shared
npm start                                     # api :9000 (/altair) + web :1234 - nothing else to run
npm run verify && npm run e2e:frontend        # green before changing anything
```

Then (skill `deploy`, "First time"):

1. Your project id into `lambforge.project.json` (`projectId`), then
   `npx gcli project:use <your project id>`.
2. The secret `environment`: `SERVICE_KEY`, `API_URL`
   (`https://functions.lambforge.com/<projectId>/api`), and `MONGO_URI` to
   keep data (Atlas or the `mongodb-plugin`); optional
   `FIREBASE_PROJECT_ID`, `PLATFORM_ADMIN_EMAIL`, `NODE_ENV=production`.
3. `npm run deploy`; the site's host into the Firebase project's
   authorized domains.
4. Your own Firebase project (optional): `FIREBASE_*` in the `web` object of
   `lambforge.project.json` (build time) and `FIREBASE_PROJECT_ID` in the
   secret (skill `auth-permissions`).
5. Branding: `APP_NAME`, `APP_THEME`, `APP_PRIMARY`... (skill `theming`).

## Shape the product before the code

1. Write `docs/features/<feature>.md` for the first domain: who uses it,
   the entities, who may see what, the screens.
2. Decide the tenant model now. `todos` is owner-scoped (`userId`). Data
   shared by a group of people needs workspaces + members + an access check
   in every service - retrofitting it is expensive.
3. Build the first domain end to end (skill `add-feature`), then delete
   the example below. `npm run verify` + `npm run e2e:frontend` show what
   is left.

## The `todos` example - every file it spans

**API** (`apps/api`)
- `src/app/todos/`: `index.ts`, `todos.module.ts`, `todos.types.ts`,
  `todos.controller.ts` (with `runDailyJobs`), `todos.subscription.ts`,
  `todos.service.ts`, `todos.records.ts`, `todos.jobs.ts`.
- `src/app.module.ts` (`TodosModule`), `eslint.config.mjs` (`app/todos` in
  `domains`).
- `src/app/base/constants.ts` (`KEEP_DONE_DAYS`),
  `src/app/database/database.tokens.ts` (`'todos'` in `COLLECTIONS`),
  `src/app/database/mongo-stores.ts` (`INDEXES.todos`),
  `src/app/database/memory-stores.spec.ts` (uses the name `todos`).
- `src/app/auth/permissions/user.ts` (the todo fields),
  `system.ts` (`runDailyJobs`), `permissions.spec.ts`.
- `src/app/forms/forms.controller.ts` (the `name` argument's description).
- `.env.example` (`KEEP_DONE_DAYS`).
- **Keep the daily job**: `runDailyJobs` and its `JobReport` are what the
  scheduler calls - move them to your domain and change
  `apps/scheduler/src/main.ts` (`RUN_DAILY_JOBS`, `JobReport`, the log
  line) + `main.spec.ts` with them.

**API e2e** (`apps/api/e2e`) - `todos.e2e-spec.ts`,
`subscriptions.e2e-spec.ts` (a todo change), the todo constants in
`support/scenario.ts`, the todo / daily-job cases in `auth.e2e-spec.ts`.

**Shared** (`packages/shared/src`) - `todos/` (+ `todos.spec.ts`) and its
export in `index.ts`; `TODO_FORM` in `forms/index.ts` (+ `forms.spec.ts`)
and the `todo.*` texts in `forms/texts.ts`; `thing.todo` in
`i18n/messages.ts` (+ `i18n.spec.ts`). Then `npm run introspect` +
`npm run build:shared`.

**Frontend** (`apps/frontend/src/app`)
- `todos/` (`todos.module.ts`, `components/todos-page/`, `store/`),
  `core/providers/todos/` (queries, mutations, subscriptions, fragments),
  `core/i18n/dict/todos.ts` (+ its entry in `core/i18n/i18n.ts`).
- `core/navigation/pages.ts` (`PATHS.todos` is the home `/` - give it to
  your first page; `welcome`, `not-found` and `app-shell` link to it),
  `app.module.ts` (the route), `shared/icons/index.ts` (the `todos` icon),
  the todo words in `core/i18n/dict/common.ts`,
  `apps/frontend/eslint.config.mjs` (`app/todos` in `features`).

**Browser e2e** (`apps/frontend/e2e`) - `todos.spec.ts`,
`support/mocks/todos.ts` (+ its spread in `support/graphql-mock.ts`),
`todo()` in `mocks/factories.ts`, `todos` in `mocks/state.ts`, the todo
bits in `shell.spec.ts`.

**MCP** - `ListTodos`, `CreateTodo`, `UpdateTodo`, `SetTodoDone` in
`apps/mcp/lambforge.yaml`.

**Docs** - `docs/features/todos.md` and its row in
`docs/features/README.md`; the mentions in `docs/handbook/`, AGENTS.md
and the skills; a changelog fragment (skill `changelog`).

`grep -rli todo apps packages --exclude-dir=node_modules --exclude-dir=introspection --exclude-dir=@introspection`
lists what is left.

## Add another lambda (`apps/<name>`)

| Need | How |
|---|---|
| A new domain | NOT a lambda: a folder in `apps/api/src/app/` (skill `add-feature`) |
| Webhook, upload, any REST endpoint | skill `plain-lambda-function` (public, verifies its caller) |
| Something on a schedule | a method called by `runDailyJobs`, or a new cron lambda (skill `cron-function`) - never a timer in the api |
| More tools for AI assistants | operations in `apps/mcp/lambforge.yaml` (skill `mcp-server`) |
| The api itself is too big for one lambda | skill `grow` |

Every lambda is an app with `lambforge.yaml`, `build.sh`, `package.json`,
`project.json`, `eslint.config.mjs`, `jest.config.cjs`; add it to `TARGETS`
in `scripts/deploy-lambdas.mjs` and a pick line in
`.github/workflows/lambforge-deploy.yml`. `npx gcli validate` checks the
yaml. On the Free plan every always-on lambda is a pod: count them first
(`docs/features/deployment.md`).

Share code between lambdas through `packages/shared` (pure, both sides).
Server code two lambdas need is the moment for a shared server package -
skill `grow`, step 6. Apps never import each other.

## Keep it true

Every change: a changelog fragment, the feature doc, and the skill /
AGENTS.md line that changed (skill `changelog`).
