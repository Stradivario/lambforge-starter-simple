---
name: mcp-server
description: The app's own MCP server (apps/mcp) - a yaml-only Lambforge lambda that turns curated GraphQL operations of the api into tools for an AI assistant (`mcpGraph: api` - an UNVERIFIED assumption, with the fallback); who the assistant is (the caller's token), "people only" refusals via `user.via === 'mcp'` + `error.people-only`, descriptions as tool documentation, connecting Claude or another MCP client. USE BEFORE adding or changing a tool, a resolver description, anything an assistant must not do, when an assistant does not see a field or tool, when the mcp lambda does not start, or when connecting an assistant.
---

# The MCP server (`apps/mcp`)

Platform side: the `lambforge` skill (`mcp-servers.md`). The yaml's header
comment is the operational doc; `docs/features/assistant.md` the feature doc.

`apps/mcp/lambforge.yaml` IS the lambda (no source): `mcp: true`,
`mcpGraph: api`, runtime `nodejs-graphql-mcp`, `minScale: 1`. At pod start
it introspects the `api` lambda and exposes

- one tool per `mcpOperations` entry - named after the OPERATION (`GetMe`,
  `ListTodos`, `CreateTodo`, `UpdateTodo`, `SetTodoDone`), its variables =
  the input schema, the schema descriptions = the documentation;
- the built-ins `introspect`, `search`, `validate`, `execute` (ANY operation).

URL: `https://functions.lambforge.com/<your project id>/mcp` (streamable
HTTP; the deploy script also bakes it into the web app as `MCP_URL`).

## `mcpGraph: api` is an assumption

The platform docs say `mcpGraph` names a FEDERATION lambda. Here it names
the plain GraphQL lambda `api` - there is no gateway. **That the platform
accepts this is UNVERIFIED.** Check on the first deploy: the `mcp` build
succeeds, its pod starts, and a client lists `GetMe`.

If it is refused: add a federation gateway in front of the api (skill
`grow`, step 4; copy `apps/gateway` from lambforge-starter), deploy it, and
set `mcpGraph` to it. The api can stay public; the gateway is then only the
graph of the MCP server. Record the answer in `assistant.md` and here.

## Who the assistant is

The caller's `Authorization` header is forwarded to the api: the assistant
acts as the signed-in person and can do exactly what that person can. The
lambda holds no secret. `x-lang` is forwarded too (`mcpForwardHeaders`), so
refusals come in the reader's language.

## People only

The yaml is NOT a security boundary (`execute` runs anything). The runtime
stamps `x-lambforge-via: mcp` on every upstream request; the api sets
`context.user.via = 'mcp'` (`apps/api/src/app/auth/auth-context.ts`).
Something an assistant must never do (reveal a secret, delete an account,
pay) is refused IN THE SERVICE, first thing:

```ts
if (user.via === 'mcp') return throwError(() =>
  refusal(user.lang, 'error.people-only', undefined, 'forbidden'));
```

`error.people-only` exists in both languages
(`packages/shared/src/i18n/messages.ts`). Add an e2e case: the same call
with the header `'x-lambforge-via': 'mcp'` is refused. Leaving it out of
`mcpOperations` is not enough. The starter has no such operation yet.

## Add / change a tool

1. The resolver: the FIRST sentence of its description says when to use it
   (tool lists show only that); every argument and field described.
2. An entry in `mcpOperations`: one named operation, a verb an agent would
   pick (`List…`, `Get…`, `Create…`, `Set…`), `!` only on truly required
   variables, a lean selection (ids + what a next call needs).
3. `npx gcli validate`, then `npm run deploy -- mcp`. Any schema change also
   needs that redeploy - the schema is read at pod start.
4. Replacing the `todos` example: replace its four tools with your
   domain's; keep `GetMe` (start here).

## Connect an assistant

- **Claude Code**: `claude mcp add --transport http <app-name>
  https://functions.lambforge.com/<project id>/mcp --header
  "Authorization: Bearer <Firebase ID token>"`. Claude Desktop / other
  clients: a remote (streamable HTTP) server with the same URL and header.
- The token is the person's own ID token from the app (it expires after an
  hour - the person pastes a fresh one). It never goes into the repo.
- **Lambforge project agent** (the platform chat): Project -> Agents -> a
  new agent with this project's `mcp` lambda. The chat sends the Lambforge
  user's token; the app uses the same accounts project by default, so the
  agent IS that user here (assumption - not checked from this repo).

## Debug

| Symptom | Cause |
|---|---|
| The deploy / pod refuses `mcpGraph: api` | the assumption above failed: add a gateway |
| Specialize fails at start | the api must answer introspection anonymously (`_service`, `status` in `guest.ts`) or is down |
| A tool misses a new field | redeploy `mcp` |
| Every tool answers "Sign in required" | no / expired token in the client, or a token of another Firebase project |
| A tool does something it should not | refuse it in the service on `user.via === 'mcp'` |
| Dropped sessions | `minScale` must stay >= 1 (`newdeploy`) |
