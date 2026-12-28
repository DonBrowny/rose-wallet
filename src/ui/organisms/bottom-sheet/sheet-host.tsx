import { BottomSheetModalProvider, useBottomSheetModalInternal } from '@gorhom/bottom-sheet'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { styles } from './sheet-host.styles'

interface BehindSheetsContextValue {
  /** The portal host of the provider the screen is in: only its sheets cover this screen. */
  hostName: string | null
  setSheetOpen: (isOpen: boolean) => void
}

const BehindSheetsContext = createContext<BehindSheetsContextValue | null>(null)

const OwnScrimContext = createContext(true)

/** Whether a sheet draws the scrim under it. Not where the window is one itself (isOverOtherApp). */
export const useDrawsScrim = () => useContext(OwnScrimContext)

interface SheetHostProps {
  children: ReactNode
  /**
   * The sheets are over another app, in the see-through window of modules/rose-share. That window draws the scrim, from
   * before React is there, so theirs would make it twice as dark. A tap on it still closes them.
   */
  isOverOtherApp?: boolean
}

/**
 * Where BottomSheets present: the library's BottomSheetModalProvider around the screens, which are
 * hidden from TalkBack while a sheet is open. Mount one around the app's screens (the app root has one).
 */
export function SheetHost({ children, isOverOtherApp = false }: SheetHostProps) {
  return (
    <OwnScrimContext.Provider value={!isOverOtherApp}>
      <BottomSheetModalProvider>
        <BehindSheets>{children}</BehindSheets>
      </BottomSheetModalProvider>
    </OwnScrimContext.Provider>
  )
}

/**
 * What the sheets of the BottomSheetModalProvider above it cover. While one of them is open, all of it
 * is hidden from TalkBack. A sheet is drawn in the provider, not in a window of its own, so without
 * this TalkBack could swipe from the sheet to the screen behind it. SheetHost has one; put one inside
 * any other provider whose sheets should be modal, such as Storybook's (the BottomSheet stories do).
 */
export function BehindSheets({ children }: { children: ReactNode }) {
  const hostName = useBottomSheetModalInternal(true)?.hostName ?? null
  const [openSheets, setOpenSheets] = useState(0)
  const setSheetOpen = useCallback((isOpen: boolean) => setOpenSheets((count) => count + (isOpen ? 1 : -1)), [])
  const value = useMemo(() => ({ hostName, setSheetOpen }), [hostName, setSheetOpen])
  const isCovered = openSheets > 0

  return (
    <BehindSheetsContext.Provider value={value}>
      <View
        testID='behind-sheets'
        // Kept as a native view, so the setting below reaches Android.
        collapsable={false}
        importantForAccessibility={isCovered ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={isCovered}
        style={styles.root}
      >
        {children}
      </View>
    </BehindSheetsContext.Provider>
  )
}

/**
 * Hides the screen behind a sheet from TalkBack while `isOpen`. Does nothing outside a BehindSheets,
 * outside a provider, or when the sheet presents in another provider than the BehindSheets' (it does
 * not cover that screen).
 */
export function useHideBehindSheet(isOpen: boolean) {
  const behind = useContext(BehindSheetsContext)
  const hostName = useBottomSheetModalInternal(true)?.hostName ?? null
  const setSheetOpen = behind && hostName !== null && behind.hostName === hostName ? behind.setSheetOpen : null

  useEffect(() => {
    if (!isOpen || !setSheetOpen) return
    setSheetOpen(true)
    return () => setSheetOpen(false)
  }, [isOpen, setSheetOpen])
}
