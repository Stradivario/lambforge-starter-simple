# 2. API (one app, one lambda)

The whole API is one app, `apps/api`:

```
apps/api/
  src/config.ts               LambforgeConfig: graphql path, port, CORS, pubsub (memory or NATS, path /subscriptions, socket auth)
  src/app.module.ts           NatsModule (only PUBSUB=nats) + CoreModule.forRoot(LambforgeConfig) + DatabaseModule + Altair (dev) + HealthModule + the domains; providers authProviders
  src/main.ts                 Bootstrap(AppModule) + export { LambforgeConfig }
  src/app/                    the layers, lowest first, then the domains:
    base/                     ENVIRONMENT (constants.ts: everything read from process.env, today(), now()), context.ts (GraphqlContext, IUserType), errors.ts (refusal / notFound / refuse)
    database/                 connection + the document store
    auth/                     who is calling + permission maps + the socket's auth
    account/                  me, viewer
    forms/                    form(name)
    todos/                    the example domain
  e2e/                        Jest against the built bundle
  lambforge.yaml, package.json (@starter/api), build.sh, project.json, .env.example
```

## Bootstrap

`CoreModule.forRoot(LambforgeConfig)` starts the HTTP server and mounts
`/graphql` and the WebSocket at `/subscriptions` locally. Deployed, the
Lambforge runtime loads the bundle, applies the exported `LambforgeConfig`
to its own server and mounts the controllers - which is why `main.ts`
exports it and why `@gapi/core`, `@rxdi/*`, `graphql` and `rxjs` are
`external` in `lambforge.yaml` (the image ships them; a second bundled copy
breaks decorators and DI). Deployed, GraphQL and the WebSocket answer at the
lambda's route itself (`/<projectId>/api`, verified 2026-12-05).

There are no mode flags: the same bundle runs locally, in the e2e suite and
deployed; only the environment differs (`apps/api/.env` locally, the
`environment` secret deployed).

## Layers

Lowest first (`layers` in `apps/api/eslint.config.mjs`): `base` (+
`config.ts`) -> `database` -> `auth` -> the domains. A file never imports a
higher layer; domains never import each other. Imports inside the app are
relative - one app needs no path aliases. From outside only
`@starter/shared`.

## A domain

| File | Holds |
|---|---|
| `<d>.types.ts` | graphql-js types - the schema (with descriptions) |
| `<d>.controller.ts` | queries and mutations: thin, return the service's Observable |
| `<d>.subscription.ts` | subscriptions: the channel from the verified user |
| `<d>.service.ts` | the logic: form check, owner scope, publish |
| `<d>.records.ts` | the stored record (generated type + server fields), the channel |
| `<d>.jobs.ts` | what the daily job does for this domain |
| `<d>.module.ts`, `index.ts` | wiring; the entry point exports the module |

A service method's shape (`apps/api/src/app/todos/todos.service.ts`):

```ts
create(user: IUserType, input: ITodoInput): Observable<ITodo> {
  return this.check(user, values).pipe(              // validateForm(TODO_FORM, ...)
    switchMap(() => this.todos.insert({ id: randomUUID(), userId: user.id, ... })),
    switchMap((todo) => this.publish(user, todo)),   // todos.<userId>
  );
}
```

## The document store

`@Inject(Stores) private stores: Stores`, then
`this.stores.collection<TodoRecord>('todos')` -> `find / findOne / insert /
insertIfAbsent / update / updateMany / remove`, each an Observable. The same
contract over MongoDB and memory (`MONGO_URI` set or not). Every `where`
carries `userId: user.id`: another person's record answers "not found".
`docs/features/connection-modules.md`.

## RxJS first

Services return Observables; resolvers return them as they are
(`@gapi/core` subscribes). Promise APIs are wrapped where they are called
(`defer(() => promise)`), chained with `switchMap` / `concatMap`, run in
parallel with `forkJoin`, failures handled with `catchError`. A failure is
`throwError(() => refusal(user.lang, key))` or a `throw` inside `map`. A
Promise appears only where a framework hook demands one (`ON_REQUEST_HANDLER`
in `auth.providers.ts`, a lambda's default export), converted at the very end
with `firstValueFrom`. No `async` / `await` in services.

## Errors and texts

Never a literal user-facing sentence: `refusal(user.lang, 'error.admin-only',
undefined, 'forbidden')`, `notFound(user.lang, 'thing.todo')` -
`@starter/shared` messages in the caller's language (`x-lang`).

## Dependency injection

- Classes are injected by constructor type (`constructor(private pubsub: PubSubService)`).
- Values and interfaces by token: `@Inject(Stores) private stores: Stores`.
- A connection is a `lazy: true` async factory; a provider with
  `deps: [Database]` is lazy too. `Bootstrap()` waits for both.
- `Container.get(X)` only outside DI (permission validators, scripts).

## Authorization

Registered in `app.module.ts` (`authProviders`): who is calling (per HTTP
request, and once per WebSocket), and may this role call this field.
Default deny. Details: `docs/features/platform-auth.md`, skill
`auth-permissions`.

## The daily job

The scheduler lambda POSTs `mutation { runDailyJobs { date removed } }` to
the api once a day with `x-service-key`. `TodoJobs.runDaily()` deletes done
todos older than `KEEP_DONE_DAYS`; it is idempotent. A new recurring job is
a method called from `runDailyJobs` (and a field in `JobReport`, read by the
scheduler) - never a timer in the api (skill `cron-function`).

## Running it

`npx nx start api` (watch mode, `apps/api/.env`, :9000, HTTP + WebSocket),
playground at `/altair` (development only). Health for the platform: the
`HealthModule` checks in `app.module.ts` (the database ping; NATS only with
`PUBSUB=nats`).

## Growing it

A second lambda for a webhook or a job: skills `plain-lambda-function`,
`cron-function`. Splitting the api itself (a gateway, an app per domain, a
WebSocket server, a shared server package): skill `grow` and
[lambforge-starter](https://github.com/Stradivario/lambforge-starter).
