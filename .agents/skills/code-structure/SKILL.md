---
name: code-structure
description: Where code goes and how it imports in every app - modules with one entry point (index.ts), features by route with one folder per component, relative imports inside a module, the entry-point alias from outside, layers that point down, domains / features that never import each other, the one api app (layers base -> database -> auth -> domains, relative imports, no aliases), lazy modules that are never re-exported, the ESLint boundaries rule, the frontend alias lists (tsconfig paths, aliases.cjs). USE BEFORE creating a file, folder, component, service, route, domain, layer or module, moving code, adding an import alias, or when ESLint reports boundaries/entry-points.
---

# Code structure

Guide: `docs/handbook/04-code-structure.md`. Rule: `tools/eslint/boundaries.mjs`
(each app's `eslint.config.mjs` passes its module / layer / feature lists).

## Where

| App | Modules (entry point = `index.ts`) | Layers, lowest first |
|---|---|---|
| `apps/api` | one folder per layer or domain in `src/app/`: `base`, `database`, `auth`, `account`, `forms`, `todos` | `base` (`constants.ts` = `ENVIRONMENT`, `context.ts`, `errors.ts`; + `src/config.ts`) -> `database` -> `auth` -> a domain (ESLint `layers` and `domains` in `apps/api/eslint.config.mjs`) |
| `apps/scheduler` | `src/main.ts`, `src/context.ts` | - (no shared code with the api) |
| `apps/frontend` | `app/core/<module>` (`@core/app`, `@core/i18n`, `@core/navigation`, `@core/providers`, `@core/theme`...), `app/shared/<module>` (`@shared/styles`, `@shared/icons`), `app/shared/components/<name>` (`@shared/components/dynamic-form`) | config (`environment.ts`, `@introspection`) -> core -> shared -> a feature (route folders: `todos`, `welcome`, `not-found`) |
| `packages/shared` | one folder per area (`dates`, `forms`, `i18n`, `introspection`, `todos`), all exported from `src/index.ts` | - |

- Frontend: a service used by 2+ features -> `core/<module>`; a reusable
  component -> `shared/components/<name>`; everything else in its route's
  folder, one folder per component (`todos/components/todos-page/`), the
  store in `<feature>/store/` (skill `frontend-store`).
- API: a domain = one module folder in `apps/api/src/app/` (module,
  controller, subscription, service, types, records, jobs -
  `apps/api/src/app/todos/`). Domains never import each other: what two need
  goes DOWN into a layer (`base`, `database`, `auth`), and a domain may READ
  another's collection through `Stores` (skill `data-access`).
- Both sides need it and it is pure -> `packages/shared` (form rules,
  messages, `isDue`, `byUrgency`).

## Imports

- **Inside** a module or feature: relative (`./todos-actions`) - never the
  module's own alias (its entry imports you back: a cycle, and DI injects
  `undefined`).
- **From outside**: only the entry point (`../database`, `@core/app`,
  `@shared/styles`) - never a file behind it. The api has no path aliases:
  everything in it is relative, the rest is `@starter/shared`.
- **Direction**: a file never imports a higher layer; domains / features
  never import each other (move what both need down).
- An entry point never re-exports a **lazy** module:
  `@core/auth/platform-auth` (Firebase) is its own entry, loaded with
  `import()` by `@core/session`; re-exporting it from `core/auth/index.ts`
  puts the Firebase SDK in the main bundle.
- Workspace packages are imported by package name (`@starter/shared`),
  never through a tsconfig path. A new one is found after `npm install`
  (links the workspace) and `npx nx sync` (tsconfig references).
- Frontend aliases always have a module after them (`@core/session`):
  Parcel rejects a bare `@core`.

## A new frontend module / alias (three lists, kept equal)

1. `apps/frontend/tsconfig.json` `paths` (the bundler and the editor).
2. `apps/frontend/aliases.cjs` (ESLint import sorting + boundaries, Jest
   `moduleNameMapper`).
3. `apps/frontend/eslint.config.mjs`: `modules`, the right `layers` entry,
   and for a route folder the `features` list.

Frontend `core/<x>`, `shared/<x>` and `shared/components/<x>` folders are
found automatically (`each: true`, `nested`): they only need an `index.ts`.

## A new API layer / domain

- A domain: a folder `apps/api/src/app/<domain>/` with an `index.ts` that
  exports its module, the module in `app.module.ts`, the folder in
  `domains` of `apps/api/eslint.config.mjs` (skill `add-feature`).
- A layer: a folder in `apps/api/src/app/<layer>/` with an `index.ts`, its
  row in `layers` of `apps/api/eslint.config.mjs` (in order: it may import
  only the rows above it).
- A second lambda: a new app under `apps/` (skill `new-app`). Code shared by
  two lambdas is the moment for a shared server package (skill `grow`).

## Verify

```bash
npx nx run-many -t lint typecheck -p <app>
npx nx build frontend      # the main bundle must not grow by a lazy module
```

ESLint runs from each project folder (no root config): an editor marking
every file needs `eslint.workingDirectories` (`.vscode/settings.json`).
