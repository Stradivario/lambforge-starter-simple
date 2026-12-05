---
name: add-feature
description: Add a feature end to end in this repo - a resolver in a domain folder of the one api app (types, service scoped by owner, records in the document store), permission entry, both languages, generated types, MCP tool, frontend documents + store + page, specs and e2e. USE BEFORE adding a query, mutation, subscription, collection, page or route, a new domain (= a new folder in apps/api/src/app), or when a new resolver answers "Sign in required" / "Not allowed".
---

# Add a feature

Reference: the example domain `todos` - `apps/api/src/app/todos/`,
`packages/shared/src/todos/`, `apps/frontend/src/app/todos/` +
`core/providers/todos/`. Copy its shape, then replace it (skill `new-app`).
Work in this order - each step is checked by the next.

## 1. API (`apps/api/src/app/<domain>/`)

The whole API is one app. A new area is a new FOLDER here, not a new
lambda (skill `grow` says when that changes).

1. `<domain>.types.ts` - hand-built `GraphQLObjectType` / input types, a
   `description` on every type, field and argument (the MCP server shows
   them to assistants), `GraphQLNonNull` where the API always answers
   (skill `graphql-conventions`).
2. `<domain>.records.ts` - `type XRecord = Omit<IX, '__typename' | ...> &
   { userId: string }` (the generated type + what never leaves the API;
   `todos.records.ts`). A new collection: `COLLECTIONS` in
   `apps/api/src/app/database/database.tokens.ts` + `INDEXES` in
   `mongo-stores.ts` (skill `data-access`).
3. `<domain>.service.ts` - ALL the logic, Observables only (no
   `async`/`await`). Every store call carries the owner
   (`{ id, userId: user.id }`), so another person's record answers
   `notFound(user.lang, 'thing.x')` (`TodosService.own`). Refuse with
   `refusal(user.lang, 'error.x')` from `../base` (`base/errors.ts`). Input
   is checked with the shared form (`validateForm(TODO_FORM, values,
   user.lang)` - skill `dynamic-forms`). Pure rules both sides need go to
   `packages/shared/src/<domain>/` with a spec.
4. The controller - thin: `@Type` above `@Query` / `@Mutation`, `user`
   from `context`, never an owner from an argument. The FIRST sentence of
   the description says when to use it. Do not name an injected service
   like a resolver method (`private todos` + `todos()`).
5. Live on the person's other devices? Publish from the service after the
   save, and a `<domain>.subscription.ts` controller in the same folder
   (skill `subscriptions`, `todos.subscription.ts`).
6. `<domain>.module.ts` (controllers + providers) and `index.ts`
   (exports the module); the module in `apps/api/src/app.module.ts`
   `imports`; the folder in `domains` of `apps/api/eslint.config.mjs`.
7. **Permissions** - the field in `apps/api/src/app/auth/permissions/user.ts`
   (or `admin.ts`): missing = denied for everyone (skill `auth-permissions`).
8. Recurring work? A method called from `runDailyJobs` (skill
   `cron-function`) - never a timer.

## 2. Contract

1. `npx nx start api` (:9000), then `npm run introspect` (root): regenerates
   `packages/shared/src/introspection` and `apps/frontend/src/app/@introspection`.
2. `npm run build:shared`. Use the generated `I*` types; never a hand copy.
3. A tool for assistants: an operation in `apps/mcp/lambforge.yaml`
   (skill `mcp-server`).

## 3. Frontend

1. Documents: `core/providers/<domain>/{queries,mutations,subscriptions,fragments}/*.graphql`
   (one small named document per field), `npm run introspect` again,
   restart Parcel.
2. Store in `src/app/<feature>/store/` (skill `frontend-store`): load with
   `this.app.live()` so the list reloads after a reconnect or when the tab
   comes back (`todos-effects.ts`).
3. Page (skill `frontend-screen`), texts in `core/i18n/dict/<feature>.ts`
   in BOTH languages (skill `i18n`), look from `shared/styles` (skill `theming`).
4. A route: `PATHS` / `PAGES` in `core/navigation/pages.ts`, the route in
   `app.module.ts`, the folder in `features` of
   `apps/frontend/eslint.config.mjs`.

## 4. Tests (skills `testing`, `e2e-tests`)

- The shared rule's spec; a service spec over `new MemoryStores()`.
- `apps/api/e2e/<domain>.e2e-spec.ts` on `startApi('api', issuer.env)` with
  `people(api, issuer)(uid('ada'))`: works for its owner, another person's
  record answers "not found", a guest is refused (`todos.e2e-spec.ts`).
  The operations as constants in `e2e/support/scenario.ts`.
- `permissions.spec.ts` when the field is for GUEST or SYSTEM.
- `apps/frontend/e2e/<feature>.spec.ts`, its resolvers in
  `e2e/support/mocks/<domain>.ts` (spread into `graphql-mock.ts`), a
  factory in `mocks/factories.ts`, the list in `mocks/state.ts`.

## 5. Finish

`npm run verify`, `npm run e2e:frontend`, a changelog fragment and the
feature doc (skill `changelog`).

## A new domain

A folder `apps/api/src/app/<domain>/` in the shape of `todos/`, its module
in `app.module.ts`, the folder in `domains` of `apps/api/eslint.config.mjs`.
Domains never import each other: what two need goes to a lower layer
(`base`, `database`, `auth`); reading another domain's collection goes
through `Stores`. It is NOT a new lambda. A webhook or a scheduled job is
(skills `plain-lambda-function`, `cron-function`); splitting the API by
domain is skill `grow`.

## Pitfalls

- `'x' is a lazy provider ... must be lazy too`: a provider with
  `deps: [Database]` / `[Stores]` needs `lazy: true`.
- `Sign in required` for a signed-in user: not in `permissions/user.ts`.
- The permission map does not compile: stale introspection - step 2.
- A type used as a decorated method's parameter must be `import type`.
- A frontend query is "missing" after adding a `.graphql` file:
  introspect, `npx nx clean frontend`, restart Parcel.
- A header the page sends for the new feature: add it to the CORS list in
  `apps/api/src/config.ts`, or every request of the deployed page fails.
