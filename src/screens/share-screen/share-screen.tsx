import type { StartState } from '@/app-start/app-start'
import {
  closeShare,
  keepSharedImage,
  nextShare,
  openRoseFromShare,
  shareSheetShown,
  type SharedImage,
} from '@/services/share/rose-share'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { ShareEntrySheet, type ShareEntryState } from '@/ui/organisms/share-entry-sheet/share-entry-sheet'
import { storage } from '@/utils/mmkv/storage'
import { useCallback, useEffect, useRef, useState } from 'react'
import { SharedPaymentSheet } from './shared-payment-sheet'
import { followsUnanswered, roseActedAlone, sheetAnswered, sheetOpened, windowGone } from './untouched-sheet'
import { useShareBack } from './use-share-back'
import { useSharedImage } from './use-shared-image'

interface ShareScreenProps {
  start: StartState
}

/**
 * The sheet over the app that shared, from the moment Rose has its copy of the image. Of several images, each has a sheet
 * of its own, in the same window: an answer to one brings the next (#285), and Rose reads none before it is in front.
 */
export function ShareScreen({ start }: ShareScreenProps) {
  const share = useSharedImage()
  useEffect(() => windowGone, [])
  if (!share) return null
  return (
    // A second share starts a new sheet, with nothing left of the first, and so does the next image of the same share.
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
  // Asked before this sheet is there itself.
  const [isLeftToUser] = useState(followsUnanswered)
  const { id, uri, position, count, shared } = share
  const place = { position, count, shared }
  const problem: ShareEntryState | null =
    entryProblem(share, start) ?? (failure === null ? null : { kind: 'not-started', reason: failure })

  // The sheet's own hold on the image. A save that the user asked for has another one (useSharedPayment).
  const letImageGo = useRef(() => {})

  // The window fades out while the sheet slides down.
  const hide = useCallback(() => {
    sheetAnswered()
    setIsOpen(false)
  }, [])
  // Every answer goes on to the next image of the share, if there is one.
  const left = useCallback(() => {
    letImageGo.current()
    nextShare(id)
  }, [id])
  // The next image would only say the same: Rose is not set up, or can't start.
  const isForAll = problem !== null && problem.kind !== 'not-opened'
  const close = useCallback(() => {
    hide()
    if (!isForAll) return left()
    letImageGo.current()
    closeShare(id)
  }, [hide, left, isForAll, id])
  const openRose = useCallback(() => {
    hide()
    letImageGo.current()
    openRoseFromShare(id)
  }, [hide, id])

  useEffect(() => {
    sheetOpened()
    const letGo = keepSharedImage(id)
    letImageGo.current = letGo
    shareSheetShown(id)
    // The user went elsewhere, or shared another image.
    return letGo
  }, [id])
  useShareBack(isOpen && problem !== null, close)

  return (
    <>
      {uri && problem?.kind !== 'not-set-up' ? (
        <SharedPaymentSheet
          id={id}
          uri={uri}
          place={place}
          visible={isOpen && problem === null}
          isReady={start.status === 'ready'}
          canActAlone={!isLeftToUser}
          onActedAlone={roseActedAlone}
          onTouched={sheetAnswered}
          onHide={hide}
          onLeft={left}
          onFailed={setFailure}
        />
      ) : null}
      {problem ? (
        <ShareEntrySheet
          visible={isOpen}
          state={problem}
          place={isForAll ? undefined : place}
          onClose={close}
          onOpenRose={openRose}
        />
      ) : null}
    </>
  )
}
