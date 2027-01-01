import type { PatternStatus } from '@/db/schema'
import { setMessageFormatStatus, type FormatReview } from '@/services/database/message-formats-repository'
import type { MessageFormat } from '@/types/message-format'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { invalidateFormatQueries } from './use-message-formats'

/**
 * Changes a format's status and says so, with an Undo that still works after the screen has closed. Resolves to
 * whether it changed; a second tap meanwhile does nothing.
 */
export function useChangeFormatStatus() {
  const queryClient = useQueryClient()
  const changing = useRef(false)

  async function set(id: number, status: PatternStatus, before?: FormatReview): Promise<{ was?: FormatReview } | null> {
    try {
      const was = await setMessageFormatStatus(id, status, before)
      void invalidateFormatQueries(queryClient)
      return { was }
    } catch {
      showToast({ message: 'Couldn’t change this format', tone: 'warning' })
      return null
    }
  }

  return async function change(
    { id, status }: Pick<MessageFormat, 'id' | 'status'>,
    to: PatternStatus,
    message: string
  ): Promise<boolean> {
    if (changing.current) return false
    changing.current = true
    const changed = await set(id, to)
    changing.current = false
    if (!changed) return false
    // Undo puts the time of the last review back too: getting started counts reviews by it. And who decided (#282).
    showToast({ message, action: { label: 'Undo', onPress: () => set(id, status, changed.was) } })
    return true
  }
}
