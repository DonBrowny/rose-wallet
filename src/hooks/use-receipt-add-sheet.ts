import { hasCamera } from '@/services/receipts/take-photo'
import type { ReceiptAddSheetProps } from '@/ui/organisms/receipt-add-sheet/receipt-add-sheet'
import { useState } from 'react'

interface WaysToAdd {
  takePhoto: () => Promise<void>
  chooseFiles: () => Promise<void>
}

/** The sheet with the two ways to add a receipt: opens it, and gives its props. */
export function useReceiptAddSheet({ takePhoto, chooseFiles }: WaysToAdd) {
  const [sheet, setSheet] = useState({ isOpen: false, hasCamera: true })

  /** The camera and the picker cover Rose: the sheet is gone when the user is back. */
  function close() {
    setSheet((current) => ({ ...current, isOpen: false }))
  }

  const sheetProps: ReceiptAddSheetProps = {
    visible: sheet.isOpen,
    hasCamera: sheet.hasCamera,
    onClose: close,
    onTakePhoto: () => {
      close()
      void takePhoto()
    },
    onChooseFiles: () => {
      close()
      void chooseFiles()
    },
  }
  return { openAddSheet: () => setSheet({ isOpen: true, hasCamera: hasCamera() }), sheetProps }
}
