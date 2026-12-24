const path = require('path')
const { withFinalizedMod, XML } = require('expo/config-plugins')

/** What expo-splash-screen makes, from its own part of app.config.ts. */
const SPLASH_STYLE = 'Theme.App.SplashScreen'
const GROUND = 'windowSplashScreenBackground'

const groundItem = (color) => ({ $: { name: GROUND }, _: color })

/**
 * The styles for Android 12 and later: one for each theme, which RoseSplashModule chooses from by name, and the one the
 * app starts with until it has. That is `initial`, also on a phone in dark mode.
 */
function splashStyles(styles, { initial, grounds }) {
  const base = styles.resources.style?.find(({ $ }) => $.name === SPLASH_STYLE)
  if (!base) throw new Error(`rose-splash: expo-splash-screen made no style ${SPLASH_STYLE}`)

  return {
    resources: {
      style: [
        { $: base.$, item: [...base.item.filter(({ $ }) => $.name !== GROUND), groundItem(grounds[initial])] },
        ...Object.entries(grounds).map(([name, color]) => ({
          $: { name: `${SPLASH_STYLE}.${name}`, parent: SPLASH_STYLE },
          item: [groundItem(color)],
        })),
      ],
    },
  }
}

/**
 * A splash screen for each theme of the app, on Android 12 and later: the same image, on the theme's ground.
 * expo-splash-screen makes a light and a dark one, and Android chooses by the phone's dark mode: that is what older
 * versions show.
 *
 * It runs once every other plugin is done, so the order of the plugins does not matter.
 *
 * @param {import('expo/config').ExpoConfig} config
 * @param {{ initial: string, grounds: Record<string, string> }} props
 */
function withRoseSplash(config, props) {
  return withFinalizedMod(config, [
    'android',
    async (modConfig) => {
      const res = path.join(modConfig.modRequest.platformProjectRoot, 'app/src/main/res')
      const styles = await XML.readXMLAsync({ path: path.join(res, 'values/styles.xml') })
      await XML.writeXMLAsync({ path: path.join(res, 'values-v31/rose_splash.xml'), xml: splashStyles(styles, props) })
      return modConfig
    },
  ])
}

module.exports = withRoseSplash
