import { PACE_ICON, paceColors } from '@/theme/expense-tokens'
import type { PaceState } from '@/theme/pace'
import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { View } from 'react-native'
import { PACE_ICON_SIZE, PACE_WEIGHT, styles } from './pace-pill.styles'

export interface PacePillProps {
  /** One of the five pace states (see paceState in @/theme/pace). */
  state: PaceState
  /** What the pill says, such as "₹5,939 under pace" or "Fresh month · 28 days to go". */
  label: string
  testID?: string
}

/**
 * How spending compares with the pace of the month. under is positive, ahead warning, over danger;
 * fresh and on are neutral: fresh on a surface1 fill (23-Home-empty), on with no fill.
 */
export function PacePill({ state, label, testID }: PacePillProps) {
  return (
    <View
      testID={testID}
      style={styles.pill(state)}
    >
      <Icon
        icon={PACE_ICON[state]}
        testID={testID ? `${testID}-icon` : undefined}
        size={PACE_ICON_SIZE}
        color={(theme) => paceColors(theme, state).icon}
      />
      <Text
        variant='meta'
        weight={PACE_WEIGHT[state]}
        tabular
        numberOfLines={1}
        style={styles.label(state)}
      >
        {label}
      </Text>
    </View>
  )
}
