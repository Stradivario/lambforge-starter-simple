import { Inject, Injectable } from '@rxdi/core';
import { createEffect, ofType } from '@rxdi/redux-store';
import { EMPTY, fromEvent, merge, Subject } from 'rxjs';
import {
  catchError,
  distinctUntilChanged,
  exhaustMap,
  filter,
  first,
  map,
  switchMap,
  tap,
  throttleTime,
} from 'rxjs/operators';

import { LANG_STORAGE_KEY } from '@core/i18n';
import { ApiProvider } from '@core/providers';
import { isSignedIn, SessionService } from '@core/session';
import { applyTheme, THEME_STORAGE_KEY } from '@core/theme';

import {
  appStarted,
  meLoaded,
  setLang,
  setTheme,
  signOut,
} from './app-actions';

/**
 * Everything the app shell does with the outside world: the session, the
 * stored preferences, the live socket. Registered in `AppStore`'s
 * `createEpicRegistry(...)` - an effect that is not listed there never runs.
 */
@Injectable()
export class AppEffects {
  @Inject(ApiProvider)
  private api!: ApiProvider;

  @Inject(SessionService)
  private session!: SessionService;

  /**
   * After a catch-up (the socket reconnected, the tab is back in front, the
   * device is online again) anything may have changed meanwhile. Pages
   * reload their lists on it (`AppStore.live`).
   */
  readonly changed$ = new Subject<void>();

  /** Once: follow the session for the life of the page. */
  me$ = createEffect()((action$) =>
    action$.pipe(
      ofType(appStarted),
      first(),
      switchMap(() => this.session.me$),
      map((me) => meLoaded(me)),
    ),
  );

  signOut$ = createEffect({ dispatch: false })((action$) =>
    action$.pipe(
      ofType(signOut),
      exhaustMap(() => this.session.signOut().pipe(catchError(() => EMPTY))),
    ),
  );

  // --- preferences: remembered in this browser, applied to the document ---

  lang$ = createEffect({ dispatch: false })((action$) =>
    action$.pipe(
      ofType(setLang),
      tap(({ payload }) => {
        localStorage.setItem(LANG_STORAGE_KEY, payload);
        document.documentElement.lang = payload;
      }),
    ),
  );

  theme$ = createEffect({ dispatch: false })((action$) =>
    action$.pipe(
      ofType(setTheme),
      tap(({ payload }) => {
        localStorage.setItem(THEME_STORAGE_KEY, payload);
        applyTheme(payload);
      }),
    ),
  );

  // --- the live socket ---

  /**
   * A socket is who it was when it connected, so every change of the
   * signed-in user closes it; the next `listen` (a page's live stream)
   * connects again as the new user, a guest's never does.
   *
   * A lost socket is not the end: the client reconnects by itself, and
   * every connect sends a FRESH token (core.module.ts). What changed while
   * it was away was not pushed, so after a reconnect - and when the tab is
   * back in front or the device back online - `changed$` tells the pages to
   * read their lists again (`AppStore.live`).
   */
  socket$ = createEffect({ dispatch: false })((action$) =>
    action$.pipe(
      ofType(meLoaded),
      map(({ payload }) => (isSignedIn(payload) ? payload.viewer.id : '')),
      // the same user loaded again: keep the socket
      distinctUntilChanged(),
      switchMap((userId) => {
        this.api.resetSocket();
        return userId ? this.catchUp() : EMPTY;
      }),
    ),
  );

  private catchUp() {
    return merge(
      this.api.reconnected(),
      fromEvent(document, 'visibilitychange').pipe(
        filter(() => document.visibilityState === 'visible'),
      ),
      fromEvent(window, 'online'),
    ).pipe(
      throttleTime(5_000),
      tap(() => this.changed$.next()),
    );
  }
}
