import type { TextKey } from '@core/i18n';

export interface Page {
  /** The route path - the SAME string `app.module.ts` registers. */
  path: string;
  /** Its name in the navigation (a dictionary key). */
  key: TextKey;
  /** An icon of `@shared/icons`. */
  icon: string;
  /** Shown in the sidebar (a page reached another way says false). */
  nav: boolean;
}

/**
 * THE list of pages: one entry per route of the app. The route table
 * (`app.module.ts`) and the sidebar (`app-shell`) both read it, so a page's
 * path is written once.
 *
 * A new page: an entry here (in the order of the sidebar), its route in
 * `app.module.ts` built with `PATHS`, and its folder in `eslint.config.mjs`
 * (skill `frontend-screen`). A page only some people may open gets a
 * guard (`canActivate`) on its route.
 */
export const PATHS = {
  todos: '/',
  welcome: '/welcome',
} as const;

export const PAGES: Page[] = [
  {
    path: PATHS.todos,
    key: 'nav.todos',
    icon: 'todos',
    nav: true,
  },
];

/** Is `path` the page at `pathname`, or one below it (`/todos/1`)? */
export const isCurrent = (path: string, pathname: string): boolean =>
  path === '/'
    ? pathname === '/'
    : pathname === path || pathname.startsWith(`${path}/`);
