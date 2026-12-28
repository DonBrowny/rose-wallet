import type { Receipt, ReceiptParams } from '@/dev/receipt'
import { Redirect, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { StatusBar, Text } from 'react-native'

// Dev only, like seed-settings.tsx: Metro hides this file and src/dev from a release build, and `__DEV__` is a second
// guard.
/* eslint-disable @typescript-eslint/no-require-imports */
const dev = __DEV__
  ? {
      ...(require('@/dev/receipt') as typeof import('@/dev/receipt')),
      ...(require('@/dev/receipt-view') as typeof import('@/dev/receipt-view')),
      ...(require('@/dev/share-made-up-image') as typeof import('@/dev/share-made-up-image')),
    }
  : null
/* eslint-enable @typescript-eslint/no-require-imports */

type Params = ReceiptParams & { drawer?: string }

// `rosewallet://dev/receipt?app=bhim&to=Happy%20Tails&amount=480.50&daysAgo=0` draws a made-up receipt, for the device
// tests to take a picture of. `drawer=1` adds a button that opens Android's share drawer.
export default function ReceiptRoute() {
  const { drawer, ...params } = useLocalSearchParams<Params & Record<string, string>>()
  // The time of the link, not of each render.
  const [now] = useState(() => new Date())

  if (!dev) return <Redirect href='/' />
  const read = readReceipt(params, now)
  if ('problem' in read) return <Text testID='receipt-problem'>{read.problem}</Text>
  return (
    <>
      {/* The image that a payment app shares has no clock at its top. */}
      <StatusBar hidden />
      <dev.ReceiptView
        receipt={read.receipt}
        onShare={drawer === '1' ? dev.shareMadeUpImage : undefined}
      />
    </>
  )
}

function readReceipt(params: ReceiptParams, now: Date): { receipt: Receipt } | { problem: string } {
  try {
    if (!dev) throw new Error('Only in a development build.')
    return { receipt: dev.receiptOf(params, now) }
  } catch (error) {
    return { problem: (error as Error).message }
  }
}
