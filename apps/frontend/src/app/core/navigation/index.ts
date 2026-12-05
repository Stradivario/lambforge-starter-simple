// Routing is @rxdi/router, used the same way everywhere:
//   - ONE route table: `app.module.ts` (`RouterModule.forRoot`), a lazy
//     `children: () => import()` module per feature (`RouterModule.forChild`)
//   - the pages, their paths and who may open them: `PAGES` / `PATHS` here
//   - who may open a route: a guard, `canActivate` on its route
//   - in a template: a plain `<a href=${PATHS.welcome}>` (the router takes it)
//   - from code: `@Router() router` then `this.router.go(path)` - in a
//     component, an effect or a service alike
//   - the `:id` of a route: `@RouteParams() params`
// Never `history.pushState`, never `location.href = ...`.
export * from './pages';

/** `?tab=done` of the current address, or ''. */
export const queryParam = (name: string): string =>
  new URLSearchParams(location.search).get(name) ?? '';
