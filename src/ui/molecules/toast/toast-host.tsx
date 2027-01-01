import { useScreenReaderEnabled } from '@/hooks/use-screen-reader-enabled'
import { useEffect, useState } from 'react'
import { AccessibilityInfo, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native'
import { create } from 'zustand'
import { Toast, type ToastProps } from './toast'
import { useFooterHeight } from './toast-footer'
import { styles, TOAST_GAP_ABOVE } from './toast.styles'

/** How long a toast stays: 4 s, or 8 s when it has an action such as Undo (design answer on #139). */
export const TOAST_DURATION = 4000
export const TOAST_ACTION_DURATION = 8000

export interface ToastRequest extends Pick<ToastProps, 'message' | 'tone' | 'icon' | 'action'> {
  /** The screen has TalkBack say it, in one announcement with what else has changed. */
  isSpokenElsewhere?: boolean
  /** The toast has gone, and its action with it: not called when the action was used. */
  onGone?: () => void
}

interface ShownToast extends ToastRequest {
  id: number
}

interface ToastState {
  toast: ShownToast | null
  /** The toast's height while it shows. */
  height: number
}

const useToastStore = create<ToastState>(() => ({ toast: null, height: 0 }))

let lastId = 0

/** Shows a toast in the ToastHost, in place of the one showing. Returns its id, for hideToast. */
export function showToast(request: ToastRequest): number {
  lastId += 1
  const id = lastId
  replaceToast({ ...request, id })
  return id
}

function replaceToast(next: ShownToast | null) {
  const before = useToastStore.getState().toast
  useToastStore.setState({ toast: next, height: 0 })
  before?.onGone?.()
  showNextInQueue()
}

const queue: ToastRequest[] = []

/**
 * Shows a toast once the one showing has gone, at once when there is none: for what comes by itself, which must not take
 * the Undo of another toast away, and for several at once.
 */
export function queueToast(request: ToastRequest) {
  queue.push(request)
  showNextInQueue()
}

function showNextInQueue() {
  if (useToastStore.getState().toast) return
  const next = queue.shift()
  if (next) showToast(next)
}

/** Hides the toast with this id, if it still shows; with no id, whatever toast shows. */
export function hideToast(id?: number) {
  const { toast } = useToastStore.getState()
  if (toast && (id === undefined || toast.id === id)) replaceToast(null)
}

/**
 * How far something pinned to the foot of the screen (the FAB) moves up while a toast shows: the
 * toast's height and the 16 above it. 0 when no toast shows.
 */
export function useToastInset(): number {
  return useToastStore((state) => (state.toast && state.height > 0 ? state.height + TOAST_GAP_ABOVE : 0))
}

/**
 * Where toasts appear: one at a time, at the foot of the screen, 20 from the sides and 16 above the
 * navigation bar or the footer of the screen or sheet the user sees (useToastFooter): a toast that stays while the
 * screen changes moves with it. Mount one, last, over the whole screen and outside SheetHost, which hides the screens
 * from TalkBack while a sheet is open (the app root has it). TalkBack reads each toast politely when it appears, unless
 * the screen has it said (isSpokenElsewhere).
 *
 * A toast hides after 4 s, or 8 s with an action, or longer when the phone's "Time to take action"
 * accessibility setting asks for it. It stays while a finger is on it. With TalkBack on, a toast with
 * an action stays until it is used, dismissed (TalkBack's Dismiss action) or replaced: React Native
 * cannot tell when TalkBack's focus is on it, and 8 s is too short to reach it.
 */
export function ToastHost() {
  const toast = useToastStore((state) => state.toast)
  const toastHeight = useToastStore((state) => state.height)
  const footerHeight = useFooterHeight()
  const { height: windowHeight } = useWindowDimensions()
  // The id of the toast a finger is on. Keyed by id, so a new toast is never held by an old touch.
  const [heldId, setHeldId] = useState<number | null>(null)
  const isHeld = toast !== null && heldId === toast.id
  const isScreenReaderEnabled = useScreenReaderEnabled()

  useEffect(() => {
    if (!toast || isHeld) return
    if (toast.action && isScreenReaderEnabled) return

    const duration = toast.action ? TOAST_ACTION_DURATION : TOAST_DURATION
    let timer: ReturnType<typeof setTimeout> | undefined
    let isCancelled = false

    // Android lengthens the time for people who need longer to read or act. Elsewhere it gives back the time asked.
    AccessibilityInfo.getRecommendedTimeoutMillis(duration).then((recommended) => {
      if (isCancelled) return
      const timeout = typeof recommended === 'number' && recommended > duration ? recommended : duration
      timer = setTimeout(() => hideToast(toast.id), timeout)
    })

    return () => {
      isCancelled = true
      clearTimeout(timer)
    }
  }, [toast, isHeld, isScreenReaderEnabled])

  function handleLayout(event: LayoutChangeEvent) {
    const { height } = event.nativeEvent.layout
    useToastStore.setState((state) => (state.height === height ? state : { height }))
  }

  return (
    <View
      testID='toast-host'
      pointerEvents='box-none'
      // The host stays mounted, so TalkBack reads a toast as a change to this region.
      accessibilityLiveRegion={toast?.isSpokenElsewhere ? 'none' : 'polite'}
      style={styles.host(footerHeight, windowHeight - toastHeight)}
    >
      {toast ? (
        <View
          key={toast.id}
          testID='toast-holder'
          onLayout={handleLayout}
          onTouchStart={() => setHeldId(toast.id)}
          onTouchEnd={() => setHeldId(null)}
          onTouchCancel={() => setHeldId(null)}
        >
          <Toast
            testID='toast'
            message={toast.message}
            tone={toast.tone}
            icon={toast.icon}
            action={
              toast.action
                ? {
                    label: toast.action.label,
                    onPress: () => {
                      useToastStore.setState({ toast: null, height: 0 })
                      toast.action?.onPress()
                      showNextInQueue()
                    },
                  }
                : undefined
            }
            onDismiss={() => hideToast(toast.id)}
          />
        </View>
      ) : null}
    </View>
  )
}
