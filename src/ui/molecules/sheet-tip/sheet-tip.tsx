import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import type { LucideIcon } from 'lucide-react-native'
import { View } from 'react-native'
import { styles, TIP_ICON_SIZE } from './sheet-tip.styles'

export interface SheetTipProps {
  icon: LucideIcon
  /** The first words, which stand out: "Stays on this phone." */
  lead: string
  text: string
  /** The words get it. */
  testID?: string
}

/** A line under the options of a sheet (85, 87): an icon, and what is good to know. It does nothing on a tap. */
export function SheetTip({ icon, lead, text, testID }: SheetTipProps) {
  return (
    <View style={styles.tip}>
      <Icon
        icon={icon}
        color='brandLink'
        size={TIP_ICON_SIZE}
      />
      <Text
        testID={testID}
        variant='caption'
        tone='muted'
        paragraph
        style={styles.text}
      >
        <Text
          variant='caption'
          weight='medium'
          paragraph
        >
          {lead}
        </Text>
        {` ${text}`}
      </Text>
    </View>
  )
}
