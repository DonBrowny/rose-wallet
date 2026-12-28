import { Redirect, useLocalSearchParams } from 'expo-router'

// Dev only, like the gallery route: see read-image.tsx.
const KeepScreenshotScreen: typeof import('@/dev/keep-screenshot-screen').KeepScreenshotScreen | null = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/dev/keep-screenshot-screen').KeepScreenshotScreen
  : null

// `rosewallet://dev/keep-screenshot?expense=2` keeps a picked image with that expense, encrypted, and shows it again.
export default function KeepScreenshotRoute() {
  const { expense } = useLocalSearchParams<{ expense?: string }>()

  if (!KeepScreenshotScreen || !expense) return <Redirect href='/' />
  return (
    <KeepScreenshotScreen
      key={expense}
      expenseId={Number(expense)}
    />
  )
}
