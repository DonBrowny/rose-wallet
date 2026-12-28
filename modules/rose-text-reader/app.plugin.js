const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins')

/**
 * The parts of Google's usage reporting (com.google.android.datatransport) that ML Kit brings into the app: they find
 * the server, and send later what was kept. ML Kit reads without them.
 */
const REPORTING = {
  service: [
    'com.google.android.datatransport.runtime.backends.TransportBackendDiscovery',
    'com.google.android.datatransport.runtime.scheduling.jobscheduling.JobInfoSchedulerService',
  ],
  receiver: [
    'com.google.android.datatransport.runtime.scheduling.jobscheduling.AlarmManagerSchedulerBroadcastReceiver',
  ],
}

/**
 * Has Android's manifest merger leave the reporting out of the app, in every build: what is on a receipt never leaves
 * the phone, and neither does the fact that one was read.
 *
 * @param {import('expo/config').ExpoConfig} config
 */
function withoutReporting(config) {
  return withAndroidManifest(config, (modConfig) => {
    AndroidConfig.Manifest.ensureToolsAvailable(modConfig.modResults)
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(modConfig.modResults)
    for (const [kind, names] of Object.entries(REPORTING)) {
      const others = (application[kind] ?? []).filter(({ $ }) => !names.includes($['android:name']))
      application[kind] = [...others, ...names.map((name) => ({ $: { 'android:name': name, 'tools:node': 'remove' } }))]
    }
    return modConfig
  })
}

module.exports = withoutReporting
