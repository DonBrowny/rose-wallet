import { onShareEvent } from '@/services/share/rose-share'
import { useEffect, useEffectEvent } from 'react'

/**
 * Android's Back while a share sheet is up. Not BackHandler: Rose's own screens listen to that one too, behind the other
 * app, and a sheet's own listener to it is never called in this window.
 */
export function useShareBack(isOpen: boolean, onBack: () => void): void {
  const goBack = useEffectEvent(onBack)

  useEffect(() => (isOpen ? onShareEvent('onBack', () => goBack()) : undefined), [isOpen])
}
