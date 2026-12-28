import { Redirect, useLocalSearchParams } from 'expo-router'

// Dev only, like the gallery route: Metro hides this file and src/dev from a release build (metro.config.js), and
// `__DEV__` is a second guard: when it is false, Metro removes the require. An `import` would always be bundled.
const ReadImageScreen: typeof import('@/dev/read-image-screen').ReadImageScreen | null = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/dev/read-image-screen').ReadImageScreen
  : null

// `rosewallet://dev/read-image` reads an image that is picked there, and shows its text (.maestro/screens/read-image.yaml).
// With `?run=<run>` it reads the one that `pnpm device:read-image` has put into the app's cache.
export default function ReadImageRoute() {
  const { run } = useLocalSearchParams<{ run?: string }>()

  if (!ReadImageScreen) return <Redirect href='/' />
  return <ReadImageScreen run={run} />
}
