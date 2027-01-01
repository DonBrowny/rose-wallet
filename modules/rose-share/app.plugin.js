const path = require('path')
const { AndroidConfig, withAndroidManifest, withDangerousMod, XML } = require('expo/config-plugins')

const ACTIVITY = 'expo.modules.roseshare.ShareActivity'

/**
 * What Rose is offered for. With `image/*` alone Rose is not in BHIM's drawer: it most likely shares its PNG as
 * a file of no known type (#242). Android can't look into a file, so Rose is also offered for one of that type that is
 * no image, and SharedImage.kt, which takes the same types, refuses it.
 */
const MIME_TYPES = ['image/*', 'application/octet-stream']

/** Of one image, and of several at once (#285): Rose reads the first ten of those, one sheet after another. */
const ACTIONS = ['android.intent.action.SEND', 'android.intent.action.SEND_MULTIPLE']

/**
 * One image or several, from any app. Its label and icon in the share drawer are the app's own, because it names none.
 *
 * - Its own task (`singleTask` with no affinity): Rose's main screen stays where it is, and a second share comes to
 *   the sheet that is open. Android does not list it in Recents.
 * - The orientation is that of the app behind it. A fixed one would turn that app too, and Android 8 stops an app that
 *   asks for one in a see-through window.
 */
const shareActivity = {
  $: {
    'android:name': ACTIVITY,
    'android:exported': 'true',
    'android:theme': '@style/Theme.RoseShare',
    'android:launchMode': 'singleTask',
    'android:taskAffinity': '',
    'android:excludeFromRecents': 'true',
    'android:screenOrientation': 'behind',
    'android:configChanges':
      'keyboard|keyboardHidden|orientation|screenSize|screenLayout|uiMode|smallestScreenSize|assetsPaths',
    'android:windowSoftInputMode': 'adjustResize',
  },
  'intent-filter': ACTIONS.map((action) => ({
    action: [{ $: { 'android:name': action } }],
    category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
    data: MIME_TYPES.map((type) => ({ $: { 'android:mimeType': type } })),
  })),
}

function color(name, value) {
  return { $: { name }, _: value }
}

/** Each theme's scrim, for ShareActivity to find by the theme's name, and the one in use until a theme is chosen. */
function scrimColors({ light, dark, ...others }) {
  const byTheme = Object.entries({ light, dark, ...others })
  return {
    values: [
      color('rose_share_scrim', light),
      ...byTheme.map(([name, value]) => color(`rose_share_scrim_${name}`, value)),
    ],
    'values-night': [color('rose_share_scrim', dark)],
  }
}

/**
 * Puts Rose in Android's share drawer. Leave the plugin out and a build has no such activity.
 *
 * @param {import('expo/config').ExpoConfig} config
 * @param {{ scrims: Record<string, string> }} props The scrim of each theme (#AARRGGBB), by the theme's name.
 */
function withRoseShare(config, { scrims }) {
  const withActivity = withAndroidManifest(config, (modConfig) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(modConfig.modResults)
    const others = (app.activity ?? []).filter((activity) => activity.$['android:name'] !== ACTIVITY)
    app.activity = [...others, shareActivity]
    return modConfig
  })
  return withDangerousMod(withActivity, [
    'android',
    async (modConfig) => {
      const res = path.join(modConfig.modRequest.platformProjectRoot, 'app/src/main/res')
      for (const [folder, colors] of Object.entries(scrimColors(scrims))) {
        await XML.writeXMLAsync({
          path: path.join(res, folder, 'rose_share.xml'),
          xml: { resources: { color: colors } },
        })
      }
      return modConfig
    },
  ])
}

module.exports = withRoseShare
