import { Redirect, useLocalSearchParams } from 'expo-router'

// Dev only, like the gallery route: see read-image.tsx.
const MakeReceiptsScreen: typeof import('@/dev/make-receipts-screen').MakeReceiptsScreen | null = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/dev/make-receipts-screen').MakeReceiptsScreen
  : null

// `rosewallet://dev/make-receipts?of=2:3,5,101-400` keeps a made-up bill three times with expense 2, once with 5, and once
// with each from 101 to 400.
export default function MakeReceiptsRoute() {
  const { of } = useLocalSearchParams<{ of?: string }>()

  if (!MakeReceiptsScreen || !of) return <Redirect href='/' />
  return (
    <MakeReceiptsScreen
      key={of}
      of={of}
    />
  )
}
