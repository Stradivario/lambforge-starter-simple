---
name: cron-function
description: Scheduled work - the daily `scheduler` lambda (a time trigger that POSTs `runDailyJobs` to the api with the service key; the api runs the idempotent job as SYSTEM), adding a job to it, or a new time-triggered scale-to-zero lambda under apps/ (triggers.time in lambforge.yaml, scaling for a job, idempotency). USE WHEN something must run on a schedule (reports, cleanup, syncs, reminders), or when tempted to add setInterval / a timer to the API.
---

# Scheduled work

Platform reference: the `lambforge` skill (`events.md`).

## What exists: `apps/scheduler`

A plain lambda (skill `plain-lambda-function`) with a time trigger
(`triggers.time`: `daily`, `0 5 * * *`), `network: ['private']`,
`minScale: 0`. It holds no logic and no database access: `src/main.ts`
reads `API_URL` and `SERVICE_KEY` from the `environment` secret
(`context.getSecret`) and POSTs

```graphql
mutation RunDailyJobs { runDailyJobs { date removed } }
```

to the api with the header `x-service-key: <SERVICE_KEY>`. The api turns
that key into the SYSTEM caller (`auth-context.ts`), whose permission map
allows `runDailyJobs` and nothing else (`permissions/system.ts`). A GraphQL
error or a missing report answers 500 and the trigger retries.

`API_URL` is the api's public URL, `https://functions.lambforge.com/<projectId>/api`
(the route itself - `/api/graphql` is a 404; verified 2026-12-05).

The work is in the api: `TodoJobs.runDaily()`
(`apps/api/src/app/todos/todos.jobs.ts`) deletes done todos older than
`KEEP_DONE_DAYS`, and answers `{ date, removed }`.

## Add a daily job (the usual case)

1. The work in the domain that owns the data: a method of an `@Injectable`
   `<domain>.jobs.ts`, returning an Observable, idempotent.
2. Call it from `runDailyJobs` (today in `todos.controller.ts` ->
   `TodoJobs.runDaily`; with several domains, one jobs service that runs
   them in order with `concatMap` and merges the reports).
3. Its numbers in `JobReport` (`todos.types.ts`), and the same fields in
   the scheduler's query and `JobReport` interface
   (`apps/scheduler/src/main.ts`) + `main.spec.ts`. Both sides change
   together.
4. An API e2e case with `FIXED_TODAY` and the service key
   (`todos.e2e-spec.ts`, "the daily job ...": run twice, the second changes
   nothing; a person's token is refused).

## A new scheduled lambda (another schedule)

```yaml
function:
  network: ['private']          # nothing calls it from outside; the trigger does
  secrets: ['environment']
  scaleOptions:
    executorType: newdeploy
    minScale: 0                 # a pod starts for the run, reaped after idleTimeout
    maxScale: 1                 # two runs must not overlap
    concurrency: 1
    functionTimeout: 300        # must exceed the worst-case run
triggers:
  time:
    triggerName: hourly
    cron: '0 * * * *'           # also '@every 30m', '@weekly'
```

Copy `apps/scheduler`, give the api a mutation for it (SYSTEM map +
`permissions.spec.ts`), add the lambda to `TARGETS` in
`scripts/deploy-lambdas.mjs` and a pick line in
`.github/workflows/lambforge-deploy.yml`. `lambda:create` /
`lambda:update` apply the trigger: kept when name + cron match, replaced
otherwise (ONE time trigger per lambda). On the Free plan every lambda
counts: often a second mutation called by the SAME daily run is enough.

## Rules

- **Never `setInterval` or a timer inside the api**: with more replicas
  (skill `grow`) the job would run once per replica, and a scaled-down pod
  never fires.
- No warm pod between runs: state goes to the database.
- Idempotent: a run may be retried or fire twice. Record what was done (a
  per-item marker) and skip it the second time.
- The clock the api reads is `today()` / `now()`
  (`apps/api/src/app/base/constants.ts`); `FIXED_TODAY` freezes it in e2e.
- Tunables (`KEEP_DONE_DAYS`) come from the secret: an operator changes
  them without a deploy (a secret change restarts the lambdas by itself).
- SYSTEM gets exactly the job mutations, never a person's data.

## Test / debug

Specs: `apps/scheduler/src/main.spec.ts` (a fake `fetch`: the request it
sends, the errors it reports). The API e2e runs `runDailyJobs` with the
service key against the built api. Deployed, the scheduler is private: read
the `[scheduler]` log after the trigger's time
(`npx gcli lambda:log --name scheduler`).

| Symptom | Cause |
|---|---|
| `the environment secret needs API_URL and SERVICE_KEY` | missing in the secret |
| `Sign in required` in the scheduler log | its `SERVICE_KEY` differs from the api's (or the api's is empty) |
| `the API answered 404 without a report`, or a JSON parse error | `API_URL` is wrong (a `/graphql` suffix, a wrong project id) |
| Nothing deleted | nothing done longer than `KEEP_DONE_DAYS` ago; or data in memory was lost on a restart |
