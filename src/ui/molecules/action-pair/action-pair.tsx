import { Button, type ButtonProps } from '@/ui/atoms/button/button'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { styles } from './action-pair.styles'

/** One button of the pair: a Button's label, action and look. */
export type ActionPairButton = Pick<
  ButtonProps,
  'label' | 'onPress' | 'kind' | 'icon' | 'disabled' | 'accessibilityLabel' | 'accessibilityHint' | 'testID'
>

export interface ActionPairProps {
  /** The action on the right. Defaults to the primary kind. */
  primary: ActionPairButton
  /** The action on the left, usually Cancel or Back. Defaults to the secondary kind. */
  secondary?: ActionPairButton
  /**
   * Two labels that are wider than the row together stand one above the other, each in full, and do not end in "…". For
   * a foot that has the room, such as a sheet's whose buttons are pinned.
   */
  wraps?: boolean
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
  testID?: string
}

/**
 * One or two buttons side by side: the actions at the foot of a bottom sheet, a dialog and a footer
 * action bar. Each button starts at its label's width and the two share the rest of the row equally,
 * so a long label on either side gets the room it needs; alone, the button takes the whole row.
 * Labels stay on one line and end in "…" only when the two together are wider than the row (see `wraps`).
 */
export function ActionPair({ primary, secondary, wraps = false, style, testID }: ActionPairProps) {
  return (
    <View
      testID={testID}
      style={[styles.row(wraps), style]}
    >
      {secondary ? (
        <Button
          {...secondary}
          kind={secondary.kind ?? 'secondary'}
          style={styles.button}
        />
      ) : null}
      <Button
        {...primary}
        kind={primary.kind ?? 'primary'}
        style={styles.button}
      />
    </View>
  )
}
