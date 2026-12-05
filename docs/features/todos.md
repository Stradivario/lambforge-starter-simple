# Todos (the example domain)

**Status:** built 2026-12-05 · **Feature:** `todos` · lambda `api`
(`apps/api/src/app/todos`) · frontend `/`.

A signed-in person keeps their own todos: a title, notes, a priority and a
due date. They see the open ones first (nearest due date, then priority),
tick them off, edit and delete them, and every change shows up on their
other devices without a reload. Once a day the scheduler deletes the todos
that were done long ago.

It exists to show every pattern of the starter in one small domain. Copy its
shape for your first real domain, then delete it ("How to replace it" below).

## How it works

```
/ (todos page) -> TodosStore effects -> ApiProvider (typed .graphql documents)
  -> api (verifies the token): TodosController -> TodosService
       1. validateForm(TODO_FORM, ...)   the same rules the page ran
       2. Stores.collection('todos')     every query carries userId: user.id
       3. publish todos.<userId>         -> pub/sub -> todoChanged on the same lambda
```

- **Ownership.** `TodosService.own()` reads `{ id, userId: user.id }`;
  another person's todo answers "The todo was not found" (`thing.todo`),
  never "forbidden".
- **One form, two checks.** `TODO_FORM` (`packages/shared/src/forms`) is
  served by `form(name: "todo")`, rendered by `<dynamic-form>` and checked by
  the page's store (no request for a wrong draft) AND by the service (the API
  never trusts the client). `updateTodo` checks the whole todo as it would be
  after the change.
- **Shared rules.** `packages/shared/src/todos`: `TODO_PRIORITIES`,
  `isDue`, `isOverdue`, `byUrgency` (the list's order), `daysUntil`. The API
  sorts with `byUrgency` and computes `overdue` when it sends a todo
  (`sentTodo`); the page uses the same functions.
- **Live.** Every change is published on `todos.<userId>` (`todosChannel` in
  `todos.records.ts`) as `{ todo, deleted }`. `TodosSubscription`
  (`todos.subscription.ts`, in the same `api` lambda) subscribes a socket
  only to the channel of its own VERIFIED user - never an argument. The page
  listens and applies a change idempotently (the tab's own change comes back
  too). A failed publish is logged (`[todos] change not published`), never an
  error: the change is already saved.
- **Daily cleanup.** The scheduler lambda POSTs
  `mutation { runDailyJobs { date removed } }` to the api with the
  `x-service-key` header. The api makes that caller SYSTEM, which may call
  `runDailyJobs` and nothing else. `TodoJobs.runDaily()` (`todos.jobs.ts`)
  deletes done todos whose `doneAt` is more than `KEEP_DONE_DAYS` before
  today. Idempotent: a second run the same day finds nothing.
- **Delete** is two clicks on the page; an armed button disarms after 4 s
  (`ARMED_MS` in the store's effects).

## API

| Field | Type | Role |
|---|---|---|
| `todos(openOnly: Boolean)` | `[Todo!]!` | USER |
| `todo(id: String!)` | `Todo!` | USER |
| `createTodo(input: TodoInput!)` | `Todo!` | USER |
| `updateTodo(id: String!, input: TodoUpdateInput!)` | `Todo!` | USER (only the fields that change) |
| `setTodoDone(id: String!, done: Boolean!)` | `Todo!` | USER |
| `deleteTodo(id: String!)` | `Boolean!` | USER |
| `todoChanged` (subscription) | `TodoChange! { todo, deleted }` | USER |
| `runDailyJobs` | `JobReport! { date, removed }` | SYSTEM only |

`Todo { id title notes priority dueDate done doneAt overdue createdAt
updatedAt }`. Limits (the form): title required, up to 200 characters; notes
up to 4000; priority `LOW | NORMAL | HIGH` (default `NORMAL`); `dueDate`
`YYYY-MM-DD`.

## Files

| Path | Responsibility |
|---|---|
| `apps/api/src/app/todos/todos.module.ts` | the module (registered in `apps/api/src/app.module.ts`) |
| `apps/api/src/app/todos/todos.types.ts` | `Todo`, `TodoChange`, `TodoInput`, `TodoUpdateInput`, `JobReport` |
| `apps/api/src/app/todos/todos.controller.ts` | the resolvers (thin), `runDailyJobs` |
| `apps/api/src/app/todos/todos.service.ts` | form check, owner scope, publish |
| `apps/api/src/app/todos/todos.subscription.ts` | `todoChanged`: the channel from the verified user |
| `apps/api/src/app/todos/todos.records.ts` | `TodoRecord` (generated type + `userId`), `todosChannel` |
| `apps/api/src/app/todos/todos.jobs.ts` | the daily cleanup |
| `apps/api/src/app/database/database.tokens.ts`, `mongo-stores.ts` | `todos` in `COLLECTIONS`; its indexes |
| `apps/api/src/app/auth/permissions/user.ts`, `system.ts` | who may call what |
| `packages/shared/src/todos/` (+ `todos.spec.ts`) | the pure rules |
| `packages/shared/src/forms/index.ts` (`TODO_FORM`), `texts.ts` | the form and its texts (en + bg) |
| `packages/shared/src/i18n/messages.ts` | `thing.todo` and the refusals |
| `apps/frontend/src/app/core/providers/todos/` | the `.graphql` documents |
| `apps/frontend/src/app/todos/` | lazy module, page, store |
| `apps/frontend/src/app/core/navigation/pages.ts` | `PATHS.todos = '/'`, the menu entry |
| `apps/mcp/lambforge.yaml` | tools `ListTodos`, `CreateTodo`, `UpdateTodo`, `SetTodoDone` |
| `apps/scheduler/` | calls `runDailyJobs` once a day |

## Config

`KEEP_DONE_DAYS` (default `30`): done todos older than this many days are
deleted by the daily job. `FIXED_TODAY` (`YYYY-MM-DD`, e2e only) freezes
"today".

## How to test

```bash
npx nx test shared                 # todos.spec (rules), forms.spec (the todo form)
npx nx test api                    # permissions.spec (who may call what)
npx nx test scheduler              # main.spec: the request it sends, the errors it reports
npm run e2e:api                    # todos.e2e-spec: CRUD through the form, ownership, the daily job;
                                   # subscriptions.e2e-spec: a change reaches the other devices only
npx nx e2e frontend -- todos.spec.ts
```

By hand: `npm start`, open http://localhost:1234, sign in, add a todo, open
the same page in a second window and tick it off in the first.

## How to debug

| Symptom | Look at |
|---|---|
| `Sign in required` | the caller is a GUEST: the token (`platform-auth.md`) |
| `The todo was not found` | the todo belongs to another account, or is already deleted |
| A change does not reach the other window | `[todos] change not published` in the api log; the socket (`subscriptions.md`); more than one replica without `PUBSUB=nats` |
| Old done todos are not deleted | the scheduler log (`[scheduler] failed: ...`); `Sign in required` there = its `SERVICE_KEY` differs from the api's |
| Everything is gone after a deploy | no `MONGO_URI`: data was kept in memory (`connection-modules.md`) |
| The page accepts what the API refuses | the page did not validate with the SERVED form (`dynamic-forms.md`) |

## How to replace it

The domain touches these places; keep the shape, change the names:

1. **The API**: `apps/api/src/app/todos/` -> `apps/api/src/app/<domain>/`
   (module, types, controller, service, records, subscription, jobs); its
   module in `apps/api/src/app.module.ts`; its folder in `domains` of
   `apps/api/eslint.config.mjs`; its collection in `COLLECTIONS`
   (`database/database.tokens.ts`) and `INDEXES` (`database/mongo-stores.ts`).
2. **Access**: the fields in `apps/api/src/app/auth/permissions/user.ts`
   (and `permissions.spec.ts`).
3. **Daily job**: `todos.jobs.ts` and `runDailyJobs`. The scheduler expects
   `runDailyJobs { date removed }` (`apps/scheduler/src/main.ts`), so change
   both sides together.
4. **Shared**: `packages/shared/src/todos`, `TODO_FORM` in `FORMS` (+ texts),
   `thing.todo` in `messages.ts`.
5. **Frontend**: `app/todos/`, `PATHS` / `PAGES`, the route in
   `app.module.ts`, the folder in `features` of
   `apps/frontend/eslint.config.mjs`, `core/providers/todos/`, the page's
   dictionary in `core/i18n/dict/`.
6. **Assistant**: the todo operations in `apps/mcp/lambforge.yaml`.
7. **Tests**: `apps/api/e2e/todos.e2e-spec.ts`, `subscriptions.e2e-spec.ts`
   (+ `support/scenario.ts`), `apps/frontend/e2e/todos.spec.ts`,
   `e2e/support/mocks/`.
8. `npm run introspect`, `npm run build:shared`, `npm run verify`,
   `npm run e2e:frontend`. Steps in detail: skill `add-feature`.
