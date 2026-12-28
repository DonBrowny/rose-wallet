import type { StartState } from '@/app-start/app-start'
import { closeShare, openRoseFromShare, shareSheetShown, type SharedImage } from '@/services/share/rose-share'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { ShareEntrySheet, type ShareEntryState } from '@/ui/organisms/share-entry-sheet/share-entry-sheet'
import { storage } from '@/utils/mmkv/storage'
import { useCallback, useEffect, useState } from 'react'
import { SharedPaymentSheet } from './shared-payment-sheet'
import { useShareBack } from './use-share-back'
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

/** Why the image can't be read, or null. What can be told without the database comes first, so that nobody waits for it. */
function entryProblem(share: SharedImage, start: StartState): ShareEntryState | null {
  if (!storage.getBoolean(MMKV_KEYS.APP.ONBOARDING_COMPLETED)) return { kind: 'not-set-up' }
  if (!share.uri) return { kind: 'not-opened' }
  if (start.status === 'failed') return { kind: 'not-started', reason: start.reason }
  return null
}

function ShareSheet({ share, start }: ShareScreenProps & { share: SharedImage }) {
  const [isOpen, setIsOpen] = useState(true)
  // What Rose knows could not be read, although the start went well.
  const [failure, setFailure] = useState<string | null>(null)
  const { id, uri } = share
  const problem: ShareEntryState | null =
    entryProblem(share, start) ?? (failure === null ? null : { kind: 'not-started', reason: failure })

  // The window fades out while the sheet slides down.
  const hide = useCallback(() => setIsOpen(false), [])
  const left = useCallback(() => closeShare(id), [id])
  const close = useCallback(() => {
    setIsOpen(false)
    closeShare(id)
  }, [id])
  const openRose = useCallback(() => {
    setIsOpen(false)
    openRoseFromShare(id)
  }, [id])

  useEffect(() => shareSheetShown(id), [id])
  useShareBack(isOpen && problem !== null, close)

  return (
    <>
      {uri && problem?.kind !== 'not-set-up' ? (
        <SharedPaymentSheet
          uri={uri}
          visible={isOpen && problem === null}
          isReady={start.status === 'ready'}
          onHide={hide}
          onLeft={left}
          onFailed={setFailure}
        />
      ) : null}
      {problem ? (
        <ShareEntrySheet
          visible={isOpen}
          state={problem}
          onClose={close}
          onOpenRose={openRose}
        />
      ) : null}
    </>
  )
}
