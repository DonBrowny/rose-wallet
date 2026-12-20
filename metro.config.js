// Learn more https://docs.expo.io/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config')
const { withUnistylesConfig } = require('react-native-unistyles/metro')

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname)

config.resolver.sourceExts.push('sql')

// Dev tools that must not ship: the component gallery (`/gallery`, on-device Storybook) and the dev routes
// (`/dev/...`, the settings link of the device-test seeds in tools/device-data). These files are the whole of them.
const devOnlyFiles = [
  /[\\/]\.rnstorybook[\\/]/,
  /[\\/]src[\\/]gallery[\\/]/,
  /[\\/]src[\\/]app[\\/]gallery\.tsx$/,
  /\.stories\.tsx$/,
  /[\\/]src[\\/]dev[\\/]/,
  /[\\/]src[\\/]app[\\/]dev[\\/]/,
]

function withGallery(metroConfig) {
  // Expo sets NODE_ENV to `production` for a release bundle. Metro then cannot see the dev-only files:
  // the bundle has no `/gallery` or `/dev/...` route, and app code that imports one of them fails the build.
  // Storybook's Metro wrapper is not loaded, so a release build does not need Storybook installed.
  if (process.env.NODE_ENV === 'production') {
    return {
      ...metroConfig,
      resolver: {
        ...metroConfig.resolver,
        blockList: [metroConfig.resolver.blockList ?? [], devOnlyFiles].flat(),
      },
    }
  }

  // Storybook sends usage telemetry unless it is told not to.
  process.env.STORYBOOK_DISABLE_TELEMETRY ??= 'true'

  const { withStorybook } = require('@storybook/react-native/metro/withStorybook')
  return withStorybook(metroConfig)
}

// Unistyles' Metro integration wraps the resolver, so it goes last, around the gallery's setup in both builds.
module.exports = withUnistylesConfig(withGallery(config))
