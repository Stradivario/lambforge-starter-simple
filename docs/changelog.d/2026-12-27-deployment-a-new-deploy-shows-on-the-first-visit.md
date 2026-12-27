## 2026-12-27 - deployment: A new deploy shows on the first visit

**Feature:** deployment · **Type:** fix

- `index.html` is asked for on every visit (`indexCacheControl: 'no-cache'` in
  `apps/frontend/lambforge.yaml`, a 304 when unchanged). It was kept for up to
  a day (`stale-while-revalidate`), so the first visit after a deploy opened
  the page of the version before against the API of the new one.
- **Test:** `curl -sI <site>/ | grep -i cache-control` says `no-cache`.
- **Debug:** an old page after a deploy: that header first.
- **Verification:** the same line is live in Meet and the Accountant.
