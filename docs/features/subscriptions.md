# Subscriptions (live updates)

**Status:** built 2026-12-05 · **Feature:** `subscriptions` · lambda `api`
(the same lambda as queries and mutations).

The API pushes events to browsers over a WebSocket: a todo changed on one
device appears on the person's other devices (`todoChanged`) - without a
reload.

## How it works

```
 browser ──HTTPS──► api ── TodosService saves, publishes on todos.<userId>
    │                │            │
    │                │      in-process pub/sub (PUBSUB=memory)
    │                │            ▼
    └────WSS────────►api ── TodosSubscription ──► that person's sockets
```

- **One lambda does both.** `apps/api` serves HTTP GraphQL and the WebSocket.
  `config.ts` sets `pubsub.path: '/subscriptions'` and
  `pubsub.authentication`; locally the socket is
  `ws://localhost:9000/subscriptions`. Deployed, the socket is at the route
  itself: `wss://functions.lambforge.com/<projectId>/api` (verified
  2026-12-05).
- **Pub/sub in memory.** A service publishes with `PubSubService`; with
  `PUBSUB=memory` (the default) the event reaches only sockets held by the
  same process. That is why the api has `maxScale: 1`. More replicas need
  `PUBSUB=nats` + the NATS plugin first (skill `grow`, step 2).
- **One channel per audience** (`todos.<userId>`, `todosChannel` in
  `todos.records.ts`). Ids are reduced to `[A-Za-z0-9_-]` so they can never
  widen a NATS subject (`.`, `*`, `>`) once you switch to NATS.
- **Who a socket is.** The browser sends its Firebase ID token as a
  connection param (`authorization: Bearer ...`, plus `x-lang`);
  `auth/subscription-auth.ts` verifies it and the result is the context of
  every subscription on that socket. A socket is never SYSTEM (the service
  key is ignored on sockets). `@Subscribe` refuses a guest and builds the
  channel from the VERIFIED user id, never from an argument.
- **Frontend.** `ApiProvider.listen(<document>)` subscribes over the socket
  (`GRAPH_WS_URL`, opened lazily with the first subscription). Every connect,
  reconnects included, takes a FRESH token (`connectionParams` in
  `core/core.module.ts`). The todos store listens per signed-in person; a
  stream that errors is listened to again. `AppStore.live()` emits again
  after a catch-up (the socket reconnected, the tab is visible again, the
  browser is back online) and the todos page reloads on it. Reducers apply
  events idempotently - a tab's own change comes back as an event too.

## A new subscription

1. Publish from the service after the save: `this.pubsub.publish(channel(user.id), payload)`
   inside `defer`, a failed publish logged (see `TodosService.publish`).
2. The event type and the channel function in the domain folder
   (`<domain>.types.ts`, `<domain>.records.ts`).
3. A `<domain>.subscription.ts` controller in the domain with
   `@Subscribe((self, _args, ctx) => self.pubsub.asyncIterator(channel(ctx.user.id)))`
   that refuses a non-USER/ADMIN (see `TodosSubscription`); list it in the
   domain module's `controllers`.
4. The field in `apps/api/src/app/auth/permissions/user.ts` (as
   `subscription`).
5. A `.subscription.graphql` document, `npm run introspect`, an effect with
   `this.api.listen(...)`.
6. A case in `apps/api/e2e/subscriptions.e2e-spec.ts`. Skill `subscriptions`.

## Files

- `apps/api/src/config.ts` - `pubsub`: protocol (memory / NATS), path
  `/subscriptions`, authentication.
- `apps/api/src/app.module.ts` - `NatsModule.forRoot` only with
  `PUBSUB=nats`.
- `apps/api/src/app/auth/subscription-auth.ts`, `auth.providers.ts`,
  `permissions/user.ts`.
- `apps/api/src/app/todos/todos.subscription.ts`, `todos.records.ts`
  (`todosChannel`), `todos.types.ts` (`TodoChange`).
- `apps/frontend/src/app/core/core.module.ts` (`connectionParams`),
  `core/providers/api/` (`listen`), `core/providers/todos/subscriptions/`,
  `todos/store/`, `core/app/app-store.ts` (`live()`).

## Config

| Key | Default | Meaning |
|---|---|---|
| `PUBSUB` | `memory` | `nats` = every replica shares events (skill `grow`) |
| `NATS_SERVER_URI` | `nats://localhost:4222` | only with `PUBSUB=nats` |
| `NATS_STARTUP_TIMEOUT_MS` | `30000` | with NATS: no connection within this time = the app does not start |
| `GRAPH_WS_URL` (frontend build) | `ws://localhost:9000/subscriptions` | deployed: `wss://functions.lambforge.com/<projectId>/api` (the deploy script sets it) |

## How to test

```bash
npm run e2e:api            # subscriptions.e2e-spec: real tokens, real WebSocket; a todo change reaches
                           # the person's other devices and nobody else; a `user` param is never trusted
npx nx e2e frontend -- todos.spec.ts   # live changes in the page (mocked socket)
```

By hand: `npm start`, sign in at http://localhost:1234 in two windows, add a
todo in one.

## How to debug

Skill `subscriptions`, table *Debug*. Useful: the browser's network tab (WS
frames: `connection_init`, `connection_ack`, `start`, `data`), the api log
(`[auth] rejected token`, `[todos] change not published`).

| Symptom | Cause |
|---|---|
| Live only after a refresh | the socket re-sent an expired token: `connectionParams` must fetch a fresh one (a stale build?) |
| Mutations work, live does not (deployed) | `GRAPH_WS_URL` in the bundle |
| A change reaches one device but not another | more than one replica with `PUBSUB=memory`: keep `maxScale: 1` or switch to NATS |

## Security model

- A socket's identity is its verified token; a `user` param or header is
  never trusted.
- A person reaches only the channels built from their own verified id.
- The permission map must list the subscription (default deny).

## Known limits

- A token is checked when the socket connects, not again while it stays
  open: a signed-out account keeps receiving its own events until the socket
  closes.
- Events are best effort (no replay): what was missed is reloaded
  (`AppStore.live()`).
