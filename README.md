# Lambforge starter (simple)

The smallest real app on [Lambforge](https://lambforge.com), in one Nx
monorepo: ONE GraphQL lambda that serves queries, mutations and live
subscriptions, sign-in with Firebase, a daily scheduler, an MCP server for AI
assistants and a small web app. Two languages, themes by settings,
backend-defined forms, tested and documented. It fits the Free plan and
deploys with one command. The only domain is an example - a person's todo
list - to replace with your own.

| | |
|---|---|
| `apps/api` | The whole API (`@gapi/core`, `@rxdi` DI, RxJS): queries, mutations and the WebSocket in one public lambda. Data in memory, or MongoDB when `MONGO_URI` is set |
| `apps/scheduler` | A daily cron lambda: calls `runDailyJobs` on the api with a service key |
| `apps/mcp` | An MCP server: your app as tools for an AI assistant (yaml only) |
| `apps/frontend` | The web app: Lit web components, a store per feature, typed GraphQL, Parcel. The shell, sign-in (incl. two-step), themes, languages, dynamic forms, todos with live changes, a welcome page |
| `packages/shared` | Generated API types + the rules both sides run |

## Run it locally

Node from [`.nvmrc`](.nvmrc) (24), npm 11+. Nothing else to install.

```bash
npm install
cp apps/api/.env.example apps/api/.env
npm run build:shared
npm start                # api :9000 (playground /altair) and web :1234
```

Open http://localhost:1234. Data is kept in memory until you set
`MONGO_URI` in `apps/api/.env` (`npm run infra:mongo` starts a MongoDB in
Docker). Check everything with `npm run verify` and `npm run e2e:frontend`.

With an AI assistant: say "prepare the project" (skill `prepare-project`).

Make it yours: `node tools/setup/rename.mjs my-app "My App"`, then replace
the todos domain ([`docs/features/todos.md`](docs/features/todos.md), "How
to replace it").

## Deploy

1. `npx gcli login`, `npx gcli project:list`, and put your project id into
   [`lambforge.project.json`](lambforge.project.json).
2. Create the secret `environment` with `SERVICE_KEY` and `API_URL`
   (`https://functions.lambforge.com/<projectId>/api`), and `MONGO_URI` to
   keep your data.
3. `npm run deploy` - four lambdas (`api`, `scheduler`, `mcp`, `web`), in
   order, each build awaited; it prints the addresses.

Details, the Free plan fit and troubleshooting:
[`docs/features/deployment.md`](docs/features/deployment.md).

## When it grows

One lambda is enough for most apps. When it is not - more replicas, a
second team, a domain with its own load - skill `grow` says which step to
take and why: NATS, an app per domain behind a gateway, a separate
WebSocket server, notifications. The other starter,
[lambforge-starter](https://github.com/Stradivario/lambforge-starter), is
that shape built out.

## Two starters

This repo and lambforge-starter share much of their code (tooling, the auth
and database layers, the forms engine, the frontend core).
`starter-sync.json` lists those files, and `npm run sync:check` compares
them with `../lambforge-starter` when both are checked out. A generic change
goes to both; an app made from a starter can delete the file and the script.

## Docs

- [`AGENTS.md`](AGENTS.md) - the guide for people and AI agents alike;
  skills in `.agents/skills/` (Claude Code loads them from `.claude/skills`).
- [`docs/handbook/`](docs/handbook/README.md) - how it is built.
- [`docs/features/`](docs/features/README.md) - every feature's current state.
- `node scripts/changelog.mjs render --feature <slug>` - a feature's history.

The Lambforge platform skill is installed once per machine
(https://lambforge.com/skills).
