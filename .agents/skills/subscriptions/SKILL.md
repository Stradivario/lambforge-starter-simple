---
name: subscriptions
description: GraphQL subscriptions end to end - served by the same public `api` lambda as queries and mutations (WebSocket at the lambda's route), in-process pub/sub (PUBSUB=memory, one replica; NATS only when growing), per-audience channels, WebSocket auth with the socket's own (fresh) token, publishing from a service, listening in a store effect with retry + reconnect, testing with signed tokens and a mocked socket. USE BEFORE adding or changing a subscription, an event a service publishes, pub/sub settings, raising the api's maxScale, or when events do not arrive, arrive for the wrong user, or the socket is refused.
---

# Subscriptions

Doc: `docs/features/subscriptions.md`. Reference: `todoChanged` -
publisher `TodosService.publish` (`apps/api/src/app/todos/todos.service.ts`),
channel `todosChannel` (`todos.records.ts`), event type `TodoChangeType`
(`todos.types.ts`), subscription `todos.subscription.ts`, listener
`apps/frontend/src/app/todos/store/todos-effects.ts`.

## The shape

```
 browser ──HTTPS──► api: a service saves, publishes on todos.<userId>
    │                       │ in-process pub/sub (PUBSUB=memory)
    └────WSS──────► api: @Subscribe ──► that user's sockets
```

ONE lambda serves HTTP and the WebSocket. `apps/api/src/config.ts`:
`pubsub: { protocol, path: '/subscriptions', authentication: SUBSCRIPTION_AUTH }`.
Locally the socket is `ws://localhost:9000/subscriptions`; deployed it is at
the lambda's route, `wss://functions.lambforge.com/<projectId>/api`
(verified 2026-12-05).

## Add a subscription

1. **Event type** in the domain's `<domain>.types.ts` (`TodoChangeType`:
   the thing + `deleted`).
2. **Channel** per audience: `todosChannel(userId)` -> `todos.<id>`. Ids go
   through the sanitiser (`.` splits NATS tokens, `*` / `>` are wildcards -
   it matters once you switch to NATS).
3. **Service** publishes AFTER the change is saved; a failed publish is
   logged, never a failed mutation (`TodosService.publish`: `defer` +
   `catchError`).
4. **Controller** `<domain>.subscription.ts` in the domain folder, listed in
   the domain module's `controllers`:

   ```ts
   @Type(new GraphQLNonNull(TodoChangeType))
   @Subscribe((self: TodosSubscription, _args: unknown, context: GraphqlContext) => {
     const user = context?.user;
     if (!user || (user.type !== 'USER' && user.type !== 'ADMIN'))
       throw Boom.unauthorized(message(user?.lang ?? 'en', 'error.sign-in'));
     return self.pubsub.asyncIterator(todosChannel(user.id));
   })
   @Subscription({}, { description: "A change of the signed-in person's todos, on any device" })
   todoChanged(event: ITodoChange) { return event; }
   ```
   `@Subscribe` runs once per subscription; the channel comes from the
   VERIFIED user, never an argument (a group channel: check membership here).
5. **Permission**: `todoChanged: subscription` in `permissions/user.ts`.
6. `npm run introspect`, `npm run build:shared`.
7. **Frontend**: `core/providers/<domain>/subscriptions/<name>.subscription.graphql`
   (named), introspect again, an effect `this.api.listen('<file>')` -> an
   action. The reducer applies events **idempotently** (the tab's own
   change comes back as an event, before or after the mutation's answer).
   The list itself loads with `app.live()`: after a reconnect, a tab that
   comes back or the browser back online, it reloads.
8. **Tests**: API e2e (`subscriptions.e2e-spec.ts`: reaches the person's
   other socket, not another person's, a `user` param not trusted), a
   Playwright case with `state.push(op, data)`.

## Auth on a socket

- The client sends `{ authorization: 'Bearer <token>', 'x-lang' }` as
  connection params; `apps/api/src/app/auth/subscription-auth.ts` verifies
  it; its answer is the context of every subscription on that socket. A
  `user` param is ignored, and a socket is never SYSTEM.
- **A fresh token on EVERY connect**: `connectionParams` in
  `core/core.module.ts` is a function that reads `authToken$`. The
  library's default re-sends the token of the last HTTP request: after an
  idle hour it has expired and the socket is refused until a page refresh.
- A socket is who it was when it connected: the app store resets the socket
  when the viewer changes; on a failure it retries with backoff, and a
  reconnect / tab visible / `online` trigger a catch-up (`app.live()`).

## Pub/sub

`PUBSUB=memory` (default): an event reaches only sockets of the same
process - right for ONE replica, which is why `apps/api/lambforge.yaml` has
`maxScale: 1`. `PUBSUB=nats` + `NATS_SERVER_URI` (the marketplace NATS
plugin): every replica shares events; no NATS within
`NATS_STARTUP_TIMEOUT_MS` = no start. Switch to NATS BEFORE raising
`maxScale` (skill `grow`, step 2).

## Rules

- A channel per audience, never one channel filtered per socket.
- Never subscribe to pub/sub in a constructor or `OnInit`.
- Events are a hint: the page still loads the list; a missed event is
  repaired by the next load.
- `maxScale` above 1 only with `PUBSUB=nats`.

## Debug

| Symptom | Look at |
|---|---|
| Events never arrive deployed, mutations work | `GRAPH_WS_URL` in the bundle (`wss://.../<projectId>/api`) |
| A change reaches one device, not another | more than one api replica with `PUBSUB=memory` |
| The api does not start: NATS timeout | `PUBSUB=nats` and NATS unreachable (`NATS_SERVER_URI`) |
| Socket refused after an idle hour, fine after refresh | `connectionParams` re-sends an old token - must fetch a fresh one |
| `Sign in required` on subscribe | no token yet, or another `FIREBASE_PROJECT_ID`; api log `[auth] rejected token` |
| Another person's events after switching accounts | the socket was not reset on viewer change |
| An event shows up twice | the reducer is not idempotent |
