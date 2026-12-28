## 2026-12-28 - deployment: gcli 1.9.2: a class keeps its constructor types whatever quotes its file has

**Feature:** deployment · **Type:** fix

- `@gapi/gcli` 1.9.2: `gcli build` no longer loses the constructor types of a file with an empty string (`''`) in it, which gave a class the wrong injected objects.
- **Test:** `npm run build`, then `grep '= __decorateClass(' <bundle>` finds none of our classes.
- **Debug:** `gcli --version` of the repository; gapi `packages/gcli/docs/features/build-decorators.md`.
- **Verification:** the version and the lock file only.
