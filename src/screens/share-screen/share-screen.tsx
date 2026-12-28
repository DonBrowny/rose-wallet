import type { StartState } from '@/app-start/app-start'
import {
  closeShare,
  onShareEvent,
  openRoseFromShare,
  shareSheetShown,
  type SharedImage,
} from '@/services/share/rose-share'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { ShareEntrySheet, type ShareEntryState } from '@/ui/organisms/share-entry-sheet/share-entry-sheet'
import { storage } from '@/utils/mmkv/storage'
import { useCallback, useEffect, useState } from 'react'
import { useSharedImage } from './use-shared-image'

interface ShareScreenProps {
  start: StartState
}

/** The sheet over the app that shared, from the moment Rose has its copy of the image. */
export function ShareScreen({ start }: ShareScreenProps) {
  const share = useSharedImage()
  if (!share) return null
  return (
    // A second share starts a new sheet, with nothing left of the first.
    <ShareSheet
      key={share.id}
      share={share}
      start={start}
    />
  )
}

/** What can be told without the database comes first, so that nobody waits for it. */
function entryState(share: SharedImage, start: StartState): ShareEntryState {
  if (!storage.getBoolean(MMKV_KEYS.APP.ONBOARDING_COMPLETED)) return { kind: 'not-set-up' }
  if (!share.uri) return { kind: 'not-opened' }
  if (start.status === 'failed') return { kind: 'not-started', reason: start.reason }
  return { kind: 'reading' }
}

function ShareSheet({ share, start }: ShareScreenProps & { share: SharedImage }) {
  const [isOpen, setIsOpen] = useState(true)
  const { id } = share

  // The window fades out while the sheet slides down.
  const close = useCallback(() => {
    setIsOpen(false)
    closeShare(id)
  }, [id])
  const openRose = useCallback(() => {
    setIsOpen(false)
    openRoseFromShare(id)
  }, [id])

  useEffect(() => {
    // Not BackHandler: Rose's own screens listen to that one too, behind the other app. The sheet's listener to it is
    // never called in this window.
    const stop = onShareEvent('onBack', close)
    shareSheetShown(id)
    return stop
  }, [id, close])

  return (
    <ShareEntrySheet
      visible={isOpen}
      state={entryState(share, start)}
      onClose={close}
      onOpenRose={openRose}
    />
  )
}
