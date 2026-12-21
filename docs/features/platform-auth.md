# Sign-in, roles and permissions

**Status:** built 2026-12-05 · **Feature:** `platform-auth` · skill
`auth-permissions`.

People sign in with Google or e-mail + password (Firebase Auth; by default
the Lambforge accounts project, so a Lambforge login works out of the box),
including accounts with two-step verification. The API knows four roles and
refuses every resolver a role's permission map does not list. Whose data a
person may touch is decided in the service: every query carries
`userId: user.id`.

## How it works

1. Frontend: `SessionService` (`core/session`) lazily loads
   `core/auth/platform-auth.ts` (the Firebase SDK is its own chunk), waits for
   Firebase to restore the session, then asks the API `me` - the role is the
   API's answer, never the client's guess. Every request carries
   `Authorization: Bearer <ID token>` and `x-lang` (`core/core.module.ts`);
   every WebSocket connect sends a fresh token as a connection param.
2. The api is PUBLIC and there is no gateway: it verifies the token of every
   request itself (`verifyFirebaseIdToken`, `auth/firebase-token.ts`) and
   trusts no `user` header.
3. `ON_REQUEST_HANDLER` builds `context.user` (`resolveUser` in
   `apps/api/src/app/auth/auth-context.ts`); `RESOLVER_HOOK` checks the
   field against the role's map (`auth/auth.providers.ts`). A missing field
   = refused: `Sign in required` for a GUEST, `Not allowed` otherwise.
4. Every WebSocket: `auth/subscription-auth.ts` verifies the socket's own
   token once per socket (`subscriptions.md`).
5. `<app-shell protected>` shows the sign-in card to a GUEST - that is only
   the UI; the API is what refuses.

| Role | Who | Map |
|---|---|---|
| GUEST | no / invalid token | `permissions/guest.ts`: `status`, `_service`, `viewer` |
| USER | a valid Firebase ID token | `permissions/user.ts`: the person's own data (`me`, `form`, the todos, `todoChanged`) |
| ADMIN | a valid token whose e-mail is VERIFIED and listed in `PLATFORM_ADMIN_EMAIL` | `permissions/admin.ts`: USER today - admin-only fields go here |
| SYSTEM | the scheduler lambda: `x-service-key` = `SERVICE_KEY` (HTTP only, never a socket) | `permissions/system.ts`: GUEST + `runDailyJobs`, no person's data |

`context.user` = `{ id, type, email, emailVerified, name, picture, lang,
via? }` (`apps/api/src/app/base/context.ts`); `via: 'mcp'` marks an AI
assistant (`assistant.md`).

**Ownership.** The maps only say "a signed-in person may call it". Every
service query carries the owner (`{ id, userId: user.id }`), so another
person's record answers "not found". Groups of people with roles inside a
group (multi-tenancy) are not in this starter.

**Two-step verification.** An account with a second factor (TOTP or phone)
gets `auth/multi-factor-auth-required`; the sign-in card asks for the code
(`secondFactors` / the resolver in `core/auth/platform-auth.ts`).

**The gateway code path.** `auth-context.ts` and `auth.config.ts` are shared
byte for byte with lambforge-starter (`starter-sync.json`), so they still
contain `TRUST_GATEWAY_USER_HEADER` and `userFromGatewayHeader`. Nothing
here sets that flag: it is `false`, and the `user` header is ignored
(`auth.e2e-spec`, "ignores a forged `user` header"). Never set it on a
public lambda - it is for a private lambda behind a gateway (skill `grow`).

## Files

- `apps/api/src/app/auth/` - `auth.config.ts`, `auth-context.ts`
  (`resolveUser`), `firebase-token.ts`, `auth.providers.ts`,
  `subscription-auth.ts`, `permissions/{guest,user,admin,system,index}.ts`
  (+ `permissions.spec.ts`, `auth-context.spec.ts`).
- `apps/api/src/app.module.ts` - `providers: [...authProviders]`.
- `apps/api/src/config.ts` - the CORS headers the browser and the scheduler
  may send.
- `apps/frontend/src/app/core/auth/` (`firebase.config.ts`,
  `platform-auth.ts`, `auth-token.ts`), `core/session/`,
  `shared/components/{app-shell,sign-in}/`.

## Config

| Where | Key | Meaning |
|---|---|---|
| `environment` secret / `apps/api/.env` (local) | `FIREBASE_PROJECT_ID` | the project whose tokens are accepted (default: the Lambforge accounts project `graphql-server-2ea53`) |
| same | `PLATFORM_ADMIN_EMAIL` | comma-separated admin e-mails |
| same | `SERVICE_KEY` | the scheduler's key; empty = nobody is SYSTEM |
| tests only | `FIREBASE_JWKS_URL` | where the signing keys come from; the e2e suite points it at its own issuer |
| frontend build env | `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_APP_ID` | your own Firebase web app |

Every host people open must be in the Firebase project's authorized domains,
or sign-in answers `auth/unauthorized-domain`.

## How to test

```bash
npx nx test api                       # auth-context.spec, permissions.spec (what GUEST / SYSTEM reach)
npm run e2e:api                       # auth.e2e-spec, subscriptions.e2e-spec (real signed tokens)
npx nx e2e frontend -- shell.spec.ts  # the sign-in card
```

A real sign-in is a manual check: `npm start`, open http://localhost:1234.

## How to debug

Skill `auth-permissions`, table *Debug*. Log prefix: `[auth] rejected
token`.

| Symptom | Cause |
|---|---|
| `Sign in required` for a signed-in person | the field is missing from `permissions/user.ts` |
| Everyone is a GUEST after a deploy | wrong `FIREBASE_PROJECT_ID` in the `environment` secret (`[auth] rejected token`) |
| Every request of the deployed page fails | the CORS preflight: a header the page sends is missing from `config.ts` |
| `runDailyJobs` answers `Sign in required` | the scheduler's `SERVICE_KEY` differs from the api's, or the api's is empty |
| An admin-only field refused | e-mail not verified or not in `PLATFORM_ADMIN_EMAIL` |
| A new field does not compile in a map | stale introspection: `npm run introspect` + `npm run build:shared` |

## Security model

- Default deny: a field missing from a role's map is refused.
- The token is the identity: no `user` header or param is trusted.
  `permissions.spec.ts` pins what a GUEST and SYSTEM can reach.
- Tokens are verified against Google's public keys (signature, issuer,
  audience, expiry); no service account, nothing stored.
- ADMIN needs a verified e-mail - anyone can sign up an unverified address.
- SYSTEM comes only from the service key over HTTP; a socket is never SYSTEM.

## Known limits

No sign-up, password-reset or e-mail verification screen (accounts are
created in Firebase / the Lambforge console); roles are global.

## Tenants (Lambforge Auth, 2026-12-21)

The token check accepts only people of `FIREBASE_TENANT_ID` when it is set, and only people without a tenant when it is not (`tenantAllowed` in `firebase-token.ts`). Lambforge Auth (Lambforge plan 88) gives an app its own users as a tenant of the accounts project; tokens of another app's tenant are refused.
