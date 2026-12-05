import { fileURLToPath } from 'node:url';

import { project } from '../../tools/eslint/base.mjs';

/**
 * One app, relative imports (no path aliases to keep in sync). The
 * domains never import each other; a layer never imports one above it.
 */
const domains = ['app/account', 'app/forms', 'app/todos'];

export default project({
  root: fileURLToPath(new URL('.', import.meta.url)),
  files: ['e2e/**/*.ts'],
  // lowest first: a file never imports a higher layer
  layers: [
    { name: 'base', paths: ['app/base', 'config.ts'] },
    { name: 'database', paths: ['app/database'] },
    { name: 'auth', paths: ['app/auth'] },
    { name: 'a domain', paths: domains },
  ],
  // domains never import each other
  features: domains,
});
