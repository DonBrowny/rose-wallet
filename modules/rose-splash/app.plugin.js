const { copyFile, mkdir, readdir } = require('fs/promises')
const path = require('path')
const { withFinalizedMod, XML } = require('expo/config-plugins')

/** What expo-splash-screen makes, from its own part of app.config.ts. */
const SPLASH_STYLE = 'Theme.App.SplashScreen'
const LOGO = 'splashscreen_logo'
/** Its folders of the logo in each density: `drawable-hdpi`, and `drawable-night-hdpi` for the phone's dark mode. */
const LOGO_FOLDER = /^drawable-(night-)?([a-z]+dpi)$/

/** The logo for a light or a dark ground, whatever the phone's own mode. */
const logoName = (kind) => `${LOGO}_${kind}`

/** `style`, with the ground and the logo of one theme. */
function themedItems({ backgroundColor, logo }) {
  return [
    { $: { name: 'windowSplashScreenBackground' }, _: backgroundColor },
    { $: { name: 'windowSplashScreenAnimatedIcon' }, _: `@drawable/${logoName(logo)}` },
  ]
}

/**
 * The styles for Android 12 and later: one for each theme, which RoseSplashModule chooses from by name, and the one the
 * app starts with until it has. That is `initial`, also on a phone in dark mode.
 */
function splashStyles(styles, { initial, themes }) {
  const base = styles.resources.style?.find(({ $ }) => $.name === SPLASH_STYLE)
  if (!base) throw new Error(`rose-splash: expo-splash-screen made no style ${SPLASH_STYLE}`)

  const themed = themedItems(themes[initial])
  const names = themed.map(({ $ }) => $.name)
  return {
    resources: {
      style: [
        { $: base.$, item: [...base.item.filter(({ $ }) => !names.includes($.name)), ...themed] },
        ...Object.entries(themes).map(([name, theme]) => ({
          $: { name: `${SPLASH_STYLE}.${name}`, parent: SPLASH_STYLE },
          item: themedItems(theme),
        })),
      ],
    },
  }
}

async function copyLogos(res) {
  for (const folder of await readdir(res)) {
    const [, night, density] = LOGO_FOLDER.exec(folder) ?? []
    if (!density) continue
    const logo = `${logoName(night ? 'dark' : 'light')}.png`
    await mkdir(path.join(res, `drawable-${density}`), { recursive: true })
    await copyFile(path.join(res, folder, `${LOGO}.png`), path.join(res, `drawable-${density}`, logo))
  }
}

/**
 * A splash screen for each theme of the app, on Android 12 and later. expo-splash-screen makes a light and a dark one,
 * and Android chooses by the phone's dark mode: that is what older versions show.
 *
 * It runs once every other plugin is done, so the order of the plugins does not matter.
 *
 * @param {import('expo/config').ExpoConfig} config
 * @param {{ initial: string, themes: Record<string, { backgroundColor: string, logo: 'light' | 'dark' }> }} props
 */
function withRoseSplash(config, props) {
  return withFinalizedMod(config, [
    'android',
    async (modConfig) => {
      const res = path.join(modConfig.modRequest.platformProjectRoot, 'app/src/main/res')
      const styles = await XML.readXMLAsync({ path: path.join(res, 'values/styles.xml') })
      await XML.writeXMLAsync({ path: path.join(res, 'values-v31/rose_splash.xml'), xml: splashStyles(styles, props) })
      await copyLogos(res)
      return modConfig
    },
  ])
}

module.exports = withRoseSplash
