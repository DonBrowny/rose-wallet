import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { styles as textStyles } from '@/ui/atoms/text/text.styles'
import { Check, Tag } from 'lucide-react-native'
import { Pressable, TextInput, View } from 'react-native'
import { withUnistyles } from 'react-native-unistyles'
import { CONFIRM_HIT_SLOP, styles } from './chip-input.styles'

// A TextInput takes its placeholder and cursor colours as props, not styles.
const ThemedTextInput = withUnistyles(TextInput, (theme) => ({
  placeholderTextColor: theme.colors.textSubtle,
  cursorColor: theme.colors.brand,
  selectionColor: theme.colors.brandEdge,
  selectionHandleColor: theme.colors.brand,
}))

export interface ChipInputProps {
  value: string
  onChangeText: (text: string) => void
  /** Called with the trimmed name, from the confirm button or the keyboard's done key. Never with an empty name. */
  onConfirm: (name: string) => void
  /** Also the field's label for TalkBack. Defaults to "Category name". */
  placeholder?: string
  /** Shows a count such as 7/20, and stops typing at the limit. */
  maxLength?: number
  /** What TalkBack reads for the confirm button. Defaults to "Create category". */
  confirmLabel?: string
  autoFocus?: boolean
  testID?: string
}

/**
 * The inline "Add your own" category field: a chip-shaped text field with a confirm button. The
 * confirm button turns primary once there is a name to confirm.
 */
export function ChipInput({
  value,
  onChangeText,
  onConfirm,
  placeholder = 'Category name',
  maxLength,
  confirmLabel = 'Create category',
  autoFocus,
  testID,
}: ChipInputProps) {
  const name = value.trim()
  const canConfirm = name.length > 0

  function confirm() {
    if (!canConfirm) return
    onConfirm(name)
  }

  return (
    <View
      testID={testID}
      style={styles.field}
    >
      <Icon
        icon={Tag}
        size={15}
        color='iconSubtle'
      />
      <ThemedTextInput
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={confirm}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        maxLength={maxLength}
        autoFocus={autoFocus}
        autoCapitalize='sentences'
        returnKeyType='done'
        submitBehavior={canConfirm ? 'blurAndSubmit' : 'submit'}
        style={[textStyles.text('body', 'regular', 'primary', false, false), styles.input]}
      />
      {maxLength != null ? (
        <Text
          variant='meta'
          tabular
          accessibilityLabel={`${value.length} of ${maxLength} characters`}
          style={styles.counter}
        >
          {`${value.length}/${maxLength}`}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole='button'
        accessibilityLabel={confirmLabel}
        accessibilityState={{ disabled: !canConfirm }}
        disabled={!canConfirm}
        onPress={confirm}
        hitSlop={CONFIRM_HIT_SLOP}
        style={({ pressed }) => styles.confirm(canConfirm, pressed)}
      >
        <Icon
          icon={Check}
          size={16}
          color={canConfirm ? 'actionPrimaryFg' : 'actionDisabledFg'}
        />
      </Pressable>
    </View>
  )
}
