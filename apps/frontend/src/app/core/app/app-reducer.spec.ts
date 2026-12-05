import type { IMe } from '@introspection/index';

import { meLoaded, setLang, toggleMenu } from './app-actions';
import { appReducer } from './app-reducer';
import { AppState, initialAppState, userContext } from './app-state';

const me = (role = 'USER', emailVerified = true): IMe => ({
  viewer: { id: 'ada', role, emailVerified, name: 'Ada', email: 'ada@x.io' },
  firstSeenAt: null,
});

describe('appReducer', () => {
  const start = initialAppState('bg', 'ledger');
  const reduce = (state: AppState, ...actions: { type: string }[]) =>
    actions.reduce((s, a) => appReducer(start)(s, a as never), state);

  it('knows who is signed in - a guest is nobody', () => {
    expect(userContext(reduce(start, meLoaded(me())))).toEqual({
      userId: 'ada',
      name: 'Ada',
      email: 'ada@x.io',
      emailVerified: true,
    });
    expect(userContext(reduce(start, meLoaded(me('GUEST'))))).toBeNull();
    expect(userContext(start)).toBeNull();
  });

  it('one menu at a time; the same one toggles shut', () => {
    const open = reduce(start, toggleMenu('nav'));
    expect(open.menu).toBe('nav');
    expect(reduce(open, toggleMenu('user')).menu).toBe('user');
    expect(reduce(open, toggleMenu('nav')).menu).toBe('');
  });

  it('returns the same state for a preference that did not change', () => {
    expect(reduce(start, setLang('bg'))).toBe(start);
    expect(reduce(start, setLang('en')).lang).toBe('en');
  });
});
