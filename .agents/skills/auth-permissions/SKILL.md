---
name: auth-permissions
description: The auth and permission model - Firebase ID tokens (the Lambforge accounts project) verified by the public api itself, two-step verification, account roles GUEST/USER/ADMIN/SYSTEM (SYSTEM = the scheduler's service key), default-deny permission maps (@gapi/ac), and ownership in the service (every query carries `userId`). USE BEFORE adding or changing a resolver's access, a role, admin-only fields, whose data a caller may touch, or when a call answers "Sign in required" / "Not allowed", or everyone is suddenly a GUEST.
---

# Auth and permissions

Doc: `docs/features/platform-auth.md`. Code: `apps/api/src/app/auth/`,
`apps/api/src/config.ts` (CORS), `apps/frontend/src/app/core/{auth,session}`.

## How identity flows

1. The browser signs in with Firebase (`core/auth/platform-auth.ts`: Google
   or e-mail + password) and sends `Authorization: Bearer <ID token>` and
   `x-lang` on every request (`core/core.module.ts`).
2. The api is PUBLIC and there is nothing in front of it: it verifies the
   token itself (`firebase-token.ts`, Google's public keys) on every request
   and trusts no `user` header.
3. `ON_REQUEST_HANDLER` (`auth.providers.ts` -> `auth-context.ts`
   `buildContext`) puts the caller in `context.user` (`IUserType` in
   `apps/api/src/app/base/context.ts`):
   `{ id, type, email, emailVerified, name, picture, lang, via }`. No /
   invalid token = GUEST. ADMIN = a **verified** e-mail in
   `PLATFORM_ADMIN_EMAIL`. `x-service-key` = `SERVICE_KEY` = SYSTEM (the
   scheduler). `via: 'mcp'` = an AI assistant (skill `mcp-server`).
4. `RESOLVER_HOOK` checks every resolver against the role's map.
5. **WebSockets**: `auth/subscription-auth.ts` verifies the socket's own
   token (connection params) once per socket; a socket is never SYSTEM -
   skill `subscriptions`.

No guards or interceptors: these hooks plus the maps are the door.

## Two layers

| Layer | Question | Where |
|---|---|---|
| Account role (GUEST < USER < ADMIN; SYSTEM apart) | may this kind of caller call this field at all? | `permissions/{guest,user,admin,system}.ts`, checked by `RESOLVER_HOOK` |
| Ownership | is this record the caller's? | the service: every store call carries `userId: user.id`; another person's record answers "not found" |

```ts
// TodosService.own - the caller's record or "not found", never "forbidden"
return this.todos.findOne({ id, userId: user.id }).pipe(
  map((todo) => { if (!todo) throw notFound(user.lang, 'thing.todo'); return todo; }),
);
```

Groups of people sharing data (a workspace with members and roles inside
it) are not in this starter: that is a membership check in the service and
a field like `workspaceId` in every `where`.

## Permission maps (`apps/api/src/app/auth/permissions/`)

`guest.ts` < `user.ts` < `admin.ts`, each spreading the one below;
`system.ts` = GUEST + `runDailyJobs`. **A resolver missing from a map is
denied.**

```ts
export const USER: RolePermissions = {
  ...GUEST,
  todos: query,
  createTodo: mutation,
  todoChanged: subscription,   // { subscription: { enabled: true } }
};
```

- Keys are typed by the generated `IQuery & IMutation & ISubscription`:
  introspect first (`npm run introspect` + `npm run build:shared`).
- Admin-only: the field only in `admin.ts`, AND the service checks again
  (`refusal(user.lang, 'error.admin-only', undefined, 'forbidden')`).
- SYSTEM is the scheduler only: give it exactly the jobs it runs, never a
  person's data.
- `permissions.spec.ts` pins what GUEST and SYSTEM reach: adding to them
  is a decision.

## Checklist: a new resolver

1. Controller method (thin) - `user` from `context`.
2. Entry in every role map that may call it.
3. The service scopes every store call by `userId`.
4. An e2e case: "another person's record answers not found", a guest gets
   `Sign in required` (`apps/api/e2e/todos.e2e-spec.ts`, `auth.e2e-spec.ts`).

## Rules

- Never trust an owner / role from arguments or from the client.
- `auth-context.ts` and `auth.config.ts` are shared with lambforge-starter
  (`starter-sync.json`), so they carry `TRUST_GATEWAY_USER_HEADER` and
  `userFromGatewayHeader`. Here nothing sets the flag: never set it - the
  api is public, and trusting a `user` header there lets anyone be anyone.
  It belongs to a PRIVATE lambda behind a gateway (skill `grow`).
- `_service` and `status` stay in `guest.ts` (the MCP runtime's schema
  probe, the runtime health check).
- A header the web app or the scheduler sends must be in the CORS list of
  `apps/api/src/config.ts`, or the browser's preflight fails.
- Two-step sign-in: the first step fails with
  `auth/multi-factor-auth-required`; `secondFactors(error)` /
  `verifySecondFactor` in `platform-auth.ts` resolve it from THAT error,
  which the sign-in card keeps.

## Debug

| Symptom | Look at |
|---|---|
| Everyone is GUEST when deployed | api log `[auth] rejected token`: wrong `FIREBASE_PROJECT_ID` in the `environment` secret |
| Everyone is GUEST locally | the frontend's Firebase project differs from the API's `FIREBASE_PROJECT_ID`; API log `[auth] rejected token` |
| Every request of the deployed page fails | the CORS preflight: a header missing from `config.ts` |
| `Sign in required` for a signed-in user | the field is missing from `permissions/user.ts` |
| `Not allowed` | the role's map lacks it (ADMIN-only) |
| `runDailyJobs` refused | the scheduler's `SERVICE_KEY` differs from the api's, or it is empty |
| An admin is only a USER | e-mail not verified, or not in `PLATFORM_ADMIN_EMAIL` |
| `auth/unauthorized-domain` at sign-in | the host is missing from the Firebase project's authorized domains |
