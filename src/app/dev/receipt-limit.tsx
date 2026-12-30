import { Redirect, useLocalSearchParams } from 'expo-router'

// Dev only, like the gallery route: Metro hides this file and src/dev from a release build (metro.config.js), and
// `__DEV__` is a second guard: when it is false, Metro removes the require. An `import` would always be bundled.
const ReceiptLimitScreen: typeof import('@/dev/receipt-limit-screen').ReceiptLimitScreen | null = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/dev/receipt-limit-screen').ReceiptLimitScreen
  : null

// `rosewallet://dev/receipt-limit?mb=1` lowers how large one receipt may be, until the app starts again. With `&wait=6`
// each file on New expense arrives 6 seconds late.
export default function ReceiptLimitRoute() {
  const { mb = '50', wait = '0' } = useLocalSearchParams<{ mb?: string; wait?: string }>()

  if (!ReceiptLimitScreen) return <Redirect href='/' />
  return (
    <ReceiptLimitScreen
      megabytes={Number(mb)}
      wait={Number(wait)}
    />
  )
}
