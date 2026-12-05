# 4. Code structure

Three rules, checked by ESLint (`tools/eslint/boundaries.mjs`) on resolved
paths:

1. **Inside a module, import relatively** - never through the module's own
   alias (its entry point imports you back: a cycle, and a decorated class is
   `undefined` inside a cycle, so DI injects nothing).
2. **From outside, only the entry point** (`index.ts`): `@core/app`,
   `../database`. Never a file behind it.
3. **Layers point down, domains / features never import each other.**

## Modules and layers

| Project | Layer (lowest first) | What lives there |
|---|---|---|
| `apps/api` | base | `src/app/base/` - `constants.ts` (`ENVIRONMENT`), `context.ts`, `errors.ts`; and `src/config.ts` |
| | database | `src/app/database/` - the connection and the document store |
| | auth | `src/app/auth/` - identity, permission maps, the socket's auth |
| | a domain | `src/app/account/`, `src/app/forms/`, `src/app/todos/` - never import each other |
| frontend | config | `environment.ts`, `@introspection` |
| | core | `app/core/<module>` - services used by several features |
| | shared | `app/shared/<module>`, `app/shared/components/<name>` - reusable UI |
| | a feature | one folder per route: `app/todos`, `app/welcome`, `app/not-found` |

The lists live in each app's `eslint.config.mjs`: `layers` and `domains` of
`apps/api/eslint.config.mjs` (a new domain goes there), and the frontend's
`modules`, `layers`, `features` (a new route folder goes there too).

Files directly in a container folder are open (`core/core.module.ts`,
`shared/shared.module.ts`, `app.module.ts`): they wire modules together.

## Where does it go?

- Two api domains need the same thing -> a lower layer (`base`, `database`,
  `auth`), or read the other domain's collection through `Stores`.
- Two features need the same service -> frontend `core/<module>`.
- Two features need the same component -> `shared/components/<name>`.
- The API and the frontend need the same rule -> `packages/shared` (pure:
  no I/O, no framework).
- Otherwise -> the domain's or feature's own folder. One folder per
  component.

## Entry points

`index.ts` exports what others use - and nothing that has a cost at import:

- never a lazy module (`core/auth/platform-auth.ts` is loaded with
  `import()`; it is declared `lazy` in the ESLint config so the alias path to
  the file is allowed);
- an api domain's `index.ts` exports its module class (what `app.module.ts`
  imports); a layer's `index.ts` what the domains use.

## Aliases

Only the frontend has path aliases: ONE list, `apps/frontend/aliases.cjs`,
used by ESLint (import groups + boundaries) and Jest (`moduleNameMapper`);
`tsconfig.json` `paths` must say the same for the bundler and the editor:
`@core`, `@shared`, `@introspection`, `@app`. The api has none: its own
files are relative, `@starter/shared` is a workspace package. Imports are
sorted: packages, then the app's aliases, then relative files
(`npm run lint:fix`).

`@starter/shared` resolves to its built `dist/` (in Jest to its source,
`tools/jest/preset.cjs`). A new package or app is found after `npm install`
(links the workspace) and `npx nx sync` (tsconfig references).

## Adding things

Skills `code-structure` (the lists), `add-feature`, `new-app`. A second
lambda: skills `plain-lambda-function`, `cron-function`; splitting the api:
skill `grow`.
