import { PATTERN_STATUS } from '@/db/schema'
import { useChangeFormatStatus } from '@/hooks/use-change-format-status'
import { useExampleTagging } from '@/hooks/use-example-tagging'
import { useLeaveScreen } from '@/hooks/use-leave-screen'
import { invalidateFormatQueries } from '@/hooks/use-message-formats'
import { useReviewFormat } from '@/hooks/use-review-format'
import { useToday } from '@/hooks/use-today'
import { PatternApprovalService } from '@/services/sms-parsing/pattern-approval-service'
import type { MessageFormatDetail } from '@/types/message-format'
import type { ReviewTxn } from '@/types/sms-parsing'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { FormatTaggingView } from '@/ui/organisms/format-tagging-view/format-tagging-view'
import { useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { BackHandler } from 'react-native'

const noop = () => {}

/** Teaching Rose a format by tapping words in its messages: a format that needs review, or Redo of one in use. */
export function FormatTaggingScreen() {
  const router = useRouter()
  const now = useToday()
  const id = Number(useLocalSearchParams<{ patternId?: string }>().patternId)
  const { format, samples, isLoading, failed, retry } = useReviewFormat(id)

  if (!format) {
    return (
      <FormatTaggingView
        failed={failed}
        gone={!isLoading && format === null}
        onRetry={retry}
        examples={[]}
        index={0}
        tags={{}}
        now={now}
        onBack={() => router.back()}
        onTapWord={noop}
        onPick={noop}
        onNext={noop}
      />
    )
  }

  return (
    <Tagging
      format={format}
      samples={samples}
      now={now}
    />
  )
}

interface TaggingProps {
  format: MessageFormatDetail
  samples: ReviewTxn[]
  now: Date
}

function Tagging({ format, samples, now }: TaggingProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const change = useChangeFormatStatus()
  const leave = useLeaveScreen()
  const tagging = useExampleTagging(
    samples.map(({ body, amount, merchantRaw }) => ({ body, amount, merchant: merchantRaw }))
  )
  const [saving, setSaving] = useState(false)
  const [approveFailed, setApproveFailed] = useState(false)
  const { index, back } = tagging
  const isNew = format.status === PATTERN_STATUS.NeedsReview

  // A change to the taps, or another example, takes the approval error away.
  function changing<A extends unknown[]>(action: (...args: A) => void) {
    return (...args: A) => {
      setApproveFailed(false)
      action(...args)
    }
  }

  function goBack() {
    if (index === 0) return router.back()
    setApproveFailed(false)
    back()
  }

  // Android Back does what the on-screen Back does: the example before, and out of the screen from the first.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (index === 0) return false
      setApproveFailed(false)
      back()
      return true
    })
    return () => subscription.remove()
  }, [index, back])

  async function approve() {
    setSaving(true)
    setApproveFailed(false)
    const values = tagging.values()
    try {
      await PatternApprovalService.approve(
        format.name,
        samples.map((sample, at) => ({ ...sample, amount: values[at].amount!, merchantRaw: values[at].merchant ?? '' }))
      )
    } catch (error) {
      console.warn('Approving the format failed', error)
      setSaving(false)
      setApproveFailed(true)
      return
    }
    void invalidateFormatQueries(queryClient)
    showToast({ message: isNew ? 'Format in use' : 'Format updated' })
    leave()
  }

  async function ignore() {
    if (await change(format, PATTERN_STATUS.Rejected, 'Format ignored')) leave()
  }

  return (
    <FormatTaggingView
      format={format}
      onRetry={noop}
      examples={samples.map(({ body, date, sender }) => ({ body, date: new Date(date), sender }))}
      index={index}
      tags={tagging.tags}
      active={tagging.active}
      now={now}
      saving={saving}
      approveFailed={approveFailed}
      onBack={goBack}
      onTapWord={changing(tagging.tap)}
      onPick={changing(tagging.pick)}
      onNext={index === samples.length - 1 ? approve : changing(tagging.next)}
      onNotExpense={isNew ? ignore : undefined}
    />
  )
}
