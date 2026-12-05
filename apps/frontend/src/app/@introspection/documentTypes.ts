/* eslint-disable prettier/prettier */

function strEnum<T extends string>(o: Array<T>): { [K in T]: K } {
  return o.reduce((res, key) => {
    res[key] = key;
    return res;
  }, Object.create(null));
}
export const DocumentTypes = strEnum(['form.query.graphql',
'me.query.graphql',
'todo.fragment.graphql',
'create-todo.mutation.graphql',
'delete-todo.mutation.graphql',
'set-todo-done.mutation.graphql',
'update-todo.mutation.graphql',
'todos.query.graphql',
'todo-changed.subscription.graphql']);
export type DocumentTypes = keyof typeof DocumentTypes;