import { Icon } from '@/ui/atoms/icon/icon'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { FileSpreadsheet } from 'lucide-react-native'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { FILE_CHIP_ICON_SIZE, styles } from './file-chip.styles'

export interface FileChipProps {
  /** The file's name: "HDFC-savings-Dec-2026.xlsx". Cut with an ellipsis when long. */
  name: string
  /** What it is: "Excel · 41 rows", "Excel · protected". */
  detail: string
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/** The statement being imported, as a card: an icon tile, its name and what it is (29, 32, 33, 39). */
export function FileChip({ name, detail, testID, style }: FileChipProps) {
  return (
    <Surface
      testID={testID}
      accessible
      accessibilityLabel={`${name}, ${detail}`}
      style={[styles.chip, style]}
    >
      <View style={styles.tile}>
        <Icon
          icon={FileSpreadsheet}
          color='brandLink'
          size={FILE_CHIP_ICON_SIZE}
        />
      </View>
      <View style={styles.text}>
        <Text
          weight='medium'
          numberOfLines={1}
        >
          {name}
        </Text>
        <Text
          variant='meta'
          tone='subtle'
          style={styles.detail}
        >
          {detail}
        </Text>
      </View>
    </Surface>
  )
}
