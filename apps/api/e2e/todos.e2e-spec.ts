import { ApiServer, startApi } from './support/api-server';
import {
  CREATE_TODO,
  DELETE_TODO,
  people,
  SET_DONE,
  TODOS,
  uid,
  UPDATE_TODO,
} from './support/scenario';
import { startTokenIssuer, TokenIssuer } from './support/token-issuer';

interface Todo {
  id: string;
  title: string;
  priority: string;
  dueDate: string | null;
  done: boolean;
  overdue: boolean;
}

/**
 * The example domain end to end: the form's rules enforced by the API, a
 * person's todos only theirs, and the daily cleanup the scheduler runs.
 * "Today" is frozen at 1 Dec 2026.
 */
describe('todos', () => {
  let issuer: TokenIssuer;
  let api: ApiServer;
  beforeAll(async () => {
    issuer = await startTokenIssuer();
    api = await startApi('api', {
      ...issuer.env,
      FIXED_TODAY: '2026-12-01',
      SERVICE_KEY: 'e2e-key',
    });
  });
  afterAll(async () => {
    await api?.stop();
    await issuer?.stop();
  });

  it('adds, changes, ticks off and deletes - checked with the shared form', async () => {
    const ada = people(api, issuer)(uid('ada'));
    expect(await ada.refused(CREATE_TODO, { input: { title: ' ' } })).toBe(
      'Say what needs doing.',
    );
    expect(
      await ada.refused(CREATE_TODO, {
        input: { title: 'Ship', dueDate: '2026-02-30' },
      }),
    ).toBe('Enter a date (YYYY-MM-DD).');

    const { createTodo } = await ada<{ createTodo: Todo }>(CREATE_TODO, {
      input: { title: ' Renew the domain ', dueDate: '2026-11-30' },
    });
    expect(createTodo).toMatchObject({
      title: 'Renew the domain',
      priority: 'NORMAL',
      done: false,
      overdue: true,
    });
    await ada(CREATE_TODO, {
      input: { title: 'Plan the launch', priority: 'HIGH' },
    });

    const { updateTodo } = await ada<{ updateTodo: Todo }>(UPDATE_TODO, {
      id: createTodo.id,
      input: { dueDate: '2026-12-10' },
    });
    expect(updateTodo).toMatchObject({ dueDate: '2026-12-10', overdue: false });
    await ada(SET_DONE, { id: createTodo.id, done: true });

    const { todos } = await ada<{ todos: Todo[] }>(TODOS);
    // open first, the done one last
    expect(todos.map((t) => [t.title, t.done])).toEqual([
      ['Plan the launch', false],
      ['Renew the domain', true],
    ]);
    expect(
      (await ada<{ todos: Todo[] }>(TODOS, { openOnly: true })).todos,
    ).toHaveLength(1);

    expect(await ada(DELETE_TODO, { id: createTodo.id })).toEqual({
      deleteTodo: true,
    });
  });

  it('a person\'s todos are theirs: another person\'s answer "not found"', async () => {
    const as = people(api, issuer);
    const [ada, eve] = [as(uid('ada')), as(uid('eve'))];
    const { createTodo } = await ada<{ createTodo: Todo }>(CREATE_TODO, {
      input: { title: 'Mine' },
    });
    expect((await eve<{ todos: Todo[] }>(TODOS)).todos).toEqual([]);
    for (const [query, variables] of [
      ['query ($id: String!) { todo(id: $id) { id } }', { id: createTodo.id }],
      [SET_DONE, { id: createTodo.id, done: true }],
      [DELETE_TODO, { id: createTodo.id }],
    ] as const) {
      expect(await eve.refused(query, variables)).toBe(
        'The todo was not found - it may have been removed.',
      );
    }
  });

  it('the daily job deletes what was done long ago - only with the service key', async () => {
    const ada = people(api, issuer)(uid('ada'));
    const { createTodo } = await ada<{ createTodo: { id: string } }>(
      CREATE_TODO,
      { input: { title: 'Done today' } },
    );
    await ada(SET_DONE, { id: createTodo.id, done: true });

    const RUN = 'mutation { runDailyJobs { date removed } }';
    // a person may not run it; the scheduler proves itself with the key
    expect(await ada.refused(RUN)).toBe('Not allowed');
    const run = await api.graphql(RUN, {}, { 'x-service-key': 'e2e-key' });
    // done today is kept (KEEP_DONE_DAYS)
    expect(run.data).toEqual({
      runDailyJobs: { date: '2026-12-01', removed: 0 },
    });
    const { todos } = await ada<{ todos: { id: string }[] }>(TODOS, {});
    expect(todos.map((t) => t.id)).toContain(createTodo.id);
  });
});
