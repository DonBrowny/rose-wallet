// Learn more https://docs.expo.io/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config')

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname)

config.resolver.sourceExts.push('sql')

// The component gallery (`/gallery`) is on-device Storybook, a dev tool. These files are the whole of it.
const galleryFiles = [
  /[\\/]\.rnstorybook[\\/]/,
  /[\\/]src[\\/]gallery[\\/]/,
  /[\\/]src[\\/]app[\\/]gallery\.tsx$/,
  /\.stories\.tsx$/,
]

function withGallery(metroConfig) {
  // Expo sets NODE_ENV to `production` for a release bundle. Metro then cannot see the gallery files:
  // the bundle has no `/gallery` route, and app code that imports a gallery file fails the build.
  // Storybook's Metro wrapper is not loaded, so a release build does not need Storybook installed.
  if (process.env.NODE_ENV === 'production') {
    return {
      ...metroConfig,
      resolver: {
        ...metroConfig.resolver,
        blockList: [metroConfig.resolver.blockList ?? [], galleryFiles].flat(),
      },
    }
  }

  // Storybook sends usage telemetry unless it is told not to.
  process.env.STORYBOOK_DISABLE_TELEMETRY ??= 'true'

  const { withStorybook } = require('@storybook/react-native/metro/withStorybook')
  return withStorybook(metroConfig)
}

module.exports = withGallery(config)
