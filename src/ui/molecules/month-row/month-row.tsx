import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { ChevronRight } from 'lucide-react-native'
import { Pressable, View } from 'react-native'
import { MONTH_ROW_CHEVRON_SIZE, styles } from './month-row.styles'

export interface MonthRowProps {
  /** "April 2026". */
  title: string
  /** Beside the title: "+₹7,640", "baseline". */
  change?: string
  /** `change` in words for TalkBack: "₹7,640 more than the month before". */
  changeLabel?: string
  /** The month cost more than the one before: `change` is drawn in the brand colour. */
  increased?: boolean
  /** "104 expenses · over by ₹1,840". */
  detail: string
  /** Already formatted: "₹61,840". */
  total: string
  /** Already formatted: "₹60,000". Without one there is no "of ₹60,000". */
  budget?: string
  onPress: () => void
  /** Draws the pressed state without a touch: for the gallery. */
  showPressed?: boolean
  testID?: string
}

/** One month of History (09): what it cost, against the budget and the month before. Opens the month's expenses. */
export function MonthRow({
  title,
  change,
  changeLabel,
  increased = false,
  detail,
  total,
  budget,
  onPress,
  showPressed = false,
  testID,
}: MonthRowProps) {
  const label = [title, budget ? `${total} of ${budget}` : total, detail, changeLabel].filter(Boolean).join(', ')

  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => styles.row(pressed || showPressed)}
    >
      <View style={styles.text}>
        <View style={styles.heading}>
          <Text variant='title'>{title}</Text>
          {change ? (
            <Text
              variant='meta'
              tone={increased ? 'brand' : 'subtle'}
            >
              {change}
            </Text>
          ) : null}
        </View>
        <Text
          variant='meta'
          tone='subtle'
          style={styles.small}
        >
          {detail}
        </Text>
      </View>
      <View style={styles.total}>
        <Text
          variant='title'
          tabular
        >
          {total}
        </Text>
        {budget ? (
          <Text
            variant='meta'
            tone='subtle'
            style={styles.small}
          >
            {`of ${budget}`}
          </Text>
        ) : null}
      </View>
      <Icon
        icon={ChevronRight}
        size={MONTH_ROW_CHEVRON_SIZE}
        color='iconSubtle'
      />
    </Pressable>
  )
}
