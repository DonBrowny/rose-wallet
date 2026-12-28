import type { AndroidManifest } from 'expo/config-plugins'
import type { ExpoConfig } from 'expo/config'
import withoutReporting from './app.plugin'

const REPORTING = 'com.google.android.datatransport.runtime'
const DISCOVERY = `${REPORTING}.backends.TransportBackendDiscovery`
const JOB = `${REPORTING}.scheduling.jobscheduling.JobInfoSchedulerService`
const ALARM = `${REPORTING}.scheduling.jobscheduling.AlarmManagerSchedulerBroadcastReceiver`

const removed = (name: string) => ({ $: { 'android:name': name, 'tools:node': 'remove' } })

function manifestWith(parts: object): AndroidManifest {
  const application = { $: { 'android:name': '.MainApplication' }, ...parts }
  return {
    manifest: { $: { 'xmlns:android': 'http://schemas.android.com/apk/res/android' }, application: [application] },
  } as unknown as AndroidManifest
}

async function changed(manifest: AndroidManifest): Promise<AndroidManifest['manifest']> {
  const config = withoutReporting({ name: 'test', slug: 'test' } as ExpoConfig) as ExpoConfig & {
    mods: { android: { manifest: (config: unknown) => Promise<{ modResults: AndroidManifest }> } }
  }
  const { modResults } = await config.mods.android.manifest({ ...config, modRequest: {}, modResults: manifest })
  return modResults.manifest
}

it('has the services and the receiver of the usage reporting left out of the app', async () => {
  const { $, application } = await changed(manifestWith({}))

  expect(application?.[0].service).toEqual([removed(DISCOVERY), removed(JOB)])
  expect(application?.[0].receiver).toEqual([removed(ALARM)])
  // Without the namespace the manifest merger does not know the instruction.
  expect($['xmlns:tools']).toBe('http://schemas.android.com/tools')
})

it('leaves the other services alone, and says it once when it runs again', async () => {
  const other = { $: { 'android:name': '.Other' } }
  const manifest = manifestWith({ service: [other] })
  await changed(manifest)
  const { application } = await changed(manifest)

  expect(application?.[0].service).toEqual([other, removed(DISCOVERY), removed(JOB)])
  expect(application?.[0].receiver).toEqual([removed(ALARM)])
})
