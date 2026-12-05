import type { Lang } from '@starter/shared';

import type { IMe } from '@introspection/index';

/** The dropdown that is open in the shell ('' = none). */
export type Menu = '' | 'user' | 'nav';

/**
 * What the whole app shares: who is signed in, their language and theme. ONE store (`AppStore`), a singleton - features read
 * `user$` from it and never keep their own copy of the session.
 *
 * A multi-tenant app adds "which workspace" here (lambforge-starter's skill `multi-tenancy`:
 * the active tenant, a context per feature request).
 */
export interface AppState {
  lang: Lang;
  theme: string;
  /** null = not known yet (Firebase / the API still answering). */
  me: IMe | null;
  menu: Menu;
}

export const initialAppState = (lang: Lang, theme: string): AppState => ({
  lang,
  theme,
  me: null,
  menu: '',
});

// --- pure selectors: every component and effect asks the same question the
// same way ---

/** Who is signed in - the context of every feature request. */
export interface UserContext {
  userId: string;
  name: string;
  email: string;
  emailVerified: boolean;
}

export function userContext(s: Pick<AppState, 'me'>): UserContext | null {
  const viewer = s.me?.viewer;
  if (!viewer || viewer.role === 'GUEST') return null;
  return {
    userId: viewer.id,
    name: viewer.name ?? viewer.email ?? '',
    email: viewer.email ?? '',
    emailVerified: viewer.emailVerified,
  };
}
