import { ActionPair, type ActionPairProps } from '@/ui/molecules/action-pair/action-pair'
import { useToastFooter } from '@/ui/molecules/toast/toast-footer'
import type { ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { styles } from './footer-action-bar.styles'

export interface FooterActionBarProps extends Pick<ActionPairProps, 'primary' | 'secondary'> {
  /** A line or a control above the buttons, 10 above them. */
  children?: ReactNode
  /** Layout only. */
  style?: StyleProp<ViewStyle>
  testID?: string
}

/**
 * The actions of a screen, pinned to its foot: one or two buttons under a lineSubtle hairline, clear
 * of the navigation bar. Put it after the screen's scrolling content, in a column that fills the
 * screen, so it stays at the bottom while the content scrolls. Toasts sit above it.
 */
export function FooterActionBar({ primary, secondary, children, style, testID }: FooterActionBarProps) {
  const keepToastsAbove = useToastFooter()

  return (
    <View
      testID={testID}
      onLayout={keepToastsAbove}
      style={[styles.bar, style]}
    >
      {children}
      <ActionPair
        primary={primary}
        secondary={secondary}
      />
    </View>
  )
}
