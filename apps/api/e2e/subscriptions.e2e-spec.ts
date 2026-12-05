import { ApiServer, asUser, startApi } from './support/api-server';
import { CREATE_TODO, people, SET_DONE, uid } from './support/scenario';
import { connectSocket, settle } from './support/subscription-client';
import { startTokenIssuer, TokenIssuer } from './support/token-issuer';

const CHANGED = 'subscription { todoChanged { deleted todo { title done } } }';

/**
 * Live todo changes end to end, with REAL signed tokens
 * (support/token-issuer.ts) over a real WebSocket.
 */
describe('subscriptions', () => {
  let issuer: TokenIssuer;
  beforeAll(async () => {
    issuer = await startTokenIssuer();
  });
  afterAll(() => issuer?.stop());

  describe('the one lambda: HTTP + WebSocket in one process', () => {
    let api: ApiServer;
    beforeAll(async () => {
      api = await startApi('api', issuer.env);
    });
    afterAll(() => api?.stop());

    it("a todo change reaches the person's other devices - and nobody else", async () => {
      const as = people(api, issuer);
      const [ada, bob] = [uid('ada'), uid('bob')];
      const socketOf = async (who: string) =>
        connectSocket(api.wsUrl, (await issuer.bearer(who)).authorization);
      const adaPhone = await socketOf(ada);
      const bobPhone = await socketOf(bob);
      const forAda = adaPhone.subscribe(CHANGED);
      const forBob = bobPhone.subscribe(CHANGED);
      await settle();

      const { createTodo } = await as(ada)<{ createTodo: { id: string } }>(
        CREATE_TODO,
        { input: { title: 'Renew the domain' } },
      );
      expect(await forAda.next()).toEqual({
        data: {
          todoChanged: {
            deleted: false,
            todo: { title: 'Renew the domain', done: false },
          },
        },
      });
      await as(ada)(SET_DONE, { id: createTodo.id, done: true });
      expect((await forAda.next()).data).toMatchObject({
        todoChanged: { todo: { done: true } },
      });
      await settle(300);
      expect(forBob.received).toEqual([]);
      adaPhone.close();
      bobPhone.close();
    });

    it('never trusts a `user` connection param', async () => {
      const socket = await connectSocket(api.wsUrl);
      const events = socket.subscribe(CHANGED, asUser('ada'));
      expect((await events.next()).errors?.[0].message).toBe(
        'Sign in required',
      );
      socket.close();
    });

    it.each([
      ['no token', undefined],
      ['a token that is not a JWT', 'Bearer not-a-jwt'],
    ])('refuses to subscribe with %s', async (_name, authorization) => {
      const socket = await connectSocket(api.wsUrl, authorization);
      const result = await socket.subscribe(CHANGED).next();
      expect(result.errors?.[0].message).toBe('Sign in required');
      socket.close();
    });

    it.each([
      ['expired', { exp: Math.floor(Date.now() / 1000) - 60 }],
      ['issued for another project', { aud: 'someone-else' }],
    ])('refuses a token that is %s', async (_name, claims) => {
      const token = await issuer.token('ada', claims);
      const socket = await connectSocket(api.wsUrl, `Bearer ${token}`);
      const result = await socket.subscribe(CHANGED).next();
      expect(result.errors?.[0].message).toBe('Sign in required');
      socket.close();
    });
  });
});
