import { produce } from 'immer';
import { on, reducer } from 'ts-action';

import { meLoaded, setLang, setTheme, toggleMenu } from './app-actions';
import { AppState, initialAppState } from './app-state';

/**
 * Pure: state + action -> state. The initial state (language, theme) is
 * read from storage by the store and passed in.
 */
export const appReducer = (initial: AppState = initialAppState('en', '')) =>
  reducer<AppState>(
    initial,

    on(meLoaded, (s, { payload }) =>
      produce(s, (d) => {
        d.me = payload;
      }),
    ),

    on(setLang, (s, { payload }) =>
      s.lang === payload
        ? s
        : produce(s, (d) => {
            d.lang = payload;
          }),
    ),
    on(setTheme, (s, { payload }) =>
      s.theme === payload
        ? s
        : produce(s, (d) => {
            d.theme = payload;
          }),
    ),
    on(toggleMenu, (s, { payload }) =>
      produce(s, (d) => {
        d.menu = s.menu === payload ? '' : payload;
      }),
    ),
  );
