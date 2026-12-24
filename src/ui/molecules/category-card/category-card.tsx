import { slotColors } from '@/theme/expense-tokens'
import { Icon } from '@/ui/atoms/icon/icon'
import { ProgressBar } from '@/ui/atoms/progress-bar/progress-bar'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { WidthRuler } from '@/ui/atoms/width-ruler/width-ruler'
import type { CategoryLook } from '@/utils/category/category-look'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { formatShortCurrency } from '@/utils/formatter/format-short-currency'
import { needsShort } from '@/utils/layout/fits-in'
import { measureNow } from '@/utils/layout/measure-now'
import { useLayoutEffect, useRef, useState, type ComponentRef } from 'react'
import { View } from 'react-native'
import { CATEGORY_CARD_ICON_SIZE, styles } from './category-card.styles'

export interface CategoryCardProps {
  name: string
  look: CategoryLook
  /** Spent in this category this month, in rupees. */
  amount: number
  /** The category's share of the month's spending, 0 to 1. */
  share: number
  /** The amount that shows gets `${testID}-amount`, the bar `${testID}-bar`. */
  testID?: string
}

/**
 * One of Home's top categories: its icon, what was spent and its share of the month. An amount too long for the card is
 * short ("₹1.11 Cr"), and shrinks if even that does not fit. TalkBack reads all of it.
 */
export function CategoryCard({ name, look, amount, share, testID }: CategoryCardProps) {
  const spent = formatCurrency(Math.round(amount))
  const short = formatShortCurrency(amount)
  const [room, setRoom] = useState(0)
  const [spentWidth, setSpentWidth] = useState(0)
  const [shortWidth, setShortWidth] = useState(0)
  const roomRef = useRef<ComponentRef<typeof View>>(null)
  const isShort = needsShort(spentWidth, shortWidth, room)

  // Before the first frame is drawn, so the whole amount never shows for a moment first. onLayout follows what changes
  // without a render of this card: the cards beside it, the theme's font.
  useLayoutEffect(() => {
    measureNow(roomRef.current, ({ width }) => setRoom(width))
  })

  return (
    <Surface
      testID={testID}
      accessible
      accessibilityLabel={`${name}, ${spent}, ${Math.round(share * 100)}% of this month`}
      style={styles.card}
    >
      <View style={styles.look}>
        {look.kind === 'letter' ? (
          <Text
            variant='letter'
            weight='semibold'
            style={styles.letter(look.slot)}
          >
            {look.letter}
          </Text>
        ) : (
          <Icon
            icon={look.icon}
            size={CATEGORY_CARD_ICON_SIZE}
            color={(theme) =>
              look.kind === 'neutral' ? theme.categoryNeutral.icon : slotColors(theme, look.slot).icon
            }
          />
        )}
      </View>
      <View
        ref={roomRef}
        testID={testID ? `${testID}-room` : undefined}
        style={styles.amount}
        onLayout={(event) => setRoom(event.nativeEvent.layout.width)}
      >
        {/* The whole amount keeps its place, also while the short one shows: a card starts at the width of what is in
            it, so a card that gave way to the short amount could make room for the whole one again. */}
        <Text
          testID={testID ? `${testID}-${isShort ? 'held' : 'amount'}` : undefined}
          weight='medium'
          tabular
          numberOfLines={1}
          // Too long with no shorter form ("₹38.42 K" is wider), it gets smaller: it is never cut.
          adjustsFontSizeToFit
          importantForAccessibility={isShort ? 'no' : undefined}
          style={isShort && styles.held}
        >
          {spent}
        </Text>
        {isShort ? (
          <Text
            testID={testID ? `${testID}-amount` : undefined}
            weight='medium'
            tabular
            numberOfLines={1}
            adjustsFontSizeToFit
            style={styles.short}
          >
            {short}
          </Text>
        ) : null}
        <WidthRuler
          testID={testID ? `${testID}-ruler` : undefined}
          onWidth={setSpentWidth}
        >
          <Text
            weight='medium'
            tabular
          >
            {spent}
          </Text>
        </WidthRuler>
        <WidthRuler
          testID={testID ? `${testID}-short-ruler` : undefined}
          onWidth={setShortWidth}
        >
          <Text
            weight='medium'
            tabular
          >
            {short}
          </Text>
        </WidthRuler>
      </View>
      <Text
        variant='meta'
        tone='subtle'
        numberOfLines={1}
        style={styles.name}
      >
        {name}
      </Text>
      <ProgressBar
        testID={testID ? `${testID}-bar` : undefined}
        value={share}
        height={2}
        slot={look.kind === 'neutral' ? undefined : look.slot}
        style={styles.bar}
      />
    </Surface>
  )
}
