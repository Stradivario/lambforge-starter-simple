import type { Lang } from '@starter/shared';
import { action, payload } from 'ts-action';

import type { IMe } from '@introspection/index';

import type { Menu } from './app-state';

// --- session ---
/** The shell rendered for the first time: find out who is here. */
export const appStarted = action('[app] started');
export const meLoaded = action('[app] me loaded', payload<IMe>());
export const signOut = action('[app] sign out');

// --- preferences ---
export const setLang = action('[app] set lang', payload<Lang>());
export const setTheme = action('[app] set theme', payload<string>());
export const toggleMenu = action('[app] toggle menu', payload<Menu>());

/** Every action of the app store (its public `dispatch` takes these). */
export type AppAction = ReturnType<
  | typeof appStarted
  | typeof meLoaded
  | typeof signOut
  | typeof setLang
  | typeof setTheme
  | typeof toggleMenu
>;
