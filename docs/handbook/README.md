# Handbook

How the system is built and how to work on it. The handbook explains;
`docs/features/*.md` keep the current state of each feature and
`docs/changelog.d/` records every change
(`node scripts/changelog.mjs render --feature <f>`).

| # | Guide | Read it when |
|---|---|---|
| 1 | [Architecture](01-architecture.md) | first - the parts, a request end to end, local vs deployed |
| 2 | [API](02-api.md) | the one api app, its layers, domains, services, the document store, RxJS |
| 3 | [Frontend](03-frontend.md) | components, the store loop, documents, the app store, live data |
| 4 | [Code structure](04-code-structure.md) | before adding a file, module, route or import |
| 5 | [Testing](05-testing.md) | what to test where; writing and running specs and e2e |

The worked example of everything is the `todos` domain
([`docs/features/todos.md`](../features/todos.md)) - read it next to the
handbook, then replace it with your own domain.

This starter is ONE API lambda on purpose. When it outgrows that, skill
`grow` says when and how to split, and
[lambforge-starter](https://github.com/Stradivario/lambforge-starter) is the
bigger shape built out (a gateway, an app per domain, NATS, a WebSocket
server, notifications, an admin panel).

Skills (`.agents/skills/<name>/SKILL.md`) are the short checklists an agent
loads before a task; the table is in `AGENTS.md`. Start-up and commands:
`AGENTS.md` and `README.md` (repo root).
