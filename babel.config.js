// __PERF__ is inlined at babel-transform time based on the PERF env var. The
// JS engine in production builds doesn't have a real process.env, so we replace
// every `__PERF__` identifier with the literal true/false here. This matches
// what Metro does for __DEV__ (via the `dev` flag of the transformer).
//
// Set PERF=1 npm run ios-release  (or any release script) to enable.

const BUILD_FLAGS = {
  __PERF__: process.env.PERF === "1",
  __LOCAL_ASSETS__: process.env.LOCAL_ASSETS === "1",
};

function buildFlagsCacheKey() {
  return JSON.stringify(BUILD_FLAGS);
}

function inlineBuildFlags({ types: t }) {
  return {
    name: "inline-build-flags",
    visitor: {
      Identifier(path) {
        const name = path.node.name;
        if (!Object.prototype.hasOwnProperty.call(BUILD_FLAGS, name)) return;
        if (path.scope.hasBinding(name)) return;
        // skip key/property positions
        if (path.parentPath.isMemberExpression() && path.parent.property === path.node) return;
        if (path.parentPath.isObjectProperty() && path.parent.key === path.node && !path.parent.computed) return;
        path.replaceWith(t.booleanLiteral(BUILD_FLAGS[name]));
      },
    },
  };
}

module.exports = function (api) {
  api.cache.using(buildFlagsCacheKey);
  return {
    presets: ["module:@react-native/babel-preset"],
    plugins: [inlineBuildFlags, "react-native-worklets/plugin"],
  };
};
