---
name: grow
description: When and how this one-lambda app grows - keep the data (MongoDB), more than one replica (NATS pub/sub), an app (lambda) per domain behind a federation gateway, a separate public WebSocket server, a notification pipeline, an admin panel - in the order the need arrives, with lambforge-starter as the built-out reference. USE WHEN the user asks about scaling, "should this be its own lambda / microservice", a gateway, federation, NATS, more replicas, a second team or domain, a live update that misses a device, or when planning the architecture of what they are building.
---

# Grow - from one lambda to many, only when it pays

This starter is ONE lambda (`api`) on purpose: one deploy, one log, one
bill, it fits the Free plan, and a new domain is a folder, not a service.
Most apps never need more. Grow one step at a time, each for a reason you
can name - never "because microservices".

The built-out shape is the other starter,
[lambforge-starter](https://github.com/Stradivario/lambforge-starter): every
step below is done there, tested, and documented. Copy from it - it shares
most of its code with this repo (`starter-sync.json`), so the pieces fit.

## Before you split anything

Ask, in this order. Stop at the first "no".

1. Is the pain real and measured? (logs, `GetFunctionStatistics`,
   `GetLambdaResourceRecommendations` of the Lambforge MCP) - not expected.
2. Does a bigger pod fix it? Raise `maxCpu` / `maxMemory` in
   `apps/api/lambforge.yaml` first. It is one line.
3. Is it a clock? It is a scheduler job (`runDailyJobs`), not a service.
4. Is it a webhook / a file upload / a PDF? A small plain lambda next to
   the api (skills `plain-lambda-function`, `cron-function`) - the api
   stays one.

## The steps, in the order the need usually comes

| # | You notice | Do | In lambforge-starter |
|---|---|---|---|
| 1 | Data is gone after a deploy | **MongoDB**: `MONGO_URI` in the `environment` secret (MongoDB Atlas, or the marketplace MongoDB plugin). Nothing else changes: `Stores` already speaks both (skill `data-access`) | the same `database` layer |
| 2 | One pod is not enough (CPU at the limit with a bigger pod, or you want no downtime on deploys) | **NATS + replicas**: install the NATS plugin, `PUBSUB=nats` + `NATS_SERVER_URI` in the secret, then raise `maxScale`. Without NATS a live change published on pod A never reaches a socket held by pod B | `config.ts` `pubsub`, `NatsModule` in each `app.module.ts` |
| 3 | People must be TOLD (bell, e-mail, push), reliably | **A notifier**: an outbox collection + a dispatcher, preferences per person. Copy the `notifier` layer and `apps/notifications`; one lambda can host it at first | `packages/server/src/notifier`, skill `notifications` |
| 4 | A second team, or a domain with its own load / release pace / secrets | **An app per domain behind a gateway**: each domain its own private subgraph lambda, a federation gateway that verifies the token once and forwards a `user` header, the subgraphs `network: ['private']` | `apps/gateway`, `apps/<domain>`, skills `federation-gateway`, `new-app` |
| 5 | Step 4 done and you have subscriptions | **One public WebSocket server**: the only `@Subscription` resolvers move to `apps/subscriptions` (no database); every other app only publishes to NATS. Subgraphs never serve sockets | `apps/subscriptions`, skill `subscriptions` |
| 6 | Code more than one app needs | **A shared server package** with a folder per layer (`base`, `database`, `auth`, ...), each app bundles it. Only what two apps use goes there | `packages/server` |

Steps 1 and 2 are settings. Steps 4-6 are a real migration: do them
together, in one planned change, with the API e2e suite green before and
after.

## How to split the api (steps 4-6), concretely

1. Read lambforge-starter's `AGENTS.md` and `docs/handbook/01-architecture.md`.
2. `packages/server`: move `apps/api/src/app/{base,database,auth}` there
   (the paths are in this repo's `starter-sync.json` "pairs" - they map 1:1).
3. One app per domain: `apps/<domain>/src/{mode,config,app.module,main}.ts`
   + `lambforge.yaml` (`network: ['private']`) - copy `apps/todos` of the
   other starter. Its `mode.ts` sets `TRUST_GATEWAY_USER_HEADER=true`: only
   ever on a PRIVATE lambda.
4. `apps/gateway` (copy it): the subgraph list, the auth function.
5. `apps/subscriptions` (copy it): move every `@Subscription` there. A type
   both a subgraph and the socket serve is defined once in `packages/server`.
6. `apps/api` becomes LOCAL ONLY (every app's module in one process, never
   deployed) - or keep a gateway locally; lambforge-starter does the first.
7. The scheduler: keep calling the gateway with the service key, or switch
   to NATS request / reply (`starter.jobs.daily`) as lambforge-starter does.
8. `scripts/deploy-lambdas.mjs` TARGETS, the CI path filter, `apps/mcp`'s
   `mcpGraph: gateway`.
9. The composition e2e (`composition.e2e-spec.ts`) and the cross-lambda
   notification e2e come with it.

## What NOT to do

- Do not split by layer (an "auth service", a "database service"). Split by
  domain, and only when step 4's reasons hold.
- Do not make a subgraph public, and never trust a `user` header on a public
  lambda: the token is the identity until a gateway stands in front.
- Do not raise `maxScale` above 1 before `PUBSUB=nats`.
- Do not add a timer to the API to "run every hour": a time trigger on the
  scheduler (skill `cron-function`).
- Do not copy the whole other starter "to be ready". Take the step you need.

## After growing

The shared files stay shared: run `npm run sync:check` against the other
starter while both are checked out, and update this skill when a step turns
out different in practice (AGENTS.md, "Two starters").
