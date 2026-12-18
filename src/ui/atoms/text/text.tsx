import type { TypeToken } from '@/theme/scales'
import { createContext, useContext, type ComponentRef, type Ref } from 'react'
import { Text as RNText, View, type TextProps as RNTextProps } from 'react-native'
import { defaultWeight, isDisplay, styles, type TextAlign, type TextTone, type TextWeight } from './text.styles'

export interface TextProps extends RNTextProps {
  /** A token of the type scale. Defaults to body. */
  variant?: TypeToken
  /** Defaults to the token's own weight: medium for the display tokens and title, regular for the rest. */
  weight?: TextWeight
  /** Text colour. Defaults to primary. */
  tone?: TextTone
  /** Same-width digits, so amounts line up. On by default for amountXl and amountLg. */
  tabular?: boolean
  /** For text that runs over several lines: the line height becomes 1.55 times the font size. */
  paragraph?: boolean
  align?: TextAlign
  /** The native Text (the text itself, inside the frame for display text): to move TalkBack's focus to it or
   * to measure it. React 19 passes ref as a prop. */
  ref?: Ref<TextRef>
}

/** What a Text's ref holds: the native Text. */
export type TextRef = ComponentRef<typeof RNText>

// True inside a Text: a nested Text is a span of its parent, not a box of its own.
const InsideText = createContext(false)

/**
 * Text in the type scale. Every string in src/ui is drawn with it.
 *
 * Display text (the amount and heading tokens) gets room above and below so Android does not clip
 * it, and gives the room back with a negative margin. That room must not take a neighbour's taps, so
 * display text that is not pressable sits in a frame that ignores touches. Lay the frame out from its
 * parent: margins in `style` work, but flex and alignSelf in `style` apply inside the frame.
 */
export function Text({
  variant = 'body',
  weight,
  tone = 'primary',
  tabular,
  paragraph = false,
  align,
  style,
  children,
  ...rest
}: TextProps) {
  const isNested = useContext(InsideText)
  const isAmount = variant === 'amountXl' || variant === 'amountLg'
  const textStyle = styles.text(variant, weight ?? defaultWeight(variant), tone, paragraph, tabular ?? isAmount)
  const alignStyle = align ? styles.align(align) : undefined
  const content = <InsideText.Provider value={true}>{children}</InsideText.Provider>

  // A span inside another Text: padding and margins do not apply to it.
  if (isNested || !isDisplay(variant)) {
    return (
      <RNText
        {...rest}
        style={[textStyle, alignStyle, style]}
      >
        {content}
      </RNText>
    )
  }

  const isPressable = rest.onPress != null || rest.onLongPress != null

  // Pressable display text may take taps on its padding: they are its own.
  if (isPressable) {
    return (
      <RNText
        {...rest}
        style={[textStyle, styles.bleed, styles.bleedOffset, alignStyle, style]}
      >
        {content}
      </RNText>
    )
  }

  // Android ignores pointerEvents on a Text, so the frame around it ignores touches instead.
  return (
    <View
      pointerEvents='none'
      style={styles.bleedOffset}
    >
      <RNText
        {...rest}
        style={[textStyle, styles.bleed, alignStyle, style]}
      >
        {content}
      </RNText>
    </View>
  )
}
