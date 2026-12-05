import { ADMIN } from './admin';
import { GUEST } from './guest';
import { SYSTEM } from './system';
import { USER } from './user';

/**
 * The permission maps are the security model: this spec pins what an
 * anonymous caller and the scheduler can reach. Adding a resolver to GUEST
 * or SYSTEM must be a decision, so it fails here until the lists below are
 * updated.
 */
describe('permission maps', () => {
  it('a GUEST reaches only the probes and viewer', () => {
    expect(Object.keys(GUEST).sort()).toEqual(['_service', 'status', 'viewer']);
  });

  it('each role includes the one below', () => {
    for (const field of Object.keys(GUEST)) expect(USER).toHaveProperty(field);
    for (const field of Object.keys(USER)) expect(ADMIN).toHaveProperty(field);
  });

  it('SYSTEM (the scheduler) may run the daily jobs and nothing of a person', () => {
    expect(Object.keys(SYSTEM).sort()).toEqual(
      [...Object.keys(GUEST), 'runDailyJobs'].sort(),
    );
    expect(USER).not.toHaveProperty('runDailyJobs');
    expect(ADMIN).not.toHaveProperty('runDailyJobs');
  });

  it("a person's data needs a signed-in user", () => {
    for (const field of ['me', 'todos', 'createTodo', 'todoChanged']) {
      expect(GUEST).not.toHaveProperty(field);
      expect(USER).toHaveProperty(field);
    }
  });
});
