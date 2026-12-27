import { PATTERN_STATUS } from '@/db/schema'
import { useFormatScan } from '@/hooks/use-format-scan'
import { useMessageFormats } from '@/hooks/use-message-formats'
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus'
import { useSmsAccess } from '@/hooks/use-sms-access'
import { useToday } from '@/hooks/use-today'
import { endTour, hideTip, showTip, useTourStore } from '@/hooks/use-tour-store'
import type { MessageFormat } from '@/types/message-format'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { MessageFormatsView } from '@/ui/organisms/message-formats-view/message-formats-view'
import type { FormatFilter } from '@/utils/message-format/format-filter'
import { useIsFocused, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'

/**
 * The message formats. It reads the phone's messages only on a tap: Scan SMS when none were scanned yet or none was
 * found, and Rescan.
 */
export function MessageFormatsScreen() {
  const router = useRouter()
  const now = useToday()
  const { granted, check, allow } = useSmsAccess(now)
  const { data: formats, isLoadingError, refetch } = useMessageFormats()
  const { state, lastScannedAt, scan } = useFormatScan()
  const [filter, setFilter] = useState<FormatFilter>('all')
  // As on Home: under another screen, a tip would take Android's Back unseen.
  const isFocused = useIsFocused()
  const isTipShown = useTourStore(({ tip }) => tip === 'formats') && isFocused
  useRefetchOnFocus(refetch)

  // Left before the tip was seen, for example with no formats yet: it does not wait for the next visit.
  useEffect(() => () => hideTip('formats'), [])

  async function rescan() {
    if (!granted && !(await allow())) return
    if (await scan()) return
    // Access can be taken away between the check and the scan. Then the screen says that, and the scan did not fail.
    if (!(await check())) return
    if (formats?.length) showToast({ message: 'Couldn’t scan your messages', tone: 'warning' })
  }

  function open({ id, status }: MessageFormat) {
    if (status === PATTERN_STATUS.NeedsReview) {
      router.push({ pathname: '/(shared)/pattern-review', params: { patternId: id } })
    } else {
      router.push({ pathname: '/(shared)/message-format/[id]', params: { id } })
    }
  }

  function nextTip() {
    showTip('add')
    router.dismissTo('/')
  }

  return (
    <MessageFormatsView
      // Without formats, what to show depends on SMS access.
      formats={formats?.length === 0 && granted === undefined ? undefined : formats}
      now={now}
      filter={filter}
      onFilter={setFilter}
      lastScannedAt={lastScannedAt === undefined ? undefined : new Date(lastScannedAt)}
      scanning={state === 'running'}
      failed={isLoadingError || state === 'failed'}
      smsOff={granted === false}
      onBack={() => router.back()}
      onRescan={() => void rescan()}
      onRetry={() => (isLoadingError ? refetch() : rescan())}
      onAllowSms={rescan}
      onOpen={open}
      tour={isTipShown ? { onNext: nextTip, onEnd: endTour } : undefined}
    />
  )
}
