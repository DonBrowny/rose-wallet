import { fetchMessageFormat } from '@/services/database/message-formats-repository'
import { getReviewSamples } from '@/services/sms-parsing/review-samples'
import type { MessageFormatDetail } from '@/types/message-format'
import type { ReviewTxn } from '@/types/sms-parsing'
import { useEffect, useState } from 'react'

interface ReviewFormat {
  /** Null when it does not exist. */
  format?: MessageFormatDetail | null
  /** The messages to tag. */
  samples: ReviewTxn[]
  isLoading: boolean
  failed: boolean
}

/** A format and the messages to tag for it, for the tagging screen. */
export function useReviewFormat(id: number): ReviewFormat & { retry: () => void } {
  const [attempt, setAttempt] = useState(0)
  const [review, setReview] = useState<ReviewFormat>({ samples: [], isLoading: true, failed: false })

  useEffect(() => {
    let isCurrent = true

    async function load() {
      const format = await fetchMessageFormat(id)
      const samples = format ? await getReviewSamples(id, format.name) : []
      if (isCurrent) setReview({ format, samples, isLoading: false, failed: false })
    }

    load().catch(() => {
      if (isCurrent) setReview({ samples: [], isLoading: false, failed: true })
    })
    return () => {
      isCurrent = false
    }
  }, [id, attempt])

  function retry() {
    setReview({ samples: [], isLoading: true, failed: false })
    setAttempt((count) => count + 1)
  }

  return { ...review, retry }
}
