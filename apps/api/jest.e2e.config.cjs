const { preset } = require('../../tools/jest/preset.cjs');

// Runs against the BUILT bundles (dist/main.js, what the `api` lambda runs):
// `nx e2e api` builds first.
module.exports = preset({
  rootDir: __dirname,
  kind: 'e2e',
});
