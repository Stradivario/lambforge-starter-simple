import type { Resolver } from '../graphql-mock';
import { formDefinition } from './factories';

/** The `account` domain (+ forms), mocked: one resolver per root field. */
export const accountResolvers: Record<string, Resolver> = {
  me: (_args, state) => state.me,
  viewer: (_args, state) => state.me.viewer,
  form: ({ name }) => formDefinition(String(name)),
};
