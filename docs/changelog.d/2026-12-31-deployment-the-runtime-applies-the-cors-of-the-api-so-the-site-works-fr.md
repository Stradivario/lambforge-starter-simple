## 2026-12-31 - deployment: The runtime applies the CORS of the api, so the site works from a second address

**Feature:** deployment · **Type:** fix

- The GraphQL lambdas run on `rxdi/fission-nodejs-graphql:0.0.108`. Before it the runtime ignored `cors` of `config.ts`: a page on another address than the api's was refused because of `x-lang`, and whoever signed in there was sent back to the start.
- **Test:** A preflight with `x-lang` from another origin answers with `access-control-allow-origin`
- **Debug:** "CORS error: Some headers are not allowed" = an older runtime image
- **Verification:** the api of lambforge-starter-simple in Docker on both images: refused on the old, allowed on 0.0.108
