---
name: testing
description: The test setup - Jest unit specs next to the code (*.spec.ts), the API e2e suite that runs the BUILT api bundle as a real server (apps/api/e2e/*.e2e-spec.ts) with signed test tokens and real WebSockets, the shared Jest preset, what to test where. USE WHEN adding logic to the api, the scheduler, packages/shared or a frontend reducer, when a spec fails, or when asked to add or run tests. Browser tests are the e2e-tests skill.
---

# Testing

Guide: `docs/handbook/05-testing.md`.

| Kind | Files | Run | Tests |
|---|---|---|---|
| Unit spec | `src/**/*.spec.ts`, next to the code | `npm test` / `npx nx test <project>` | services, rules, reducers, permission maps, the scheduler function |
| API e2e | `apps/api/e2e/*.e2e-spec.ts` | `npm run e2e:api` | the built api over HTTP + WebSocket: auth (+ CORS, the service key), todos (+ the daily job), subscriptions |
| Browser e2e | `apps/frontend/e2e/*.spec.ts` (Playwright) | `npm run e2e:frontend` | skill `e2e-tests` |

Everything: `npm run verify` (lint, typecheck, specs, API e2e, changelog
check, sync warning). One file: `npx nx test <project> -- <name>`
(`npx nx test api -- permissions`), one case: `-t "makes SYSTEM"`.
Projects: `api`, `scheduler`, `shared`, `frontend`.

## Unit specs

- Jest + ts-jest through `tools/jest/preset.cjs`; a project's
  `jest.config.cjs` passes `rootDir` (and the frontend its `aliases.cjs`).
  Workspace packages resolve to their SOURCE (no build needed).
- **No mocking library for our own code.** The real class over a fake of
  its boundary: a service over `new MemoryStores()`
  (`apps/api/src/app/database/memory-stores.spec.ts`), the scheduler over a
  recording `fetch` (`apps/scheduler/src/main.spec.ts`). A fake implements
  the same interface as the real thing.
- Observables are awaited only at the edge: `firstValueFrom`.
- A reducer / shared rule is a pure function: call it
  (`core/app/app-reducer.spec.ts`, `packages/shared/src/todos/todos.spec.ts`).
- The pinned list: `permissions.spec.ts` (what GUEST / SYSTEM reach) fails
  on purpose when a new resolver skipped the decision.
- Type errors are `nx typecheck`'s job (`diagnostics: false` keeps specs fast).

## API e2e (the artifact that ships)

```ts
const issuer = await startTokenIssuer();          // signs ID tokens, serves its JWKS
const api = await startApi('api', { ...issuer.env, FIXED_TODAY: '2026-12-01' });
const ada = people(api, issuer)(uid('ada'));      // a fresh person per call
const { createTodo } = await ada<{ createTodo: Todo }>(CREATE_TODO, { input: { title: 'Ship' } });
expect(await people(api, issuer)(uid('bob')).refused(SET_DONE, { id: createTodo.id, done: true }))
  .toBe('The todo was not found - it may have been removed.');
await api.stop();
```

- One entry: `startApi('api', env)` (`support/api-server.ts`) spawns
  `apps/api/dist/main.js` - what the lambda runs - with `PERSISTENCE=memory`,
  `PUBSUB=memory` on a free port, and waits for `{ status { status } }`.
  The server's output is printed when it fails to start. Hermetic: no
  internet, no MongoDB, no NATS.
- Real tokens: `support/token-issuer.ts` signs with its own key and serves
  the public half (`issuer.env` = `FIREBASE_JWKS_URL`...), so the API's
  normal verification runs. `asUser('ada')` is a FORGED `user` header -
  only to prove it is ignored.
- The scheduler's call: send `x-service-key` with the `SERVICE_KEY` you
  started the api with (`auth.e2e-spec.ts`, `todos.e2e-spec.ts`).
- Operations as constants in `support/scenario.ts`; `person.refused(...)`
  returns the error message, `person.raw(...)` the envelope.
- Sockets: `support/subscription-client.ts` - `connectSocket(api.wsUrl,
  authorization)`, `settle()` before asserting "nothing arrived".
- GraphQL errors arrive with HTTP 200: assert `errors?.[0].message`.
- Every resolver: works for its owner, "not found" for another person,
  refused for a guest (and for a non-admin when it is ADMIN only).
- `FIXED_TODAY` freezes the API's clock; then every timestamp is equal -
  never assert an order by time.
- A server started inside a test is stopped in `finally` / `afterAll`, or a
  failing assertion leaves Jest hanging.
- `npx nx e2e api` builds first (`build:e2e` -> `dist/main.js`); never run
  Jest on a stale `dist/`.

## Rules

- New logic ships with a spec in the same change; a bug fix starts with the
  spec that fails.
- Hermetic and deterministic: no real tokens, no real clock, fresh state per
  case.
- CI (`.github/workflows/tests.yml`) runs all of it on every push.
