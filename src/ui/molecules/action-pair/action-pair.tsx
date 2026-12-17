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
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
  testID?: string
}

/**
 * One or two buttons side by side, each taking an equal share of the row: the actions at the foot of
 * a bottom sheet, a dialog and a footer action bar.
 */
export function ActionPair({ primary, secondary, style, testID }: ActionPairProps) {
  return (
    <View
      testID={testID}
      style={[styles.row, style]}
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
