# 3. Frontend (`apps/frontend`)

```
src/index.html, main.ts          Parcel entry, Bootstrap(AppModule)
src/static/                      favicon, robots.txt
src/app/environment.ts           build-time + run-time settings (GRAPH_URL, GRAPH_WS_URL, APP_NAME...)
src/app/app.module.ts            THE route table (lazy features)
src/app/@introspection/          GENERATED types + documents
src/app/core/core.module.ts      the Apollo client (token + x-lang per request, fresh token per socket)
src/app/core/app/                the app store: session, language, theme, the live socket; user$, live(), withContext()
src/app/core/base/               BaseGraphqlService (typed transport, retry)
src/app/core/graphql/            combineQueries - one request per page
src/app/core/providers/          ApiProvider + <domain>/{queries,mutations,subscriptions,fragments}/*.graphql
src/app/core/auth/ session/      Firebase (lazy chunk) and SessionService
src/app/core/navigation/         PATHS / PAGES
src/app/core/i18n/ theme/ forms/ helpers/ operators/
src/app/shared/components/       app-shell, sign-in, dynamic-form
src/app/shared/styles/ icons/    the building blocks of a page, the logo
src/app/todos/ welcome/ not-found/   features = routes
e2e/                             Playwright (mocked API)
```

## Pages

| Path | Feature | Who |
|---|---|---|
| `/` | todos (the example), live on every device | signed in |
| `/welcome` | public page: what the app does | everyone |
| anything else | not found | everyone |

`PATHS` / `PAGES` (`core/navigation/pages.ts`) are written once; the route
table and the menu read them. The menu has one link (todos). Guests get the
sign-in card from `<app-shell protected>` (Google or e-mail + password,
with two-step verification); the shell also holds the menu, the language
switch and the user menu (theme, sign out).

## Components

Real web components with shadow DOM. Two styles:

- **Data-driven** (`@rhtml/component`): `State` returns an Observable (the
  view model), `Render` draws it, `Providers` lists the services, events call
  Reader methods that receive those services. Pages and anything with data.
- **Pure UI** (`@rxdi/lit-html` `Component`): `@property()` in, events out,
  no services (`not-found.component.ts`, `<dynamic-form>`).

`State` is called once; the renderer subscribes for the life of the element.
Services are injected as fields (`@Inject(X) private x!: X`), never through
the constructor.

## The store loop

```
 component ── dispatch(action) ──► reducer ──► state$ ── select(model) ──► Render
                    │                                         ▲
                    └──────► effects (API, router, timers) ───┘  dispatch results
```

One store per feature (`todos/store`: actions, reducer, effects, state,
store), on `@rxdi/redux-store` 7, typed: `createStore<State, AnyAction>`,
`ofType(creator)` narrows the action, `createEffect<State>()` types
`action$` / `state$`, `{ dispatch: false }` for an effect that emits nothing
to dispatch. Effects are the thunks - every async flow, chaining, and
"two clicks" confirmations - and must be listed in the store's
`createEpicRegistry`. An effect sees the state BEFORE its action. Skill
`frontend-store`.

## The app store (`core/app`)

Features do not copy the session; they ask the app store:

- `app.user$` - the signed-in person (emits when someone is, and when the
  person changes);
- `app.live()` - the same, AND again after a catch-up (the socket
  reconnected, the tab is visible again, the browser is back online): list
  pages load with it, so the todos reload after a gap;
- `app.withContext(model$)` - a view model + the language + who is signed in.

## Data

- Documents are `.graphql` files under `core/providers/<domain>/`;
  `npm run introspect` generates the types and the `DOCUMENTS` map. Code
  names a document by file name.
- `ApiProvider.read / readAll / write` - `no-cache`, no retry (errors show at
  once). `readAll` merges several queries into ONE request per page (the
  todos list + the `todo` form).
- `ApiProvider.listen(<subscription document>)` - over the WebSocket
  (`GRAPH_WS_URL`, the same api lambda), opened with the first
  subscription. Every connect sends a fresh token (`connectionParams` in
  `core.module.ts`).
- A GraphQL error surfaces as the sentence the API wrote for the user
  (`messageOf(e)` in `core/helpers`); effects put it in the state.

## Session

`SessionService` (`core/session`): Firebase restores the session -> the API
answers `me` -> the role drives the UI. Firebase is a lazy chunk
(`import('@core/auth/platform-auth')`) that a guest's first paint does not
need.

## Look

Themes are CSS-variable sets on `<html data-theme>` (`core/theme`);
components use only `var(--x)`. Shadow DOM means global CSS does not reach
inside a component - shared rules (`.btn`, `.card`, `.field`) live in
`shared/styles`. Branding is configuration (`APP_NAME`, `APP_THEME`...,
`docs/features/theming.md`).

## Build

`npx nx start frontend` (Parcel dev server on :1234 into `.dev-dist/`),
`npx nx build frontend` -> `dist/` with content-hashed files and an empty
`lambforge-config.json`. Parcel inlines `process.env.X` at build time
(`environment.ts`), reads `paths` from the app's `tsconfig.json` and the
decorator settings from the ROOT `tsconfig.json`. The browser tests run
their own Parcel on :1240 (`.e2e-dist`, `.parcel-cache-e2e`).
