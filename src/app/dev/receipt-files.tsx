import { Redirect, useLocalSearchParams } from 'expo-router'

// Dev only, like the gallery route: Metro hides this file and src/dev from a release build (metro.config.js), and
// `__DEV__` is a second guard: when it is false, Metro removes the require. An `import` would always be bundled.
const ReceiptFilesScreen: typeof import('@/dev/receipt-files-screen').ReceiptFilesScreen | null = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/dev/receipt-files-screen').ReceiptFilesScreen
  : null

// `rosewallet://dev/receipt-files` takes a photo and chooses files, and shows what came in
// (.maestro/screens/receipt-*.yaml). `?limit=1` sets the limit to 1 MB, `?room=2` has room for two files.
export default function ReceiptFilesRoute() {
  const { limit, room } = useLocalSearchParams<{ limit?: string; room?: string }>()

  if (!ReceiptFilesScreen) return <Redirect href='/' />
  return (
    <ReceiptFilesScreen
      limit={limit ? Number(limit) * 1024 * 1024 : undefined}
      room={room ? Number(room) : undefined}
    />
  )
}
