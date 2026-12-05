---
name: graphql-conventions
description: "@gapi/core GraphQL authoring conventions of this repo - hand-built graphql-js types, NonNull rules, controller/resolver signatures, input types, errors in the caller's language, the generated introspection as the only contract. USE BEFORE writing or changing a type, query, mutation, subscription or argument in the api (apps/api/src/app/<domain>)."
---

# GraphQL conventions (the api)

Reference: `apps/api/src/app/todos/` (`todos.types.ts`, `todos.controller.ts`,
`todos.subscription.ts`). A domain's types live in its own
`<domain>.types.ts`.
Framework surface: skill `gapi`.

## Types

Object types are **hand-built `graphql-js` values** in `<domain>.types.ts`:

```ts
export const TodoType = new GraphQLObjectType({
  name: 'Todo',
  description: "One of the signed-in person's todos",
  fields: {
    id: { type: new GraphQLNonNull(GraphQLString), description: 'Todo id' },
    dueDate: { type: GraphQLString, description: 'Due date, YYYY-MM-DD' },
  },
});
export const listOf = (type: GraphQLObjectType) =>
  new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(type)));
```

- The schema is built from these, not from TypeScript: a field missing
  here is invisible to clients.
- **Every type, field and argument has a `description`** - the MCP server
  turns them into tool documentation.
- **Typed end to end**: real object and input types. Never a string holding
  JSON, never a `JSON` scalar. A map becomes a list of `{ key, value }`.
- `GraphQLNonNull` on what the API always provides (the generated type is
  then non-optional) and on required inputs; on the `@Type(...)` root when
  the resolver always answers.
- Create and update inputs: one field builder, the update one all-optional
  ("only the fields that change": `TodoInputType` / `TodoUpdateInputType`).
- One shape: the stored record, the GraphQL type and what the UI edits
  share field names. `toInput` / `fromWire` mappers mean the contract is wrong.

## Controllers

```ts
@Controller()
export class TodosController {
  constructor(private service: TodosService) {}

  @Type(new GraphQLNonNull(TodoType))
  @Mutation(
    { input: { type: new GraphQLNonNull(TodoInputType) } },          // arguments
    { description: 'Add a todo (checked with the `todo` form)' },    // field options
  )
  createTodo(_r: unknown, a: { input: ITodoInput }, { user }: GraphqlContext) {
    return this.service.create(user, a.input);
  }
}
```

- `@Type` sits **above** `@Query` / `@Mutation`. Resolvers are
  `(root, args, context)` and return the service's **Observable** as is.
- Thin: unpack, pass `user`, delegate. The owner comes from `context.user`,
  never from an argument.
- Arguments and results use the generated `I*` (`@starter/shared`) with
  `import type`. Scalar-only args (`{ id }`) stay inline.
- The first sentence of the description says when to use it (assistants
  see only that in a tool list).
- Every new field also goes into the permission maps (skill
  `auth-permissions`).

## Errors

From `../base` (`apps/api/src/app/base/errors.ts`), always in
the caller's language (`user.lang`):

```ts
throw notFound(user.lang, 'thing.todo');                        // 404-kind
throw refusal(user.lang, 'error.admin-only', undefined, 'forbidden');
return refuse(user.lang, problem);                              // a shared rule's Problem
```

The keys live in `packages/shared/src/i18n/messages.ts`, both languages
(skill `i18n`). A form's own messages come from `validateForm` (skill
`dynamic-forms`). GraphQL errors arrive with HTTP 200 - clients check
`errors`. Write a sentence the person can act on.

## After every schema change

`npm run introspect` (the api on :9000, `npx nx start api`) ->
`npm run build:shared` -> restart the API and Parcel. The generated types go stale silently otherwise.

## Growing into several subgraphs

There is no gateway here. If the api is split behind one (skill `grow`),
the schema must also compose: a type two subgraphs serve is identical in
both, a root field belongs to one subgraph, and the gateway's graphql
version limits directives. lambforge-starter documents those rules (its
`graphql-conventions` skill) and checks them in a composition e2e.
