import { FORMS, formView } from '@starter/shared';

import type {
  IFormDefinition,
  IMe,
  ITodo,
} from '../../../src/app/@introspection';

/**
 * Complete objects of the API, as it would send them: every field a
 * document selects (null included) and the `__typename`s. A spec says only
 * what matters to it - `todo({ title: 'Ship', priority: 'HIGH' })`.
 * Typed by the GENERATED types: a schema change shows up here first.
 */
let sequence = 0;
const nextId = (prefix: string) => `${prefix}-${++sequence}`;

/** Who is signed in: Ada, a USER. */
export const me = (): IMe => ({
  __typename: 'Me',
  viewer: {
    __typename: 'Viewer',
    id: 'ada',
    role: 'USER',
    email: 'ada@example.com',
    emailVerified: true,
    name: 'Ada Lovelace',
    picture: null,
  },
  firstSeenAt: '2026-11-01T09:00:00.000Z',
});

export const GUEST: IMe = {
  __typename: 'Me',
  viewer: {
    __typename: 'Viewer',
    id: 'guest',
    role: 'GUEST',
    email: null,
    emailVerified: false,
    name: null,
    picture: null,
  },
  firstSeenAt: null,
};

export const todo = (o: Partial<ITodo> = {}): ITodo => ({
  __typename: 'Todo',
  id: nextId('t'),
  title: 'Renew the domain',
  notes: null,
  priority: 'NORMAL',
  dueDate: null,
  done: false,
  doneAt: null,
  overdue: false,
  createdAt: '2026-12-01T09:00:00.000Z',
  updatedAt: '2026-12-01T09:00:00.000Z',
  ...o,
});

/** A form as the API serves it (`form(name)`): the shared definition, in English. */
export const formDefinition = (name: string): IFormDefinition => {
  const view = formView(FORMS[name], 'en');
  return {
    __typename: 'FormDefinition',
    name: view.name,
    fields: view.fields.map((f) => ({
      __typename: 'FormField',
      name: f.name,
      type: f.type.toUpperCase(),
      label: f.label,
      placeholder: f.placeholder,
      hint: f.hint,
      required: f.required,
      min: f.min ?? null,
      max: f.max ?? null,
      maxLength: f.maxLength ?? null,
      pattern: f.pattern ?? null,
      options: f.options.map((o) => ({ __typename: 'FormOption', ...o })),
      optionsFrom: f.optionsFrom?.toUpperCase() ?? null,
      visibleWhen: f.visibleWhen
        ? { __typename: 'FormCondition', ...f.visibleWhen }
        : null,
      value: f.value,
      half: f.half,
    })),
  } as unknown as IFormDefinition;
};
