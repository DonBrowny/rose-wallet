import { GAUGE } from '@/theme/expense-tokens'
import { SkeletonBlock, SkeletonGroup } from '@/ui/atoms/skeleton-block/skeleton-block'
import { ARC_PATH, VIEW_HEIGHT, VIEW_WIDTH } from '@/ui/organisms/budget-gauge/budget-gauge.styles'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { withUnistyles } from 'react-native-unistyles'
import { arcColorProps, styles } from './home-skeleton.styles'

export interface HomeSkeletonProps {
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/** Home while it loads (26-Home-loading): blocks in the shape of the meter, the strip, the categories and the list. */
export function HomeSkeleton({ testID, style }: HomeSkeletonProps) {
  return (
    <SkeletonGroup
      testID={testID}
      accessibilityLabel='Loading your month'
      style={style}
    >
      <View style={styles.arc}>
        <ThemedArc />
      </View>
      <View style={styles.figures}>
        <SkeletonBlock
          width={70}
          height={9}
        />
        <SkeletonBlock
          width={150}
          height={40}
        />
        <SkeletonBlock
          width={110}
          height={10}
        />
        <SkeletonBlock
          width={130}
          height={24}
          radius='chip'
          style={styles.pill}
        />
      </View>
      <SkeletonBlock
        height={64}
        radius='md'
        style={styles.strip}
      />
      <SkeletonBlock
        width={110}
        height={9}
        style={styles.label}
      />
      <View style={styles.categories}>
        {[0, 1, 2, 3].map((category) => (
          <View
            key={category}
            style={styles.category}
          >
            <SkeletonBlock
              height={84}
              radius='md'
            />
          </View>
        ))}
      </View>
      <SkeletonBlock
        width={70}
        height={9}
        style={styles.label}
      />
      <View style={styles.rows}>
        {[0, 1, 2].map((row) => (
          <View
            key={row}
            style={styles.row}
          >
            <SkeletonBlock
              width={36}
              height={36}
              radius='tile'
            />
            <View style={styles.rowText}>
              <SkeletonBlock
                width='55%'
                height={11}
              />
              <SkeletonBlock
                width='35%'
                height={9}
              />
            </View>
            <SkeletonBlock
              width={48}
              height={12}
            />
          </View>
        ))}
      </View>
    </SkeletonGroup>
  )
}

function Arc({ color }: { color: string }) {
  return (
    <Svg
      width='100%'
      height='100%'
      viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
    >
      <Path
        testID='home-skeleton-arc'
        d={ARC_PATH}
        fill='none'
        stroke={color}
        strokeWidth={GAUGE.strokeWidth}
        strokeLinecap='round'
      />
    </Svg>
  )
}

const ThemedArc = withUnistyles(Arc, arcColorProps)
