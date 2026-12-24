const path = require('path')
const { withDangerousMod, XML } = require('expo/config-plugins')

/** The style that expo-splash-screen makes, from its own part of app.config.ts. */
const SPLASH_STYLE = 'Theme.App.SplashScreen'

/** One style for each theme: expo-splash-screen's, on the theme's ground. RoseSplashModule finds them by name. */
function splashStyles(grounds) {
  return {
    resources: {
      style: Object.entries(grounds).map(([name, color]) => ({
        $: { name: `${SPLASH_STYLE}.${name}`, parent: SPLASH_STYLE },
        item: [{ $: { name: 'windowSplashScreenBackground' }, _: color }],
      })),
    },
  }
}

/**
 * The splash screen of a theme chosen in the app, on Android 12 and later. Until one is chosen, and on older versions,
 * Android shows the light or the dark one of expo-splash-screen, by the phone's dark mode.
 *
 * @param {import('expo/config').ExpoConfig} config
 * @param {{ grounds: Record<string, string> }} props The ground of each theme, by the theme's name.
 */
function withRoseSplash(config, { grounds }) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const res = path.join(modConfig.modRequest.platformProjectRoot, 'app/src/main/res')
      await XML.writeXMLAsync({ path: path.join(res, 'values-v31/rose_splash.xml'), xml: splashStyles(grounds) })
      return modConfig
    },
  ])
}

module.exports = withRoseSplash
