const modern = require('glob-modern');

// Older glob versions sort by default. Some React Native CLI callers pick the first result.
function sortMatches(matches, options) {
  return options?.nosort
    ? matches
    : matches.sort((left, right) => left.localeCompare(right, 'en'));
}

// React Native 0.71 and some of its tooling still use the callable
// CommonJS export and callback API that glob 7 and 8 provided.
function glob(pattern, options, callback) {
  if (typeof options === 'function') {
    callback = options;
    options = undefined;
  }

  const matches = modern
    .glob(pattern, options)
    .then((paths) => sortMatches(paths, options));

  if (callback) {
    matches.then((paths) => callback(null, paths), callback);
    return;
  }

  return matches;
}

glob.sync = (pattern, options) =>
  sortMatches(modern.globSync(pattern, options), options);
// Legacy hasMagic includes brace expansion, which rimraf uses to select globbing.
glob.hasMagic = (pattern, options) =>
  modern.hasMagic(pattern, { magicalBraces: true, ...options });

module.exports = glob;
