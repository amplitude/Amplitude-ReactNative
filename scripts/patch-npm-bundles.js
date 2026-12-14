const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const releaseRequire = createRequire(require.resolve('@semantic-release/npm'));
const npmDirectory = path.dirname(releaseRequire.resolve('npm/package.json'));

const replacements = {
  glob: 'glob-modern',
  minimatch: 'minimatch',
  tar: 'tar',
};

// npm's published tarball includes private dependency copies that Yarn
// resolutions cannot replace. Point the local release CLI at the patched packages.
for (const [name, replacement] of Object.entries(replacements)) {
  const bundle = path.join(npmDirectory, 'node_modules', name);
  const target = path.dirname(require.resolve(replacement + '/package.json'));

  const stats = fs.lstatSync(bundle, { throwIfNoEntry: false });
  if (stats?.isSymbolicLink() && fs.existsSync(bundle)) {
    if (fs.realpathSync(bundle) === fs.realpathSync(target)) continue;
  }

  fs.rmSync(bundle, { recursive: true, force: true });
  fs.symlinkSync(target, bundle, 'junction');
}
