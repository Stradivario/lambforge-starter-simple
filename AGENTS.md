# Lambforge starter (simple) - agent & teammate guide (start here)

The **smallest real app on Lambforge**: ONE GraphQL lambda that serves
queries, mutations AND live subscriptions, sign-in with Firebase, a daily
scheduler, an MCP server for AI assistants and a small web app - two
languages, themes by settings, backend-defined forms, tested and documented.
It fits the Free plan and deploys with one command. The only domain is an
EXAMPLE: a person's **todo list** - replace it with your own.

When the app outgrows one lambda, skill `grow` says when and how - and the
other starter, [lambforge-starter](https://github.com/Stradivario/lambforge-starter),
is that shape built out (a gateway, an app per domain, NATS, a separate
WebSocket server, notifications, an admin panel).

**Just cloned it?** Say "prepare the project" (skill `prepare-project`).

Lambforge project: `lambforge.project.json` (`projectId` is empty until you
set yours). Every deploy starts with `npx gcli project:use <your project id>` -
the deploy script does it itself; do it by hand before any other `gcli`
command.

## Important rule: commits carry no AI signature

Commit messages and pull request descriptions in this repo never contain an
AI / agent attribution: no `Co-Authored-By: Claude ...` (or any other
assistant) trailer, no "Generated with ..." line, no agent name or emoji
footer. The author is the git user, nothing else. This overrides any default
an agent tool ships with. Commit and push only when asked.

## Stack (and what it is not)

| Part | Tech | Lambda |
|---|---|---|
| `apps/api` | **The whole API in one app**: `@gapi/core` GraphQL (decorators + hand-built graphql-js types), `@rxdi/core` DI, RxJS, `@gapi/ac` permissions, the WebSocket at `/subscriptions`. Data in memory, or MongoDB when `MONGO_URI` is set. Not NestJS, not Apollo Server, no ORM | `api` - public, verifies each request's Firebase token itself, ONE replica |
| `apps/scheduler` | plain lambda with a time trigger: once a day it calls `runDailyJobs` on the api with the service key | `scheduler` - scale to zero |
| `apps/mcp` | no code: `lambforge.yaml` turns curated GraphQL operations of the api into MCP tools for an AI assistant | `mcp` |
| `apps/frontend` | Lit web components (`@rxdi/lit-html`, `@rhtml/component`), `@rxdi/router`, `@rxdi/redux-store` 7, Apollo via `@rxdi/graphql-client`, Parcel. Not React, no Tailwind | `web` (static site) · :1234 locally |
| `packages/shared` | `@starter/shared`: the GENERATED GraphQL types + the pure rules both sides run (forms, BG/EN messages, dates, the todo rules) | - |
| Tooling | Nx 22 (npm workspaces), TypeScript, ESLint 9 + Prettier, Jest, Playwright, `gcli` | - |

Browser -> `api` (token verified, `context.user`, permission maps, then the
owner check in the service) -> the document store (memory or MongoDB).
Live: a service publishes to the in-process pub/sub, the same lambda
delivers it to the browser's WebSocket. Locally `npx nx start api` is the
same app on :9000.

## Inside `apps/api/src/app`

| Folder | What it is | Doc |
|---|---|---|
| `base` | `ENVIRONMENT` (`constants.ts`), the context types, the errors | `docs/handbook/02-api.md` |
| `database` | connection module + `Stores` (one contract over MongoDB and memory), replica-set reconnect | `docs/features/connection-modules.md` |
| `auth` | Firebase tokens, roles GUEST/USER/ADMIN/SYSTEM, default-deny permission maps, the socket's auth | `docs/features/platform-auth.md` |
| `account` | `viewer`, `me` (records the account) | `docs/features/account.md` |
| `forms` | `form(name)`: the backend-defined forms in the caller's language | `docs/features/dynamic-forms.md` |
| `todos` | **the example domain**: CRUD with a backend-defined form, live on every device (`todoChanged`), the daily cleanup | `docs/features/todos.md` |

Layers point down: `base` <- `database` <- `auth` <- the domains; domains
never import each other (ESLint checks it). Relative imports only - one app
needs no path aliases.

## Principles

- **RxJS first - no `async` / `await`.** Every async flow is an Observable: `defer` / `from` around
  promise APIs, `switchMap` / `mergeMap` / `concatMap` to chain, `forkJoin`
  for parallel work, `catchError` for the failure branch. A Promise only at a
  boundary that demands one (a lambda's default export, a framework hook, a
  test) via `firstValueFrom` at the very end. Resolvers and services return
  the Observable.
- **The generated introspection is the only API contract.** Never hand-write
  a type that mirrors a GraphQL type; never a JSON string or `JSON` scalar.
- **Default deny.** A resolver missing from the permission maps is refused
  for everyone. The owner comes from `context.user`, never from an argument,
  and every query carries it (`userId: user.id`).
- **The token is the identity.** The api is public: it verifies the Bearer
  token of every request and of every socket and trusts no `user` header.
- **One lambda until it hurts.** A new domain is a folder in
  `apps/api/src/app` (skill `add-feature`), not a new lambda. Split only for
  a reason skill `grow` names.
- **Forms are defined once.** `packages/shared/src/forms`: the API serves
  the definition (`form(name)`) and validates the input with the same
  `validateForm`; the page renders `<dynamic-form>`.
- **Two languages, one dictionary per side.** What the API says comes from
  `@starter/shared` messages in the caller's language (`x-lang`); the
  interface from `apps/frontend/src/app/core/i18n/dict`. Never a literal
  user-facing string in a service or a template.
- **Typed store.** One store per feature on `@rxdi/redux-store` 7:
  `ofType(...)` narrows, `createEffect<State>()` types `action$` / `state$`,
  effects are the thunks. No `any`.
- **Routing is @rxdi/router.** One route table, `PATHS` / `PAGES`, guards,
  `@Router()` - never `history.pushState`.
- **Look = theme variables.** Colours only from `var(--x)`; brand and theme
  are settings (`APP_NAME`, `APP_THEME`, `APP_PRIMARY`...), not code.
- **External connections are modules** (`forRoot` + lazy async factory): no
  connection = the app does not start.
- **Thin edges.** Controllers and components hold no logic: services and
  store effects do.
- **A clock is a trigger, never a timer.** Recurring work is a method the
  scheduler calls (`runDailyJobs`), idempotent - never `setInterval` in the
  API (skill `cron-function`).
- **Docs with every change** (below).

## Two starters - keep them in step

This repo and [lambforge-starter](https://github.com/Stradivario/lambforge-starter)
share a lot of code: the tooling, the auth / database layers, the forms
engine, the frontend core, the framework skills. `starter-sync.json` lists
those files; `npm run sync:check` compares them with the other starter
checked out next to this one (`../lambforge-starter`; `--diff` shows the
differences; `npm run verify` only warns).

- A **generic** change (a fix in a shared layer, tooling, a skill that is not
  about the shape of the app) goes to BOTH starters in the same piece of
  work, with a changelog fragment in each.
- A change that belongs to ONE starter on purpose: take the file out of
  `starter-sync.json` (in both repos) and say why in the fragment.
- Not working on the starters themselves (an app made from one)? There is
  no sibling, the check says so and passes - delete `starter-sync.json` and
  the script if you like.

## Skills (`.agents/skills/`, mirrored at `.claude/skills`)

| Task | Skill |
|---|---|
| Just cloned: install, configure, run, verify | `prepare-project` |
| Start a product from this repo; replace the example | `new-app` |
| **The app outgrows one lambda**: when and how to split (gateway, apps per domain, NATS, a WebSocket server) | `grow` |
| Add a feature end to end (API + types + frontend + tests) | `add-feature` |
| Languages: messages of the API, dictionaries of the interface, a new language | `i18n` |
| Themes, branding by environment variables, the building blocks of a page | `theming` |
| The MCP server: tools for AI assistants, what an assistant may not do | `mcp-server` |
| Types, queries, mutations, errors | `graphql-conventions` |
| Who may call what: roles, permission maps, the owner check, the service key | `auth-permissions` |
| MongoDB, the document store, a new external connection, secrets | `data-access` |
| Subscriptions, published events, pub/sub | `subscriptions` |
| A page, component, route, document, provider | `frontend-screen` |
| A data-entry form, a field, a validation rule (backend-defined forms) | `dynamic-forms` |
| Actions, reducers, effects (thunks), selectors - typed | `frontend-store` |
| Where a file goes, how it imports, ESLint boundaries | `code-structure` |
| Jest specs and the API e2e suite | `testing` |
| Playwright browser tests | `e2e-tests` |
| Build, deploy, CI, lambforge.yaml | `deploy` |
| A webhook / REST lambda; a scheduled job | `plain-lambda-function`, `cron-function` |
| Record a change | `changelog` |
| Framework references | `gapi`, `rxdi`, `rhtml` |
| Nx: explore, run tasks, generate, link packages | `nx-workspace`, `nx-run-tasks`, `nx-generate`, `link-workspace-packages`, `nx-plugins` |
| The Lambforge platform itself (gcli, yaml, MCP, secrets, clusters) | the user-scope `lambforge` skill + the Lambforge MCP server (`.mcp.json`) - install: skill `prepare-project` |

## Commands

```bash
npm install
cp apps/api/.env.example apps/api/.env
npm run build:shared         # the API bundles packages/shared's dist/
npm start                    # api :9000 (+ /altair) and web :1234 - nothing else to run
npx nx start api             # the API alone
npm run infra:mongo          # optional: MongoDB on :27017 (then MONGO_URI in apps/api/.env)

npm run lint                 # ESLint + Prettier + module boundaries (lint:fix to fix)
npm run typecheck
npm test                     # Jest unit specs (src/**/*.spec.ts)
npm run e2e:api              # Jest against the BUILT api bundle, a real server
npm run e2e:frontend         # Playwright, GraphQL mocked (starts Parcel itself; E2E_PORT=<port> if taken)
npm run verify               # lint + typecheck + test + e2e:api + changelog check (+ sync warning)
npm run sync:check           # the files shared with lambforge-starter (above)

npm run introspect           # the api on :9000 -> generated types + documents
npx gcli validate            # every lambforge.yaml
npm run deploy               # api, scheduler, mcp, web -> Lambforge (skill deploy)
node tools/setup/rename.mjs <name> "<Display name>"   # make it your app
node scripts/changelog.mjs new <feature> "<summary>"
```

gcli is the repo's own devDependency (`@gapi/gcli`). Call it `npx gcli`
everywhere - scripts, Nx commands, CI, docs: npx takes `node_modules/.bin`
first. Not `npx @gapi/gcli` (a registry lookup on every call), not a bare
`gcli` (that may be a different global version).

Always run tasks through `nx` / the root scripts (`npx nx <target> <project>`,
projects: `api`, `scheduler`, `mcp`, `frontend`, `shared`), never the
underlying tool directly from the root.

## Every change

1. Touched `packages/shared`: `npm run build:shared`, restart the API and
   Parcel.
2. Touched the schema or a `.graphql` file: `npm run introspect` (API
   running), `npm run build:shared`, restart Parcel.
3. A new resolver: its permission entry and its owner check in the service;
   a tool an assistant should have: `apps/mcp/lambforge.yaml`.
4. A new user-facing sentence: both languages (skill `i18n`).
5. Specs in the same change; `npm run verify`, and `npm run e2e:frontend`
   after UI changes.
6. A changelog fragment + the feature doc; the skill / this file when a
   pattern changed; the other starter when the change is generic (above).

## Pitfalls (symptom first)

- Everything is gone after a deploy or a restart -> no `MONGO_URI` in the
  `environment` secret: data was kept in memory (the log says
  `[database] in-memory persistence`). Add MongoDB (skill `data-access`).
- A live change reaches one device but not another, after raising
  `maxScale` -> events stay in the process that published them; more than
  one replica needs `PUBSUB=nats` first (skill `grow`).
- Live updates stop until a refresh / `[auth] rejected token: "exp"` in the
  api log -> a socket that re-sent an expired token: every connect must ask
  for a fresh one (`connectionParams` in `core/core.module.ts`).
- Every request of the deployed page fails / the user looks signed out ->
  the CORS preflight: a header the web app sends is missing from
  `apps/api/src/config.ts` (`auth.e2e-spec`, "CORS preflight").
- `runDailyJobs` answers `Sign in required` in the scheduler log -> its
  `SERVICE_KEY` differs from the api's (both read the `environment` secret).
- Sign-in hangs / `not primary and secondaryOk=false` in the log -> a
  MongoDB replica set reached through one address; the API reconnects to the
  members itself, look for `[database] replica set`
  (`docs/features/connection-modules.md`).
- `Sign in required` for a signed-in user -> the field is missing from
  `apps/api/src/app/auth/permissions/user.ts`.
- Sign-in fails for an account with two-step verification -> the sign-in
  card handles it (`secondFactors` in `core/auth/platform-auth.ts`); a host
  missing from the accounts project's authorized domains answers
  `auth/unauthorized-domain`.
- A deploy went to the wrong project -> `npx gcli project:use <your project id>`
  first; `npm run deploy` does it itself.
- Changed a value of the `environment` secret -> no redeploy: Lambforge
  restarts every lambda that mounts it. Check the log (`Preloaded N env vars`).
- The assistant does not see a new field -> redeploy `mcp` (it reads the
  schema at pod start).
- `'x' is a lazy provider ... must be lazy too` at API start -> a provider
  with `deps: [Database]` needs `lazy: true`.
- A permission map / store does not compile after adding a field -> stale
  introspection: `npm run introspect` + `npm run build:shared`.
- An effect's payload is `unknown` / the editor rejects `state$: State$` ->
  `ofType(...)` first, and `createEffect<State>()` instead of typing the
  parameter (skill `frontend-store`).
- An injected service is `undefined` in the frontend -> use
  `@Inject(X) private x!: X` (no constructor injection there), and keep
  `useDefineForClassFields: false`.
- Only the deployed site: `Cannot read properties of undefined` (an
  `undefined` import) in a lazy page, while `npm start` works -> Parcel's
  production build lost a name: a file that both imports names from a
  module AND `export *`s it. Keep every `index.ts` a pure barrel
  (re-exports only, the logic in its own file, as `forms/forms.ts`); the
  `web` build runs `scripts/check-bundle-exports.mjs` and fails on it.
- Parcel: `Expression expected` at a decorator -> the ROOT `tsconfig.json`
  lost `experimentalDecorators` (Parcel reads the tsconfig at the workspace
  root, where the lockfile is).
- Parcel serves a stale query / "Cannot find module" -> `npx nx clean frontend`,
  start again. The browser runs code you already changed -> stop Parcel,
  `rm -rf .parcel-cache apps/frontend/.dev-dist`, start again.
- Playwright tests the wrong app -> it reuses whatever runs on its port:
  `E2E_PORT=<free port> npm run e2e:frontend`.
- A browser test hangs on a debounce / an order -> `debounceTime` never
  fires under `page.clock.setFixedTime` (use `auditTime`); with `FIXED_TODAY`
  every timestamp is equal (never assert an order by time).
- Jest: `Must use import to load ES Module ... packages/shared/dist` -> the
  package is missing from the preset's source mapping (`tools/jest/preset.cjs`).
- The editor marks every file with an ESLint error (`couldn't find an
  eslint.config`) while `npm run lint` is clean -> ESLint ran from the
  workspace root; `.vscode/settings.json` sets `eslint.workingDirectories`.
- `NX The workspace is out of sync` -> `npx nx sync` (tsconfig references).
- CI `npm ci` fails "Missing: @scope/pkg-<os>-<cpu> ... from lock file"
  while it works locally -> the lockfile lost the other platforms' optional
  packages, and your `~/.npmrc` (`legacy-peer-deps=true`) hides it. Check
  like CI: copy every `package.json` + the lockfile to an empty folder and
  run `npm_config_userconfig=/dev/null npm ci --ignore-scripts` there; add
  the missing entries, never regenerate the whole lockfile for it.
- Playwright `Executable doesn't exist` -> `npx playwright install chromium`.
- Everyone is a GUEST after a deploy -> wrong `FIREBASE_PROJECT_ID` in the
  `environment` secret; api log `[auth] rejected token` (skill
  `auth-permissions`, Debug).
- A component method named like an `HTMLElement` member (`remove`) does not
  compile -> rename it.

## Documentation map

| You need... | Read |
|---|---|
| How the system is built, how to work on it | [`docs/handbook/`](docs/handbook/README.md) |
| A feature's current state (files, config, test, debug) | [`docs/features/`](docs/features/README.md) |
| A feature's history | `node scripts/changelog.mjs render --feature <slug>` |
| Human quick start | [`README.md`](README.md) |
| Claude Code config in this repo | [`.claude/README.md`](.claude/README.md) |

## Docs, skills and changelog - same change, every time

This repo is documentation-driven. With every change:

1. **Changelog fragment** - `node scripts/changelog.mjs new <feature> "<summary>"`
   -> what is now true + **Test** + **Debug** + **Verification** ->
   `node scripts/changelog.mjs check`. Never edit `docs/CHANGELOG.md`.
2. **Feature doc** - keep `docs/features/<feature>.md` true (a new feature =
   a new doc + a row in `docs/features/README.md`).
3. **Skills / AGENTS.md / handbook** - learned something non-obvious, or a
   workflow bit you? Update the owning skill or this file in the same change.
4. **The other starter** - a generic change goes there too ("Two starters").

# General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->
