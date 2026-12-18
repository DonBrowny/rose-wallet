// Jest resolver: Reanimated's, on top of the React Native one that jest-expo's preset sets.
// Reanimated 4.7 and Worklets 0.13 have no native part in Jest: their resolver picks their web
// implementation by leaving out the `.native` extensions. React Native's lets Jest resolve `react-native/...`
// subpaths. Each one ends by calling `options.defaultResolver`, so React Native's is passed to Reanimated's as that.
const reactNativeResolver = require('@react-native/jest-preset/jest/resolver')
const reanimatedResolver = require('react-native-reanimated/jest/resolver')

module.exports = (request, options) =>
  reanimatedResolver(request, {
    ...options,
    defaultResolver: (path, resolverOptions) =>
      reactNativeResolver(path, { ...resolverOptions, defaultResolver: options.defaultResolver }),
  })
