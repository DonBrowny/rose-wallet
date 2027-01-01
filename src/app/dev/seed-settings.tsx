import { applyChosenTheme } from '@/theme/active-theme'
import { storage } from '@/utils/mmkv/storage'
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { Text } from 'react-native'

// Dev only, like the gallery route: Metro hides this file and src/dev from a release build (metro.config.js), and
// `__DEV__` is a second guard: when it is false, Metro removes the require. An `import` would always be bundled.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const seedSettings: typeof import('@/dev/seed-settings') | null = __DEV__ ? require('@/dev/seed-settings') : null

type Params = {
  onboarding?: string
  gettingStarted?: string
  formatsScanned?: string
  shared?: string
  lastScan?: string
  smsBanner?: string
  reminders?: string
  remindersOffered?: string
  budget?: string
  theme?: string
  link?: string
}

/** Saves the settings the link asks for. Saving them twice (Strict Mode) does no harm. */
function save(params: Params): { done: boolean; error?: string } {
  if (!seedSettings) return { done: false }
  try {
    const writes = seedSettings.seedSettingsWrites(params)
    seedSettings.applySettingWrites(storage, writes)
    console.log(seedSettings.seedSettingsLogLine(writes, params.link))
    return { done: true }
  } catch (error) {
    console.warn(`[seed-settings] ${(error as Error).message}`)
    return { done: false, error: (error as Error).message }
  }
}

// `rosewallet://dev/seed-settings?onboarding=1&gettingStarted=1&formatsScanned=0&shared=0&lastScan=0&smsBanner=0&reminders=0&budget=60000&theme=light`
// saves the settings a device-test seed needs (`pnpm device:data load`), then goes back to the app's start, which reads them.
// Back, not a redirect: the start is already under this screen (the root layout's anchor), and a redirect would put a
// second one on top.
export default function SeedSettingsRoute() {
  const params = useLocalSearchParams<Params>()
  // Saved once, before the first render returns, so the start route reads the new settings.
  const [result] = useState(() => save(params))

  // The app has started in the theme an earlier flow left.
  useEffect(applyChosenTheme, [])

  if (!seedSettings || result.done) return <GoToStart />
  return <Text testID='seed-settings-problem'>{result.error}</Text>
}

function GoToStart() {
  useFocusEffect(useCallback(() => router.dismissTo('/'), []))
  return null
}
