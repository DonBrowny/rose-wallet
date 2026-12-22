import { Icon } from '@/ui/atoms/icon/icon'
import { Plus, type LucideIcon } from 'lucide-react-native'
import type { ComponentRef, Ref } from 'react'
import { Pressable, type StyleProp, type View, type ViewStyle } from 'react-native'
import { FAB_ICON_SIZE, styles } from './fab.styles'

export interface FabProps {
  /** The button, to measure it: the tour points at it. */
  ref?: Ref<ComponentRef<typeof View>>
  /** What the button does, read by TalkBack. Required: the button has no text. */
  accessibilityLabel: string
  onPress?: () => void
  /** A Lucide icon component. Defaults to Plus. */
  icon?: LucideIcon
  /** Draws the pressed state without a touch: for the gallery, to compare states side by side. */
  showPressed?: boolean
  /** The icon gets `${testID}-icon`. */
  testID?: string
  /** Layout only. The FAB does not place itself: the Home screen floats it 20 from the right, 24 from the bottom. */
  style?: StyleProp<ViewStyle>
}

/** The floating action button: 60 × 60 in actionPrimaryBg, with radius.fab and elevation.fab. */
export function Fab({ ref, accessibilityLabel, onPress, icon = Plus, showPressed = false, testID, style }: FabProps) {
  return (
    <Pressable
      ref={ref}
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.container(pressed || showPressed), style]}
    >
      <Icon
        testID={testID ? `${testID}-icon` : undefined}
        icon={icon}
        color='actionPrimaryFg'
        size={FAB_ICON_SIZE}
      />
    </Pressable>
  )
}
