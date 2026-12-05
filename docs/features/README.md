# Features

Living docs, one per feature (current state). The change history of a
feature is in `docs/changelog.d/` - `node scripts/changelog.mjs render --feature <slug>`.

## Writing a feature doc

One file per feature, `docs/features/<feature>.md`, named by the same
kebab-case slug the changelog uses (`node scripts/changelog.mjs features`). It
describes what is true NOW - history goes in `docs/changelog.d/`. Update it in
the same change as the code.

Outline (drop sections that don't apply):

1. **Header** - status + date, feature slug, one paragraph: what the user gets.
2. **How it works** - the flow, end to end.
3. **Files** - where each part lives (path -> responsibility).
4. **Config / limits** - env vars, timeouts, quotas.
5. **How to test** - exact commands, plus manual steps.
6. **How to debug** - symptom -> where to look.
7. **Security model** - who can do what, what is validated where.
8. **Known limits / next steps.**

## Features

| Feature | Doc | What |
|---|---|---|
| `todos` | [todos.md](todos.md) | The example domain end to end - API, shared rules, form, page, live channel, daily cleanup, MCP tools, tests - and how to replace it |
| `account` | [account.md](account.md) | `me` / `viewer` and the `users` record |
| `assistant` | [assistant.md](assistant.md) | The MCP server: the app as tools for an AI assistant acting as the signed-in person (`mcpGraph: api` is an assumption) |
| `platform-auth` | [platform-auth.md](platform-auth.md) | Firebase sign-in (two-step verification), roles GUEST / USER / ADMIN / SYSTEM, default-deny permission maps, the service key |
| `subscriptions` | [subscriptions.md](subscriptions.md) | Live updates over the api's own WebSocket, in-process pub/sub, per-person channels |
| `connection-modules` | [connection-modules.md](connection-modules.md) | MongoDB (or memory) and optional NATS connect in modules; the document store with its in-memory twin |
| `dynamic-forms` | [dynamic-forms.md](dynamic-forms.md) | Forms defined once in shared: served by the API, validated by both, rendered by `<dynamic-form>` |
| `graphql-contract` | [graphql-contract.md](graphql-contract.md) | The generated introspection as the only API types |
| `i18n` | [i18n.md](i18n.md) | English and Bulgarian on both sides |
| `theming` | [theming.md](theming.md) | Themes, brand by environment variables / runtime config |
| `deployment` | [deployment.md](deployment.md) | Four lambdas (api, scheduler, mcp, web) in YOUR project, the Free plan fit, the `environment` secret, one command, CI |
| `e2e` | [e2e.md](e2e.md) | Jest API e2e against the built bundle; Playwright with mocked GraphQL |

The feature `repo` (repo setup, tooling, dependencies) needs no doc.
