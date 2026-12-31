import { Redirect, useLocalSearchParams } from 'expo-router'

// Dev only, like the gallery route: Metro hides this file and src/dev from a release build (metro.config.js), and
// `__DEV__` is a second guard: when it is false, Metro removes the require. An `import` would always be bundled.
const RemindersScreen: typeof import('@/dev/reminders-screen').RemindersScreen | null = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/dev/reminders-screen').RemindersScreen
  : null

// `rosewallet://dev/reminders?in=5` asks Android, plans made-up reminders 5 s ahead (`in`), lists and clears them,
// and shows Android's time picker (#292).
export default function RemindersRoute() {
  const { in: seconds = '5' } = useLocalSearchParams<{ in?: string }>()

  if (!RemindersScreen) return <Redirect href='/' />
  return <RemindersScreen seconds={Number(seconds)} />
}
