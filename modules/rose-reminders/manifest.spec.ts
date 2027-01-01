import * as fs from 'fs'
import * as path from 'path'
import { blockedPermissions } from '../../app.config'

// What the module brings into every build's merged manifest. aapt2 dump permissions of a built APK says the same for
// the whole app (the pull request of #292 has it): this keeps the module from adding more without anyone noticing.
const manifest = fs.readFileSync(path.join(__dirname, 'android/src/main/AndroidManifest.xml'), 'utf8')
const code = fs
  .readdirSync(path.join(__dirname, 'android/src/main/java/expo/modules/rosereminders'))
  .map((file) =>
    fs.readFileSync(path.join(__dirname, 'android/src/main/java/expo/modules/rosereminders', file), 'utf8')
  )
  .join('\n')

const POST_NOTIFICATIONS = 'android.permission.POST_NOTIFICATIONS'

it('declares the notification permission and no other', () => {
  const declared = [...manifest.matchAll(/<uses-permission android:name="([^"]+)"/g)].map(([, name]) => name)

  expect(declared).toEqual([POST_NOTIFICATIONS])
})

it.each([
  ['run at startup', 'RECEIVE_BOOT_COMPLETED'],
  ['run at startup', 'BOOT_COMPLETED'],
  ['keep the phone awake', 'WAKE_LOCK'],
  ['an exact alarm', 'SCHEDULE_EXACT_ALARM'],
  ['an exact alarm', 'USE_EXACT_ALARM'],
  ['a foreground service', 'FOREGROUND_SERVICE'],
  ['a service', '<service'],
])('has no %s (%s) in the manifest', (_, name) => {
  expect(manifest.replace(/<!--[\s\S]*?-->/g, '')).not.toContain(name)
})

it('has one receiver, which no other app can reach', () => {
  const receivers = manifest.match(/<receiver[\s\S]*?\/>/g) ?? []

  expect(receivers).toHaveLength(1)
  expect(receivers[0]).toContain('android:exported="false"')
  expect(receivers[0]).not.toContain('<intent-filter')
})

it('has one window, the tap’s, which no other app can open', () => {
  const activities = manifest.match(/<activity[\s\S]*?\/>/g) ?? []

  expect(activities).toHaveLength(1)
  expect(activities[0]).toContain('ReminderTapActivity')
  expect(activities[0]).toContain('android:exported="false"')
  expect(activities[0]).not.toContain('<intent-filter')
})

it('asks Android for no exact alarm in the code either', () => {
  expect(code).not.toMatch(/setExact|setAlarmClock|canScheduleExactAlarms/)
  expect(code).toContain('setAndAllowWhileIdle')
})

it('is left out of store builds until #295, and kept in development builds', () => {
  expect(blockedPermissions('production')).toContain(POST_NOTIFICATIONS)
  expect(blockedPermissions('beta')).toContain(POST_NOTIFICATIONS)
  expect(blockedPermissions('development')).not.toContain(POST_NOTIFICATIONS)
})

it('writes no colour value: the app gives Light’s brand when it plans', () => {
  const drawable = fs.readFileSync(path.join(__dirname, 'android/src/main/res/drawable/rose_reminder.xml'), 'utf8')

  expect(`${code}\n${drawable}`).not.toMatch(
    /#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b|0x[fF]{2}[0-9a-fA-F]{6}|Color\.(rgb|argb|WHITE|BLACK)/
  )
})
