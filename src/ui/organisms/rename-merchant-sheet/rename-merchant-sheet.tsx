import { TextField } from '@/ui/atoms/text-field/text-field'
import { BottomSheet } from '@/ui/organisms/bottom-sheet/bottom-sheet'
import { NAME_MAX_LENGTH } from '@/ui/organisms/manual-entry-view/name-field'
import { merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import { Store } from 'lucide-react-native'
import { useState } from 'react'

export interface RenameMerchantSheetProps {
  visible: boolean
  name: string
  onClose: () => void
  /** The new name, trimmed. */
  onRename: (name: string) => void
  /** Opens with this name typed: for the gallery. */
  startName?: string
}

/** Renames a merchant. Nothing is saved until Save. */
export function RenameMerchantSheet({ visible, name, onClose, onRename, startName }: RenameMerchantSheetProps) {
  const [draft, setDraft] = useState<string | null>(startName ?? null)
  const value = draft ?? name
  const typed = value.trim()
  // A name with no letters or digits, or "Unknown", is what an expense without a merchant has.
  const isUsable = merchantLookupKey(typed) !== null

  function close() {
    setDraft(null)
    onClose()
  }

  function rename() {
    if (!isUsable || typed === name) return
    onRename(typed)
    close()
  }

  return (
    <BottomSheet
      testID='merchant-rename-sheet'
      visible={visible}
      onClose={close}
      label='Rename merchant'
      actions={{
        secondary: { label: 'Cancel', onPress: close, testID: 'merchant-rename-cancel' },
        primary: {
          label: 'Save',
          onPress: rename,
          disabled: !isUsable || typed === name,
          testID: 'merchant-rename-save',
        },
      }}
    >
      <TextField
        testID='merchant-rename-name'
        accessibilityLabel='Name'
        leadingIcon={Store}
        value={value}
        onChangeText={setDraft}
        // A name from a message can be longer: it is shown whole, not cut.
        maxLength={Math.max(NAME_MAX_LENGTH, name.length)}
        returnKeyType='done'
        onSubmitEditing={rename}
        hint={`Messages and statements that say ${name} still go here.`}
        error={typed && !isUsable ? 'Rose can’t tell a merchant by this name.' : undefined}
      />
    </BottomSheet>
  )
}
