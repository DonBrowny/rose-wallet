import type { ExpoConfig } from 'expo/config'
import type { AndroidConfig } from 'expo/config-plugins'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import withRoseShare from './app.plugin'

type Manifest = AndroidConfig.Manifest.AndroidManifest
type Mod = (config: unknown) => Promise<{ modResults: Manifest }>

const SCRIMS = { light: '#11ffffff', dark: '#22000011', extraDark: '#33000000' }
const MODULE = 'expo.modules.roseshare'

const configured = () =>
  withRoseShare({ name: 'test', slug: 'test' } as ExpoConfig, { scrims: SCRIMS }) as ExpoConfig & {
    mods: { android: { manifest: Mod; dangerous: Mod } }
  }

/** The app's manifest after the plugin, from one with only the main activity. */
async function manifestAfter(times = 1): Promise<Manifest> {
  let modResults = {
    manifest: {
      $: { 'xmlns:android': '' },
      application: [
        { $: { 'android:name': '.MainApplication' }, activity: [{ $: { 'android:name': '.MainActivity' } }] },
      ],
    },
  } as unknown as Manifest
  for (let i = 0; i < times; i += 1) {
    const config = configured()
    modResults = (await config.mods.android.manifest({ ...config, modRequest: {}, modResults })).modResults
  }
  return modResults
}

const activities = (manifest: Manifest) => manifest.manifest.application![0].activity!

async function shareActivity() {
  const activity = activities(await manifestAfter()).find(({ $ }) => $['android:name'] === `${MODULE}.ShareActivity`)
  return activity as unknown as { $: Record<string, string>; 'intent-filter': unknown[] }
}

describe('the share activity', () => {
  it('is offered for one image and for several, also as files of no known type, and for nothing else', async () => {
    const { 'intent-filter': filters } = await shareActivity()
    const types = [{ $: { 'android:mimeType': 'image/*' } }, { $: { 'android:mimeType': 'application/octet-stream' } }]
    const category = [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }]

    expect(filters).toEqual([
      { action: [{ $: { 'android:name': 'android.intent.action.SEND' } }], category, data: types },
      { action: [{ $: { 'android:name': 'android.intent.action.SEND_MULTIPLE' } }], category, data: types },
    ])
  })

  it('is not offered for a text, nor for any type at all', async () => {
    const { 'intent-filter': filters } = await shareActivity()
    const offered = JSON.stringify(filters)

    expect(offered).not.toContain('text/')
    expect(offered).not.toContain('*/*')
  })

  it('reads several images as SharedImage.kt does one, with the same checks for each', () => {
    const kotlin = fs.readFileSync(
      path.join(__dirname, 'android/src/main/java/expo/modules/roseshare/SharedImage.kt'),
      'utf8'
    )

    expect(kotlin).toContain('intent.action == Intent.ACTION_SEND_MULTIPLE')
    expect(kotlin).toContain(
      'chooseShared(given) { it.scheme == ContentResolver.SCHEME_CONTENT && !isReadByRight(context, it) }'
    )
  })

  it('is offered for the types that SharedImage.kt takes', () => {
    const kotlin = fs.readFileSync(
      path.join(__dirname, 'android/src/main/java/expo/modules/roseshare/SharedImage.kt'),
      'utf8'
    )

    expect(kotlin).toContain('const val UNTYPED = "application/octet-stream"')
    expect(kotlin).toContain('type?.startsWith("image/") == true || type == UNTYPED')
  })

  it('has the app’s own name and icon in the drawer', async () => {
    const { $ } = await shareActivity()

    expect($).not.toHaveProperty('android:label')
    expect($).not.toHaveProperty('android:icon')
  })

  it('has a task of its own that Recents does not show, so Rose’s main screen stays where it is', async () => {
    expect((await shareActivity()).$).toMatchObject({
      'android:launchMode': 'singleTask',
      'android:taskAffinity': '',
      'android:excludeFromRecents': 'true',
    })
  })

  // Android 8.0 throws "Only fullscreen opaque activities can request orientation" for every orientation it calls fixed:
  // those that name portrait or landscape, and locked. "behind" is not one of them.
  it('asks for no fixed orientation, which Android 8 refuses in a see-through window', async () => {
    const { $ } = await shareActivity()

    expect($['android:theme']).toBe('@style/Theme.RoseShare')
    expect($['android:screenOrientation']).toBe('behind')
  })

  it('is there once after another prebuild, beside the main one', async () => {
    const names = activities(await manifestAfter(2)).map(({ $ }) => $['android:name'])

    expect(names).toEqual(['.MainActivity', `${MODULE}.ShareActivity`])
  })
})

it('writes the scrims: by the theme’s name, and the light or the dark one by the phone’s mode', async () => {
  const android = fs.mkdtempSync(path.join(os.tmpdir(), 'rose-share-'))
  const config = configured()
  await config.mods.android.dangerous({ ...config, modRequest: { platformProjectRoot: android }, modResults: {} })

  const colours = (folder: string) => {
    const xml = fs.readFileSync(path.join(android, 'app/src/main/res', folder, 'rose_share.xml'), 'utf8')
    return Object.fromEntries(
      [...xml.matchAll(/<color name="(\w+)">(#\w+)<\/color>/g)].map(([, name, value]) => [name, value])
    )
  }
  expect(colours('values')).toEqual({
    rose_share_scrim: SCRIMS.light,
    rose_share_scrim_light: SCRIMS.light,
    rose_share_scrim_dark: SCRIMS.dark,
    rose_share_scrim_extraDark: SCRIMS.extraDark,
  })
  expect(colours('values-night')).toEqual({ rose_share_scrim: SCRIMS.dark })
  fs.rmSync(android, { recursive: true, force: true })
})

it('leaves the module’s own manifest empty: without the plugin a build has no share activity, and no permission', () => {
  const manifest = fs.readFileSync(path.join(__dirname, 'android/src/main/AndroidManifest.xml'), 'utf8')

  expect(manifest.trim()).toBe('<manifest />')
})
