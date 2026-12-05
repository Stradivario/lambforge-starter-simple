import type { ITodo } from '@starter/shared';

/**
 * A todo as stored: the generated type + its owner, without what is
 * computed when it is sent (`overdue`).
 */
export type TodoRecord = Omit<ITodo, '__typename' | 'overdue'> & {
  userId: string;
};

/** The live channel of ONE person's todos (all their devices listen). */
export const todosChannel = (userId: string) =>
  `todos.${userId.replace(/[^A-Za-z0-9_-]/g, '_')}`;
