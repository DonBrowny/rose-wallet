import type { ExpoConfig } from 'expo/config'
import type { AndroidManifest } from 'expo/config-plugins'
import * as fs from 'fs'
import * as path from 'path'
import appConfig, { blockedPermissions } from '../../app.config'
import withoutCameraPermission from './app.plugin'

const CAMERA = 'android.permission.CAMERA'
const removed = { $: { 'android:name': CAMERA, 'tools:node': 'remove' } }
const read = (file: string) => fs.readFileSync(path.join(__dirname, 'android/src/main', file), 'utf8')

/** The permissions in the app's manifest after the plugin, from one that has these. */
async function permissionsAfter(names: string[], times = 1) {
  let modResults = {
    manifest: {
      $: { 'xmlns:android': 'http://schemas.android.com/apk/res/android' },
      'uses-permission': names.map((name) => ({ $: { 'android:name': name } })),
    },
  } as unknown as AndroidManifest
  for (let i = 0; i < times; i += 1) {
    const config = withoutCameraPermission({ name: 'test', slug: 'test' } as ExpoConfig) as ExpoConfig & {
      mods: { android: { manifest: (config: unknown) => Promise<{ modResults: AndroidManifest }> } }
    }
    modResults = (await config.mods.android.manifest({ ...config, modRequest: {}, modResults })).modResults
  }
  return modResults.manifest
}

it('has the camera permission left out of the app, whichever library declares it', async () => {
  const manifest = await permissionsAfter(['android.permission.READ_SMS'])

  expect(manifest['uses-permission']).toEqual([{ $: { 'android:name': 'android.permission.READ_SMS' } }, removed])
  // Without the namespace the manifest merger does not know the instruction.
  expect(manifest.$['xmlns:tools']).toBe('http://schemas.android.com/tools')
})

it('removes one that the app itself declares, and says it once when it runs again', async () => {
  expect((await permissionsAfter([CAMERA], 2))['uses-permission']).toEqual([removed])
})

it('is in the app’s config for every build, and not only for the Play Store’s', () => {
  expect(appConfig.plugins).toContain('./modules/rose-camera/app.plugin.js')
  expect(blockedPermissions('development')).not.toContain(CAMERA)
})

it('declares no permission of its own, and nobody can ask its file provider for a file', () => {
  const manifest = read('AndroidManifest.xml')

  expect(manifest).not.toContain('permission android:name')
  expect(manifest).toContain('android:exported="false"')
})
