const path = require('path')
const { withDangerousMod, XML } = require('expo/config-plugins')

/** RoseRemindersModule finds the style of a theme by this name and the theme's: `Theme.Rose.TimePicker.extraDark`. */
const PICKER_STYLE = 'Theme.Rose.TimePicker'

/** A file of res/color: Android takes lower case only, so `extraDark` is `extra_dark`. */
const colorFile = (kind, name) =>
  `rose_time_picker_${kind}_${name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)}`

const item = (name, value) => ({ $: { name }, _: value })

/** A colour that is `activated` on the chosen part (an hour on the dial, the hour or the minutes above it). */
const stateColor = (activated, otherwise) => ({
  selector: {
    $: { 'xmlns:android': 'http://schemas.android.com/apk/res/android' },
    item: [
      { $: { 'android:state_activated': 'true', 'android:color': activated } },
      { $: { 'android:color': otherwise } },
    ],
  },
})

/** The files of res/color: the digits above the dial, and the numbers on it. */
function stateColors(name, colors) {
  return {
    [colorFile('header', name)]: stateColor(colors.link, colors.subtle),
    [colorFile('numbers', name)]: stateColor(colors.onAccent, colors.text),
  }
}

/** The dialog, the picker in it, and the look of the digits above the dial, in each theme. */
function pickerStyles(themes) {
  const styles = Object.entries(themes).flatMap(([name, colors]) => {
    const material = colors.mode === 'light' ? 'Material.Light' : 'Material'
    return [
      {
        $: { name: `${PICKER_STYLE}.${name}`, parent: `android:Theme.${material}.Dialog.Alert` },
        item: [
          item('android:colorBackground', colors.ground),
          item('android:colorAccent', colors.link),
          item('android:colorControlNormal', colors.muted),
          item('android:colorControlActivated', colors.link),
          item('android:textColorPrimary', colors.text),
          item('android:textColorSecondary', colors.muted),
          item('android:timePickerStyle', `@style/Widget.Rose.TimePicker.${name}`),
        ],
      },
      {
        $: { name: `Widget.Rose.TimePicker.${name}`, parent: `android:Widget.${material}.TimePicker` },
        item: [
          item('android:headerBackground', colors.ground),
          item('android:headerTimeTextAppearance', `@style/TextAppearance.Rose.TimePicker.${name}`),
          item('android:headerAmPmTextAppearance', `@style/TextAppearance.Rose.TimePicker.${name}`),
          item('android:numbersBackgroundColor', colors.face),
          item('android:numbersSelectorColor', colors.accent),
          item('android:numbersTextColor', `@color/${colorFile('numbers', name)}`),
          item('android:numbersInnerTextColor', `@color/${colorFile('numbers', name)}`),
        ],
      },
      {
        // No parent: the picker reads only the colour of it. Without parent="" Android would look for one by the name.
        $: { name: `TextAppearance.Rose.TimePicker.${name}`, parent: '' },
        item: [item('android:textColor', `@color/${colorFile('header', name)}`)],
      },
    ]
  })
  return { resources: { style: styles } }
}

/**
 * Android's time picker of Scan reminders in the colours of a theme of the app (RoseRemindersModule.pickTime). Android
 * draws the dialog itself, so no stylesheet reaches it: each theme has a style here, written from the theme's tokens.
 *
 * @param {import('expo/config').ExpoConfig} config
 * @param {{ colors: Record<string, { mode: 'light' | 'dark', ground: string, face: string, accent: string,
 *   onAccent: string, text: string, muted: string, subtle: string, link: string }> }} props
 *   The colours of each theme, by the theme's name: app.config.ts says which token each one is.
 */
function withRoseReminders(config, { colors }) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const res = path.join(modConfig.modRequest.platformProjectRoot, 'app/src/main/res')
      await XML.writeXMLAsync({ path: path.join(res, 'values/rose_time_picker.xml'), xml: pickerStyles(colors) })
      for (const [name, themeColors] of Object.entries(colors)) {
        for (const [file, xml] of Object.entries(stateColors(name, themeColors))) {
          await XML.writeXMLAsync({ path: path.join(res, `color/${file}.xml`), xml })
        }
      }
      return modConfig
    },
  ])
}

module.exports = withRoseReminders
