import { ApiServer, asUser, startApi } from './support/api-server';
import { startTokenIssuer, TokenIssuer } from './support/token-issuer';

/**
 * Authorization end to end on the one public lambda. Default deny: a
 * resolver that is not in a role's permission map
 * (src/app/auth/permissions) is refused. Each request proves itself with
 * its own token - there is no gateway, so a `user` header is never trusted.
 */
describe('auth', () => {
  let issuer: TokenIssuer;
  let api: ApiServer;
  beforeAll(async () => {
    issuer = await startTokenIssuer();
    api = await startApi('api', {
      ...issuer.env,
      PLATFORM_ADMIN_EMAIL: 'boss@example.com',
      SERVICE_KEY: 'e2e-key',
    });
  });
  afterAll(async () => {
    await api?.stop();
    await issuer?.stop();
  });

  it('answers the probes and viewer without a user', async () => {
    const result = await api.graphql(
      '{ status { status } viewer { id role } }',
    );
    expect(result.errors).toBeUndefined();
    expect(result.data).toMatchObject({
      viewer: { id: 'guest', role: 'GUEST' },
    });
  });

  it('refuses a guest everything else, in the caller’s language', async () => {
    const result = await api.graphql('{ me { viewer { id } } }');
    expect(result.data).toBeNull();
    expect(result.errors?.[0].message).toBe('Sign in required');
    const bg = await api.graphql(
      '{ me { viewer { id } } }',
      {},
      { 'x-lang': 'bg' },
    );
    expect(bg.errors?.[0].message).toBe('Необходим е вход в системата');
  });

  it('turns a valid token into a USER', async () => {
    const result = await api.graphql(
      '{ viewer { id role } }',
      {},
      await issuer.bearer('ada'),
    );
    expect(result.data).toEqual({ viewer: { id: 'ada', role: 'USER' } });
  });

  it('ignores a forged `user` header', async () => {
    const result = await api.graphql(
      '{ viewer { id role } }',
      {},
      asUser('forged'),
    );
    expect(result.data).toEqual({ viewer: { id: 'guest', role: 'GUEST' } });
  });

  it('treats a token that is not a Firebase ID token as a guest', async () => {
    const result = await api.graphql(
      '{ viewer { role } }',
      {},
      { authorization: 'Bearer not-a-jwt' },
    );
    expect(result.data).toEqual({ viewer: { role: 'GUEST' } });
  });

  it('lets a browser send every header the web app sends (CORS preflight)', async () => {
    // A header missing from the API's CORS list fails the preflight, and
    // with it EVERY request of the page: the user looks signed out.
    const res = await fetch(api.url, {
      method: 'OPTIONS',
      headers: {
        origin: 'http://localhost:1234',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'authorization,content-type,x-lang',
      },
    });
    expect(res.status).toBe(200);
    const allowed = (res.headers.get('access-control-allow-headers') ?? '')
      .toLowerCase()
      .split(',');
    expect(allowed).toEqual(
      expect.arrayContaining(['authorization', 'content-type', 'x-lang']),
    );
  });

  it('runs the daily jobs only for the scheduler (the service key)', async () => {
    const RUN = 'mutation { runDailyJobs { removed } }';
    const wrong = await api.graphql(RUN, {}, { 'x-service-key': 'nope' });
    expect(wrong.errors?.[0].message).toBe('Sign in required');
    const right = await api.graphql(RUN, {}, { 'x-service-key': 'e2e-key' });
    expect(right.data).toEqual({ runDailyJobs: { removed: 0 } });
    // ...and SYSTEM reaches no person's data
    const todos = await api.graphql(
      '{ todos { id } }',
      {},
      { 'x-service-key': 'e2e-key' },
    );
    expect(todos.errors?.[0].message).toBe('Not allowed');
  });
});
