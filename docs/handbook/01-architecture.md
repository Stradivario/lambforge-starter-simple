# 1. Architecture

```
            deployed                                      local (npm start)

 browser ──► web (static site)                     browser ──► Parcel :1234
    │                                                  │
    │ Authorization: Bearer <Firebase ID token>        │ Authorization: Bearer ...
    ▼                                                  ▼
 api (public)  verifies the token itself           api :9000 (npx nx start api)
    │  queries, mutations AND the WebSocket            the same app, HTTP + WebSocket
    │  one replica, in-process pub/sub                 data in memory unless MONGO_URI
    ▼
 MongoDB (MONGO_URI) - or memory

 scheduler (cron, daily) ──HTTPS + x-service-key──► api: runDailyJobs
 mcp (AI assistant) ──► api (introspected at pod start)
```

## The parts

- **`apps/api`** - the WHOLE GraphQL API in one app and one public lambda
  (`@gapi/core`, `@rxdi` DI, RxJS): queries, mutations and subscriptions
  over a WebSocket at the same lambda. It verifies each request's Firebase
  token itself - no gateway, no trusted `user` header. Its code is in
  `apps/api/src/app/`: the layers `base`, `database`, `auth`, and the
  domains `account`, `forms`, `todos`. [2. API](02-api.md)
- **`apps/scheduler`** - a scale-to-zero cron lambda: once a day it POSTs
  `mutation { runDailyJobs { date removed } }` to the api with the
  `x-service-key` header. The api makes that caller SYSTEM, which may run the
  daily jobs and nothing else.
- **`apps/mcp`** - a yaml-only lambda: curated GraphQL operations of the api
  as tools for an AI assistant that acts as the signed-in person
  (`docs/features/assistant.md`; `mcpGraph: api` is an unverified
  assumption there).
- **`apps/frontend`** - the web app, a static site: Lit web components, a
  store per feature, typed GraphQL documents. The shell, sign-in (with
  two-step verification), themes, two languages, dynamic forms, todos with
  live changes, a welcome page and a not-found page.
  [3. Frontend](03-frontend.md)
- **`packages/shared`** (`@starter/shared`) - the generated GraphQL types and
  the pure rules both sides run: forms, i18n, dates, the todos rules. Built
  to `dist/` (`npm run build:shared`).

## The domains

| Folder (`apps/api/src/app/`) | Owns | Notes |
|---|---|---|
| `account` | `users` | `me`, `viewer` |
| `forms` | - | `form(name)`: the backend-defined forms |
| `todos` | `todos` | THE example - replace it (`docs/features/todos.md`); `todoChanged`; `runDailyJobs` |

Below the domains, the layers: `base` (`ENVIRONMENT`, the context, the
errors), `database` (the document store), `auth` (who is calling, permission
maps, the socket's auth). Domains never import each other (ESLint checks it).

## A request, end to end (add a todo)

1. The page's store validates the draft with the served `todo` form
   (`validateForm`) - a wrong draft never leaves the browser.
2. The effect sends the `createTodo` document through `ApiProvider`; Apollo
   adds the Bearer token and `x-lang`.
3. The api's `ON_REQUEST_HANDLER` verifies the token and builds
   `context.user`; the `RESOLVER_HOOK` finds `createTodo` in the USER
   permission map.
4. `TodosController.createTodo` -> `TodosService.create`: the same form
   check, insert with `userId: user.id`, publish on `todos.<userId>`.
5. The in-process pub/sub hands the change to the person's other sockets on
   the same lambda (`todoChanged`).
6. The Observable's value goes back as `Todo`; the reducer adds it.

## Why it is shaped this way

- **One lambda**: one deploy, one log, one bill, and it fits the Free plan
  (`docs/features/deployment.md`). A new domain is a folder, not a service.
- **The token is the identity**: the api is public, so it verifies every
  request and every socket itself. Nothing in front of it to trust.
- **One replica, memory pub/sub**: events reach only sockets of the same
  process, so `maxScale: 1`. More replicas need NATS first (skill `grow`).
- **Memory by default, MongoDB by a setting**: the app runs with nothing to
  install; `MONGO_URI` keeps the data. Without it, data is lost on every
  restart or deploy.
- **Generated types as the contract**: the API, the permission maps, the
  store and the tests cannot drift from the schema.
- **The only clock is the scheduler**: no timers inside the api; a time
  trigger calls `runDailyJobs`, which is idempotent.
- **Lambdas are apps**: each has its own `lambforge.yaml`; a webhook or
  another scheduled job is a new folder (skills `plain-lambda-function`,
  `cron-function`).

## When it grows

Skill `grow` lists the steps in the order the need usually comes: MongoDB,
NATS + replicas, a notifier, an app per domain behind a gateway, a separate
WebSocket server, a shared server package. Each is built in
[lambforge-starter](https://github.com/Stradivario/lambforge-starter).

## Lambforge in one paragraph

Lambforge runs each lambda as pods on Kubernetes behind a router; a
`lambforge.yaml` describes one lambda (route, runtime environment, scaling,
secrets, triggers). `gcli` builds and deploys from this machine or CI; the
Lambforge MCP tools read and change what runs. Platform knowledge lives in
the user-scope `lambforge` skill, not in this repo.
