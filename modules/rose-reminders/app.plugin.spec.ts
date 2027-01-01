import type { ExpoConfig } from 'expo/config'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import withRoseReminders from './app.plugin'

const LIGHT = {
  mode: 'light' as 'light' | 'dark',
  ground: '#ffffff',
  face: '#eeeeee',
  accent: '#224466',
  onAccent: '#fafafa',
  text: '#111111',
  muted: '#444444',
  subtle: '#555555',
  link: '#225577',
}
const EXTRA_DARK = { ...LIGHT, mode: 'dark' as const, ground: '#1f1f1f', accent: '#ffffff', onAccent: '#000000' }

let android: string

beforeEach(() => {
  android = fs.mkdtempSync(path.join(os.tmpdir(), 'rose-reminders-'))
})

afterEach(() => fs.rmSync(android, { recursive: true, force: true }))

async function runPlugin(colors: Record<string, typeof LIGHT>): Promise<string> {
  const config = withRoseReminders({ name: 'test', slug: 'test' } as ExpoConfig, { colors }) as ExpoConfig & {
    mods: { android: { dangerous: (config: unknown) => Promise<unknown> } }
  }
  await config.mods.android.dangerous({ ...config, modRequest: { platformProjectRoot: android }, modResults: {} })
  return path.join(android, 'app/src/main/res')
}

const read = (file: string) => fs.readFileSync(file, 'utf8').replace(/\s+/g, ' ')

it('makes a dialog style for each theme, on the Material dialog of its mode', async () => {
  const res = await runPlugin({ light: LIGHT, extraDark: EXTRA_DARK })
  const styles = read(path.join(res, 'values/rose_time_picker.xml'))

  expect(styles).toContain(
    '<style name="Theme.Rose.TimePicker.light" parent="android:Theme.Material.Light.Dialog.Alert"> ' +
      '<item name="android:colorBackground">#ffffff</item> <item name="android:colorAccent">#225577</item> ' +
      '<item name="android:colorControlNormal">#444444</item> <item name="android:colorControlActivated">#225577</item> ' +
      '<item name="android:textColorPrimary">#111111</item> <item name="android:textColorSecondary">#444444</item> ' +
      '<item name="android:timePickerStyle">@style/Widget.Rose.TimePicker.light</item> </style>'
  )
  expect(styles).toContain(
    '<style name="Widget.Rose.TimePicker.extraDark" parent="android:Widget.Material.TimePicker"> ' +
      '<item name="android:headerBackground">#1f1f1f</item> ' +
      '<item name="android:headerTimeTextAppearance">@style/TextAppearance.Rose.TimePicker.extraDark</item> ' +
      '<item name="android:headerAmPmTextAppearance">@style/TextAppearance.Rose.TimePicker.extraDark</item> ' +
      '<item name="android:numbersBackgroundColor">#eeeeee</item> ' +
      '<item name="android:numbersSelectorColor">#ffffff</item> ' +
      '<item name="android:numbersTextColor">@color/rose_time_picker_numbers_extra_dark</item> ' +
      '<item name="android:numbersInnerTextColor">@color/rose_time_picker_numbers_extra_dark</item> </style>'
  )
  expect(styles).toContain(
    '<style name="Theme.Rose.TimePicker.extraDark" parent="android:Theme.Material.Dialog.Alert">'
  )
  expect(styles).toContain(
    '<style name="TextAppearance.Rose.TimePicker.extraDark" parent=""> ' +
      '<item name="android:textColor">@color/rose_time_picker_header_extra_dark</item> </style>'
  )
})

// Android draws the chosen number on the accent's circle, and the chosen hour or minutes above the dial, activated.
it('colours the chosen number and the chosen digits apart from the others, in lower-case files', async () => {
  const res = await runPlugin({ light: LIGHT, extraDark: EXTRA_DARK })

  expect(fs.readdirSync(path.join(res, 'color')).sort()).toEqual([
    'rose_time_picker_header_extra_dark.xml',
    'rose_time_picker_header_light.xml',
    'rose_time_picker_numbers_extra_dark.xml',
    'rose_time_picker_numbers_light.xml',
  ])
  const selector = (activated: string, otherwise: string) =>
    '<selector xmlns:android="http://schemas.android.com/apk/res/android"> ' +
    `<item android:state_activated="true" android:color="${activated}"/> <item android:color="${otherwise}"/> </selector>`
  expect(read(path.join(res, 'color/rose_time_picker_numbers_extra_dark.xml'))).toContain(
    selector('#000000', '#111111')
  )
  expect(read(path.join(res, 'color/rose_time_picker_header_light.xml'))).toContain(selector('#225577', '#555555'))
  expect(fs.readdirSync(res).sort()).toEqual(['color', 'values'])
})
