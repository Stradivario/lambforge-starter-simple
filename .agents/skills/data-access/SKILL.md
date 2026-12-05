---
name: data-access
description: How the API reaches MongoDB (and any other external service) - connection modules with forRoot and a lazy async factory that fails startup, tokens in their own file, the document store (`Stores`: one contract over MongoDB and process memory - memory unless MONGO_URI is set), records = generated types, owner-scoped queries, indexes, the replica-set reconnect, the MongoDB marketplace plugin or Atlas, secrets vs envSecrets, RxJS around driver promises. USE BEFORE adding a collection, a repository, an index, a new external connection (Redis, NATS, S3, an HTTP API), or when data disappears after a deploy, or the pod is "Ready" but every query fails.
---

# Data access

Doc: `docs/features/connection-modules.md`. Code:
`apps/api/src/app/database/` (`database.module.ts`, `database.tokens.ts`,
`mongo-stores.ts`, `memory-stores.ts`). Users: `todos/todos.service.ts`,
`account/account.service.ts`.

## Memory or MongoDB

No `MONGO_URI` = `PERSISTENCE=memory`: the data lives in the api process
and is LOST on every restart or deploy (the log says `[database] in-memory
persistence (no MongoDB)`). Fine to try the app, never for real data. Set
`MONGO_URI` (in `apps/api/.env` locally, in the `environment` secret
deployed) and the same code runs on MongoDB. `PERSISTENCE` set by hand
overrides both.

## Connections are modules

```ts
DatabaseModule.forRoot({ uri: ENVIRONMENT.MONGO_URI, persistence: ENVIRONMENT.PERSISTENCE })
```

- The provider is `lazy: true` with an async `useFactory`: `Bootstrap()`
  awaits it. No connection = the factory rejects = the app does not start =
  the pod fails its health check (instead of "Ready" but broken).
- Build the provider object INSIDE `forRoot`; the connect logic inline in
  the factory. Never connect in `OnInit` (not awaited), never a
  `try/catch` that only logs.
- Token + config interface in `<name>.tokens.ts`, never in the module file
  (services import the token; the module imports the services).
- A provider that depends on a lazy one is lazy too (`Stores`).
- A `HealthModule` check for it in `app.module.ts` (`database` = ping;
  `nats` = liveness, only with `PUBSUB=nats`).
- Pool: `maxPoolSize: 5, minPoolSize: 0, maxIdleTimeMS: 60_000`.
- A replica set reached through ONE address (a load-balanced Service,
  `directConnection=true`): the factory asks `hello`, reconnects to the
  members by name (`replicaSet=`) and logs `[database] replica set "<name>"`.
  Members that do not resolve from the pod: it stays on the single address
  and says why.

NATS is such a module too (`NatsModule.forRoot({ startupTimeout })` in
`app.module.ts`, imported only with `PUBSUB=nats` - skill `grow`). A new
connection (Redis, S3...): copy `apps/api/src/app/database/` - module +
tokens + `index.ts` in `apps/api/src/app/<name>/`, a row in `layers` of
`apps/api/eslint.config.mjs` (below the domains), `forRoot` in
`app.module.ts`, a health check.

## The document store

A service never touches the driver:

```ts
constructor(@Inject(Stores) private stores: Stores) {}
private get todos() { return this.stores.collection<TodoRecord>('todos'); }

this.todos.find({ userId: user.id, done: false })
this.todos.findOne({ id, userId: user.id })
this.todos.insert(record)                      // insertIfAbsent(record) -> true when new
this.todos.update({ id, userId: user.id }, { done: true })   // first match, or null
this.todos.updateMany({ userId, id: { in: ids } }, { done: true })
this.todos.remove({ id, userId: user.id })     // the number removed
```

- ONE contract (`Collection<T>` in `database.tokens.ts`), two
  implementations: `MongoStores` and `MemoryStores` (no `MONGO_URI`: the
  default, specs, e2e). A method added to one goes into both, with a case
  in `memory-stores.spec.ts`.
- `where` = equality on top-level fields or `{ in: [...] }`. Anything
  richer (search, ranges, sorting) happens in the service after an
  owner-scoped `find` (`byUrgency` in `TodosService.list`).
- **Every `where` carries the owner (`userId`)** unless the caller has just
  proven access to that record (the daily job, as SYSTEM, reads all done
  todos on purpose).
- **A record is the generated GraphQL type** + what never leaves the API:
  `TodoRecord = Omit<ITodo, '__typename' | 'overdue'> & { userId }`,
  stripped before sending (`sentTodo`). Dates are ISO strings; `id` is a
  string the app makes (`randomUUID()`, or a known id + `insertIfAbsent`
  when the same thing must never be created twice - `AccountService` for
  `users`).
- A new collection: its name in `COLLECTIONS`, its indexes in `INDEXES`
  (created at startup). One owner domain each; another domain may READ it
  through `Stores`, never import the owner.

## Configuration and secrets

- Everything from the environment is read once: `ENVIRONMENT` in
  `apps/api/src/app/base/constants.ts`, `AUTH_CONFIG` in
  `auth/auth.config.ts`.
- Deployed: the `environment` secret is in BOTH `secrets` and `envSecrets`
  of `apps/api/lambforge.yaml`; its keys are in `process.env` before the
  bundle loads. Values on the Lambforge dashboard, never in git. Changing a
  value restarts the lambdas that mount it - no redeploy.
- Local: `apps/api/.env` (from `.env.example`); `npm run infra:mongo` starts
  a MongoDB on :27017.
- Deployed MongoDB: MongoDB Atlas, or the project's marketplace plugin
  (`npx gcli plugin:install --name mongodb-plugin`,
  `MONGO_URI=mongodb://mongodb.<projectId>.svc.cluster.local:27017/<db>` -
  check the plugin's address in the `lambforge` skill; a plugin pod may
  not fit the Free plan, assumption).

## Test

Service specs run over `new MemoryStores()`, no mocking library. The Mongo
store by hand: `npm run infra:mongo`, then
`MONGO_URI=mongodb://localhost:27017/starter` in `apps/api/.env` and
`npx nx start api`.

## Debug

| Symptom | Cause |
|---|---|
| Data disappears on restart / deploy | no `MONGO_URI`: memory persistence (`[database] in-memory persistence`) |
| The API exits at start with a Mongo error | the point of the module: fix `MONGO_URI` / the allowlist |
| `not primary and secondaryOk=false` | a replica set behind one address; look for `[database] replica set` in the log |
| The API exits at start with a NATS timeout | `PUBSUB=nats` and NATS unreachable: `NATS_SERVER_URI`, or `PUBSUB=memory` |
| `'x' is a lazy provider ... must be lazy too` | a provider with `deps: [Database]` lacks `lazy: true` |
