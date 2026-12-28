import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { styles as textStyles } from '@/ui/atoms/text/text.styles'
import { BottomSheetTextInput, useBottomSheetInternal } from '@gorhom/bottom-sheet'
import { CircleAlert, type LucideIcon } from 'lucide-react-native'
import {
  useImperativeHandle,
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
  type ForwardRefExoticComponent,
  type MemoExoticComponent,
  type ReactNode,
  type Ref,
  type RefAttributes,
} from 'react'
import {
  Pressable,
  TextInput,
  View,
  type BlurEvent,
  type FocusEvent,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native'
import { withUnistyles } from 'react-native-unistyles'
import { useKeyboardSession } from './keyboard-session'
import { inputColorProps, styles, type TextFieldState } from './text-field.styles'
import { useTypedText } from './use-typed-text'

function ScreenTextInput({ onFocus, ...rest }: ComponentProps<typeof TextInput>) {
  const holdKeyboardSession = useKeyboardSession(rest.autoFocus)

  return (
    <TextInput
      {...rest}
      onFocus={(event) => {
        holdKeyboardSession()
        onFocus?.(event)
      }}
    />
  )
}

// A TextInput takes its placeholder, cursor and selection colours as props. withUnistyles maps them
// from the theme, and updates them when the theme changes.
export const ThemedTextInput = withUnistyles(ScreenTextInput, inputColorProps)
// @gorhom/bottom-sheet 5.2.14 declares the ref of BottomSheetTextInput as Gesture Handler's `TextInput`, which React
// Native 0.88's types make the component, not an instance (gorhom/react-native-bottom-sheet#2816). At run time the
// ref is the React Native TextInput inside the sheet's input, so it is typed as that here. Nothing else changes.
const GorhomTextInput = BottomSheetTextInput as MemoExoticComponent<
  ForwardRefExoticComponent<
    Omit<ComponentProps<typeof BottomSheetTextInput>, 'ref'> & RefAttributes<ComponentRef<typeof TextInput>>
  >
>

// Its value reaches it late, through the sheet's portal: useTypedText keeps the keys typed meanwhile.
function SheetTextInput({ value, onChangeText, onFocus, ...rest }: ComponentProps<typeof GorhomTextInput>) {
  const { text, changeText } = useTypedText(value, onChangeText)
  const holdKeyboardSession = useKeyboardSession(rest.autoFocus)

  return (
    <GorhomTextInput
      {...rest}
      value={text}
      onChangeText={changeText}
      onFocus={(event) => {
        holdKeyboardSession()
        onFocus?.(event)
      }}
    />
  )
}
// Inside a BottomSheet the field types into the sheet's own input, so the sheet moves up with the keyboard.
export const ThemedSheetTextInput = withUnistyles(SheetTextInput, inputColorProps)

/** True inside a BottomSheet: a field there types into ThemedSheetTextInput. */
export function useIsInBottomSheet(): boolean {
  return useBottomSheetInternal(true) !== null
}

export interface TextFieldProps extends Omit<
  TextInputProps,
  'style' | 'editable' | 'placeholderTextColor' | 'cursorColor' | 'selectionColor'
> {
  /** Shown above the field, in the label style. Also read by TalkBack as the field's name. */
  label?: string
  /** A line of help below the field. An error takes its place. */
  hint?: string
  /** An error message below the field, in danger. The field's edge turns danger too. */
  error?: string
  /** The field cannot be edited, and is drawn in the disabled colours. */
  disabled?: boolean
  /** An icon at the start of the field, in iconSubtle. */
  leadingIcon?: LucideIcon
  /** At the end of the field, after the text: a button such as Clear. */
  trailing?: ReactNode
  /** Layout of the whole block: label, field and message. */
  style?: StyleProp<ViewStyle>
  /** For stories and tests: draws the focused edge without focus, like Pressable's testOnly_pressed. */
  testOnly_focused?: boolean
  /** Lets a form move the focus here, as the next field after another one. */
  ref?: Ref<TextFieldHandle>
}

/** What a form can do with the field. */
export interface TextFieldHandle {
  focus: () => void
}

/** A labelled text input: 48 high, a lineStrong edge that turns brand when focused and danger on error. */
export function TextField({
  label,
  hint,
  error,
  disabled = false,
  leadingIcon,
  trailing,
  style,
  testOnly_focused = false,
  onFocus,
  onBlur,
  accessibilityLabel,
  accessibilityHint,
  multiline = false,
  ref,
  ...rest
}: TextFieldProps) {
  const inputRef = useRef<Focusable | null>(null)
  useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }))
  const [isFocused, setIsFocused] = useState(false)
  const Input = useIsInBottomSheet() ? ThemedSheetTextInput : ThemedTextInput

  const hasError = !!error && !disabled
  const state = fieldState(disabled, hasError, isFocused || testOnly_focused)
  const message = hasError ? error : hint

  function handleFocus(event: FocusEvent) {
    setIsFocused(true)
    onFocus?.(event)
  }

  function handleBlur(event: BlurEvent) {
    setIsFocused(false)
    onBlur?.(event)
  }

  return (
    <View style={[styles.container, style]}>
      {label ? (
        <Text
          variant='label'
          tone='subtle'
          // The input reads the label itself.
          importantForAccessibility='no'
        >
          {label}
        </Text>
      ) : null}
      {/* A tap anywhere on the field, the icon included, focuses the input. */}
      <Pressable
        accessible={false}
        disabled={disabled}
        onPress={() => inputRef.current?.focus()}
        style={styles.field(state, multiline)}
      >
        {leadingIcon ? (
          <Icon
            icon={leadingIcon}
            color={disabled ? 'actionDisabledFg' : 'iconSubtle'}
            size={17}
          />
        ) : null}
        <Input
          {...rest}
          multiline={multiline}
          ref={(input: Focusable | null | undefined) => {
            inputRef.current = input ?? null
          }}
          editable={!disabled}
          onFocus={handleFocus}
          onBlur={handleBlur}
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityHint={accessibilityHint ?? message}
          accessibilityState={{ disabled }}
          // A TextInput is not a Text, so it takes its font from Text's own body style: only Text's
          // stylesheet sets fonts. The field's style comes after it and sets the colour and layout.
          style={[textStyles.text('body', 'regular', 'primary', false, false), styles.input(disabled, multiline)]}
        />
        {trailing}
      </Pressable>
      {message ? (
        <View
          style={styles.message}
          // TalkBack reads an error when it appears.
          accessibilityLiveRegion={hasError ? 'polite' : 'none'}
        >
          {hasError ? (
            <Icon
              icon={CircleAlert}
              color='dangerIcon'
              size={14}
            />
          ) : null}
          <Text
            variant='meta'
            tone={hasError ? 'danger' : 'subtle'}
            style={styles.messageText}
          >
            {message}
          </Text>
        </View>
      ) : null}
    </View>
  )
}

// The one method of the input the field calls. Both inputs have it.
interface Focusable {
  focus: () => void
}

function fieldState(disabled: boolean, hasError: boolean, focused: boolean): TextFieldState {
  if (disabled) return 'disabled'
  if (hasError) return 'error'
  if (focused) return 'focused'
  return 'default'
}
