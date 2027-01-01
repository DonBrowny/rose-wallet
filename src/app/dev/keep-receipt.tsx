import { Redirect, useLocalSearchParams } from 'expo-router'

// Dev only, like the gallery route: see read-image.tsx.
const KeepReceiptScreen: typeof import('@/dev/keep-receipt-screen').KeepReceiptScreen | null = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/dev/keep-receipt-screen').KeepReceiptScreen
  : null

// `rosewallet://dev/keep-receipt?expense=2` keeps chosen photos and PDFs with that expense, encrypted, and shows them
// again. `&limit=1` sets the limit for a file to 1 MB.
export default function KeepReceiptRoute() {
  const { expense, limit } = useLocalSearchParams<{ expense?: string; limit?: string }>()

  if (!KeepReceiptScreen || !expense) return <Redirect href='/' />
  return (
    <KeepReceiptScreen
      key={expense}
      expenseId={Number(expense)}
      limit={limit ? Number(limit) * 1024 * 1024 : undefined}
    />
  )
}
