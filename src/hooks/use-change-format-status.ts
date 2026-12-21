import type { PatternStatus } from '@/db/schema'
import { setMessageFormatStatus } from '@/services/database/message-formats-repository'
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

  async function set(id: number, status: PatternStatus): Promise<boolean> {
    try {
      await setMessageFormatStatus(id, status)
      await invalidateFormatQueries(queryClient)
      return true
    } catch {
      showToast({ message: 'Couldn’t change this format', tone: 'warning' })
      return false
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
    if (changed) showToast({ message, action: { label: 'Undo', onPress: () => set(id, status) } })
    return changed
  }
}
