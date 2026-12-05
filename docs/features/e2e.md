# End-to-end tests

**Status:** built 2026-12-05 · **Feature:** `e2e` · skills `testing`,
`e2e-tests`.

Two suites, each hermetic (no internet, no real sign-in):

| Suite | Runner | Subject | Command |
|---|---|---|---|
| API | Jest, `apps/api/e2e/*.e2e-spec.ts` | the BUILT api bundle as a real server | `npm run e2e:api` (part of `npm run verify`) |
| Browser | Playwright, `apps/frontend/e2e/*.spec.ts` | the real app in Chromium, GraphQL and the socket mocked | `npm run e2e:frontend` |

## API suite

`npm run e2e:api` builds the bundle first (`npm run build:e2e` in
`apps/api` -> `apps/api/dist/main.js`, what the `api` lambda runs).
`e2e/support/api-server.ts` `startApi('api', env)` spawns it on a free port
with `PERSISTENCE=memory` and `PUBSUB=memory`, waits for
`{ status { status } }` and talks GraphQL over HTTP (`/graphql`) and the
WebSocket (`/subscriptions`). `support/token-issuer.ts` signs real ID tokens
(its own key, served as a JWKS the API is pointed at with
`FIREBASE_JWKS_URL`); `support/subscription-client.ts` speaks GraphQL over a
WebSocket; `support/scenario.ts` has people and the todo documents.
`asUser('ada')` builds a forged `user` header - what the public API must
NEVER trust (the specs prove it is ignored).

| Spec | Covers |
|---|---|
| `auth.e2e-spec.ts` | probes and `viewer` for guests, a guest refused in their language, a valid token -> USER, a forged `user` header ignored, a token that is not a Firebase ID token = guest, the CORS preflight headers, the daily jobs only with the service key |
| `todos.e2e-spec.ts` | CRUD through the shared form, another person's todo = not found, the daily job deletes what was done long ago - only with the service key (`FIXED_TODAY`) |
| `subscriptions.e2e-spec.ts` | HTTP + WebSocket in one process: a todo change reaches the person's other devices and nobody else; a `user` connection param is never trusted |

## Browser suite

Playwright starts Parcel itself on :1240 with its OWN output and cache
(`.e2e-dist`, `.parcel-cache-e2e`) - never :1234 / `.dev-dist` / the root
`.parcel-cache` of the developer's `npm start`. It REUSES whatever answers on
the port - something else on :1240 means testing the wrong app: set
`E2E_PORT`. `E2E_BASE_URL` skips the server.

`e2e/support/graphql-mock.ts` (`installGraphQLMock`) answers `**/graphql`
from an in-memory state per test and records every call, so specs assert the
exact payload; resolvers per domain live in `support/mocks/{account,todos}.ts`,
the world in `mocks/state.ts`, builders in `mocks/factories.ts`. It also
plays the WebSocket: `state.push(operationName, data)` delivers a
subscription event, `state.refuseSockets = n` refuses the next connects,
`state.socketInits` records each `connection_init` payload. Projects:
`desktop` (1280x800) and `phone` (Pixel 7).

Specs: `shell.spec.ts` (sign-in card in both languages, the menu, the
language remembered and sent to the API, the public welcome page, the theme,
not-found), `todos.spec.ts` (list and tabs, the form checked before any call,
tick off and delete, a change from another device without a refresh).

## Pitfalls

- `debounceTime` never fires under `page.clock.setFixedTime` (it compares
  `Date.now`): use `auditTime` in code a browser spec drives.
- With `FIXED_TODAY` (API) or a fixed clock every timestamp is equal: never
  assert an order by time there.
- Something else on :1240 -> Playwright tests it: `E2E_PORT=<free port>`.

## Files

`apps/api/jest.e2e.config.cjs`, `apps/api/e2e/`,
`apps/frontend/playwright.config.ts`, `apps/frontend/e2e/`,
`tools/jest/preset.cjs`, `.github/workflows/tests.yml`.

## How to debug

- API: a server that fails to start prints its own output in the error
  (`the API exited with code ...`).
- Browser: `npx playwright show-trace apps/frontend/test-results/<test>/trace.zip`
  (CI uploads them as `playwright-traces`).
- `Executable doesn't exist`: `npx playwright install chromium`
  (`@playwright/test` is pinned; its browser build is tied to the version).
