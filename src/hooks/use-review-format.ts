import { fetchMessageFormat } from '@/services/database/message-formats-repository'
import { getReviewSamples } from '@/services/sms-parsing/review-samples'
import type { MessageFormatDetail } from '@/types/message-format'
import { useEffect, useState } from 'react'
import { useAppStore } from './use-store'

interface ReviewFormat {
  format?: MessageFormatDetail | null
  isLoading: boolean
  failed: boolean
}

/** Puts the messages of a format in the store for the tagging screen. The format is null when it does not exist. */
export function useReviewFormat(id: number): ReviewFormat {
  const setPatternReview = useAppStore.use.setPatternReview()
  const [review, setReview] = useState<ReviewFormat>({ isLoading: true, failed: false })

  useEffect(() => {
    let isCurrent = true

    async function load() {
      const format = await fetchMessageFormat(id)
      const samples = format ? await getReviewSamples(id, format.name) : []
      if (!isCurrent) return
      if (format) setPatternReview(samples, format.name)
      setReview({ format, isLoading: false, failed: false })
    }

    load().catch(() => {
      if (isCurrent) setReview({ isLoading: false, failed: true })
    })
    return () => {
      isCurrent = false
    }
  }, [id, setPatternReview])

  return review
}
