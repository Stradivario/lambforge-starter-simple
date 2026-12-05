# Account (who is calling, the users record)

**Status:** built 2026-12-05 · **Feature:** `account` · lambda `api`
(`apps/api/src/app/account`).

The API's answer to "who is this?". Signing in records the account in
`users` (first / last seen, the language). Identity itself stays with
Firebase - this is a record of use.

## How it works

- **`me`** - the page's question after Firebase restored the session
  (`SessionService` in `core/session`, the `me` document; the app store
  follows it). Signed-in only (USER / ADMIN in the permission maps). The
  person is upserted into `users` (`insertIfAbsent`, else `update` of
  email / name / picture / language / `lastSeenAt`). A failed write is logged
  (`[account] not recorded`), never a failed sign-in.
- **`viewer`** - the quick check, open to a GUEST too
  (`Viewer { id role email emailVerified name picture }`; a guest is
  `{ id: "guest", role: "GUEST" }`). The deploy script's smoke test asks it.
- **The users record** (`UserRecord` in `account.service.ts`): `id` (Firebase
  uid), `email`, `name`, `picture`, `language`, `firstSeenAt`, `lastSeenAt`.
  Nothing else reads it yet; it is there for your first feature that needs a
  list of people.

## API

| Field | Type | Role |
|---|---|---|
| `me` | `Me! { viewer, firstSeenAt }` | USER |
| `viewer` | `Viewer!` | GUEST and up |

## Files

| Path | Responsibility |
|---|---|
| `apps/api/src/app/account/account.module.ts` | the module |
| `apps/api/src/app/account/account.controller.ts` | `me`, `viewer` |
| `apps/api/src/app/account/account.service.ts` | `UserRecord`, the upsert |
| `apps/api/src/app/account/account.types.ts` | `Me`, `Viewer` |
| `apps/api/src/app/database/mongo-stores.ts` | `INDEXES.users` (`email`) |
| `apps/frontend/src/app/core/providers/account/` | the `me` and `form` documents |
| `apps/frontend/src/app/core/session/`, `core/app/` | `me` -> the session; the app store's user |

## How to test

```bash
npx nx test api          # permissions.spec: a GUEST reaches viewer, not me
npm run e2e:api          # auth.e2e-spec: viewer, a token -> USER, a forged header -> GUEST
```

## How to debug

| Symptom | Look at |
|---|---|
| `me` answers `Sign in required` | the token was not sent or was rejected (`[auth] rejected token` in the log; `platform-auth.md`) |
| `firstSeenAt` is null for a signed-in person | `[account] not recorded` in the log: the store failed |
| The record is gone after a deploy | no `MONGO_URI`: data is in memory (`connection-modules.md`) |

## Known limits

No account deletion or export. No audit trail - the bigger starter has one
(skill `grow`).
