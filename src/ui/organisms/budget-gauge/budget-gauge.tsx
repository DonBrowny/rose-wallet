import { GAUGE } from '@/theme/expense-tokens'
import {
  daysLeft,
  paceFraction,
  paceGap,
  paceState,
  spentFraction,
  tickLabelVisible,
  type Budget,
  type PaceInput,
  type PaceState,
} from '@/theme/pace'
import { Icon } from '@/ui/atoms/icon/icon'
import { PacePill } from '@/ui/atoms/pace-pill/pace-pill'
import { Text, type TextRef } from '@/ui/atoms/text/text'
import { WidthRuler } from '@/ui/atoms/width-ruler/width-ruler'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { formatShortCurrency } from '@/utils/formatter/format-short-currency'
import { fitsIn, needsShort } from '@/utils/layout/fits-in'
import { measureNow } from '@/utils/layout/measure-now'
import { Pencil } from 'lucide-react-native'
import { useId, useLayoutEffect, useRef, useState, type ComponentRef } from 'react'
import { Pressable, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native'
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg'
import { withUnistyles } from 'react-native-unistyles'
import {
  ARC_LENGTH,
  ARC_PATH,
  EDIT_HIT_SLOP,
  EDIT_ICON_SIZE,
  OVER_DOT_RADIUS,
  TICK_WIDTH,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  amountRoom,
  arcPoint,
  endsPlace,
  fillOffset,
  gaugeColorProps,
  styles,
  tickLabelFits,
  tickLine,
  type Box,
  type GaugeColors,
} from './budget-gauge.styles'

type ViewRef = ComponentRef<typeof View>

export interface BudgetGaugeProps {
  /** Spent so far this month, in rupees. */
  spent: number
  /** The monthly budget. With no budget (null, undefined, 0) the gauge draws nothing: home shows another block. */
  budget: Budget
  /** Day of the month, 1 for the first. */
  day: number
  daysInMonth: number
  /** Makes "of ₹60,000 budget" a link with a pencil, which opens the budget sheet. */
  onEditBudget?: () => void
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * The home meter: what is spent so far against the monthly budget, on a half-circle arc. The tick
 * marks where the month says spending should be; the pill says how far from it spending is. An amount too
 * long for the arc is short ("1.11 Cr"). TalkBack reads the whole gauge as one sentence, with the whole amount.
 */
export function BudgetGauge({ spent, budget, day, daysInMonth, onEditBudget, testID, style }: BudgetGaugeProps) {
  // The "On pace" label is measured before it shows: it is hidden where it would stick out of the gauge.
  const [dial, setDial] = useState({ width: 0, height: 0 })
  const [labelWidth, setLabelWidth] = useState(0)
  // ₹0 and the budget sit under the ends of the arc, unless they would run into the pill there (a
  // narrow screen, a long pill, a large budget): then they drop below the pill. Measured, not guessed,
  // and not shown until measured.
  const [pill, setPill] = useState<Box>({ x: 0, y: 0, width: 0, height: 0 })
  const [endsHeight, setEndsHeight] = useState(0)
  const [startWidth, setStartWidth] = useState(0)
  const [endWidth, setEndWidth] = useState(0)
  // The large amount shows in full when it fits between the two sides of the arc. Neither its line's place nor the
  // width of either form depends on which of the two shows.
  const [amountTop, setAmountTop] = useState(0)
  const [amountWidth, setAmountWidth] = useState(0)
  const [shortWidth, setShortWidth] = useState(0)
  const [rupeeWidth, setRupeeWidth] = useState(0)
  const dialRef = useRef<ViewRef>(null)
  const amountRef = useRef<ViewRef>(null)
  const rupeeRef = useRef<TextRef>(null)
  const tickLabelRef = useRef<ViewRef>(null)
  const pillRef = useRef<ViewRef>(null)
  const endsRef = useRef<ViewRef>(null)
  const startRef = useRef<TextRef>(null)
  const endRef = useRef<TextRef>(null)
  const input = { spent, budget, day, daysInMonth }
  const state = paceState(input)
  const drawn = state !== null && typeof budget === 'number'

  // Measured before the first frame is drawn, so ₹0, the budget and "On pace" show at once in their
  // place instead of being hidden for a frame until onLayout. onLayout then follows later changes.
  useLayoutEffect(() => {
    if (!drawn) return
    measureNow(dialRef.current, ({ width, height }) => setDial({ width, height }))
    measureNow(amountRef.current, ({ y }) => setAmountTop(y))
    measureNow(rupeeRef.current, ({ width }) => setRupeeWidth(width))
    measureNow(tickLabelRef.current, ({ width }) => setLabelWidth(width))
    measureNow(pillRef.current, ({ x, y, width, height }) => setPill({ x, y, width, height }))
    measureNow(endsRef.current, ({ height }) => setEndsHeight(height))
    measureNow(startRef.current, ({ width }) => setStartWidth(width))
    measureNow(endRef.current, ({ width }) => setEndWidth(width))
  }, [drawn])

  if (state === null || typeof budget !== 'number') return null

  const pace = paceLabel(input, state)
  const budgetLabel = `of ${rupees(budget)} budget`
  const isOver = state === 'over'
  const place = endsPlace(dial, pill, { height: endsHeight, startWidth, endWidth })
  const endsBelow = place === 'below'

  const room = amountRoom(dial.width, amountTop, rupeeWidth)
  const shortAmount = formatShortCurrency(spent, false)
  const shownAmount = needsShort(amountWidth, shortWidth, room) ? shortAmount : amount(spent)
  const isTooWide = !fitsIn(amountWidth, room)

  const ends = (
    <View
      ref={endsRef}
      testID={testID ? `${testID}-ends` : undefined}
      style={endsBelow ? styles.endsBelow : styles.ends(place === 'arc')}
      // Not shown yet, so not read either. The gauge's sentence says the budget anyway.
      importantForAccessibility={place === 'unmeasured' ? 'no-hide-descendants' : undefined}
      onLayout={(event) => setEndsHeight(event.nativeEvent.layout.height)}
    >
      <Text
        ref={startRef}
        testID={testID ? `${testID}-ends-start` : undefined}
        variant='label'
        tone='subtle'
        tabular
        onLayout={(event) => setStartWidth(layoutWidth(event))}
      >
        {rupees(0)}
      </Text>
      <Text
        ref={endRef}
        testID={testID ? `${testID}-ends-end` : undefined}
        variant='label'
        tone='subtle'
        tabular
        onLayout={(event) => setEndWidth(layoutWidth(event))}
      >
        {rupees(budget)}
      </Text>
    </View>
  )

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole={onEditBudget ? 'button' : undefined}
      accessibilityLabel={gaugeSentence(input, state)}
      accessibilityHint={onEditBudget ? 'Changes the monthly budget' : undefined}
      // One element for TalkBack: a double tap on it ("activate") does what tapping the budget line does.
      accessibilityActions={onEditBudget ? [{ name: 'activate' }] : undefined}
      onAccessibilityAction={onEditBudget ? () => onEditBudget() : undefined}
      style={[styles.container, style]}
    >
      <View
        ref={dialRef}
        testID={testID ? `${testID}-dial` : undefined}
        style={styles.dial}
        onLayout={(event) => setDial(sizeOf(event))}
      >
        <ThemedDial
          state={state}
          fill={spentFraction(input)}
          pace={paceFraction(input)}
        />
        {state !== 'fresh' && state !== 'over' && tickLabelVisible(paceFraction(input)) ? (
          <View
            ref={tickLabelRef}
            testID={testID ? `${testID}-tick-label` : undefined}
            style={styles.tickLabel(paceFraction(input), tickLabelFits(paceFraction(input), dial.width, labelWidth))}
            onLayout={(event) => setLabelWidth(layoutWidth(event))}
          >
            <Text
              variant='label'
              tone='muted'
              numberOfLines={1}
            >
              On pace
            </Text>
          </View>
        ) : null}
        {endsBelow ? null : ends}
      </View>
      <View style={styles.center}>
        <Text
          variant='label'
          tone='subtle'
        >
          Spent so far
        </Text>
        <View
          ref={amountRef}
          testID={testID ? `${testID}-amount-row` : undefined}
          style={styles.amount}
          onLayout={(event) => setAmountTop(event.nativeEvent.layout.y)}
        >
          <Text
            ref={rupeeRef}
            testID={testID ? `${testID}-rupee` : undefined}
            variant='headingSm'
            tone='subtle'
            onLayout={(event) => setRupeeWidth(layoutWidth(event))}
          >
            ₹
          </Text>
          <Text
            testID={testID ? `${testID}-amount` : undefined}
            variant='amountLg'
            tone={isOver ? 'danger' : 'primary'}
            numberOfLines={isTooWide ? 1 : undefined}
            // The short form, or an amount with no shorter one, gets smaller when it is still too long.
            adjustsFontSizeToFit={isTooWide}
            style={isTooWide && styles.amountWithin(room)}
          >
            {shownAmount}
          </Text>
        </View>
        <WidthRuler
          testID={testID ? `${testID}-amount-ruler` : undefined}
          onWidth={setAmountWidth}
        >
          <Text variant='amountLg'>{amount(spent)}</Text>
        </WidthRuler>
        <WidthRuler
          testID={testID ? `${testID}-short-ruler` : undefined}
          onWidth={setShortWidth}
        >
          <Text variant='amountLg'>{shortAmount}</Text>
        </WidthRuler>
        {onEditBudget ? (
          <Pressable
            testID={testID ? `${testID}-edit` : undefined}
            onPress={onEditBudget}
            // TalkBack stops on the gauge as a whole, which does the same: not on this line as well.
            accessible={false}
            importantForAccessibility='no'
            hitSlop={EDIT_HIT_SLOP}
            style={styles.budget}
          >
            <Text
              variant='caption'
              tone='muted'
            >
              {budgetLabel}
            </Text>
            <Icon
              icon={Pencil}
              testID={testID ? `${testID}-edit-icon` : undefined}
              color='brandLink'
              size={EDIT_ICON_SIZE}
            />
          </Pressable>
        ) : (
          <View style={styles.budget}>
            <Text
              variant='caption'
              tone='muted'
            >
              {budgetLabel}
            </Text>
          </View>
        )}
        <View
          ref={pillRef}
          testID={testID ? `${testID}-pill-frame` : undefined}
          style={styles.pill}
          onLayout={(event) => setPill(event.nativeEvent.layout)}
        >
          <PacePill
            testID={testID ? `${testID}-pill` : undefined}
            state={state}
            label={pace}
          />
        </View>
        {endsBelow ? ends : null}
      </View>
    </View>
  )
}

interface DialProps {
  state: PaceState
  /** How much of the arc is filled, 0 to 1. */
  fill: number
  /** Where the pace tick sits, 0 to 1. */
  pace: number
  /** From the theme (gaugeColorProps). */
  colors: GaugeColors
}

/** The drawing: the track, the fill with its gradient, the pace tick and, over budget, the dot. */
function Dial({ state, fill, pace, colors }: DialProps) {
  // Several gauges can be on one screen (the gallery): each gradient needs an id of its own.
  const gradientId = `gauge-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const isOver = state === 'over'
  const tick = tickLine(pace)
  const end = arcPoint(1)

  return (
    <Svg
      width='100%'
      height='100%'
      viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
    >
      <Defs>
        {/* From the bottom left to the top right of the arc. */}
        <LinearGradient
          id={gradientId}
          x1='0'
          y1='1'
          x2='1'
          y2='0'
        >
          <Stop
            offset='0%'
            stopColor={colors.start}
          />
          <Stop
            offset='55%'
            stopColor={colors.mid}
          />
          <Stop
            offset='100%'
            stopColor={colors.end[state]}
          />
        </LinearGradient>
      </Defs>
      <Path
        testID='gauge-track'
        d={ARC_PATH}
        fill='none'
        stroke={colors.track}
        strokeWidth={GAUGE.strokeWidth}
        strokeLinecap='round'
      />
      {/* Nothing spent draws no fill: a dash of length 0 would still draw its round cap. */}
      {fill > 0 ? (
        <Path
          testID='gauge-fill'
          d={ARC_PATH}
          fill='none'
          stroke={isOver ? colors.end.over : `url(#${gradientId})`}
          strokeWidth={GAUGE.strokeWidth}
          strokeLinecap='round'
          strokeDasharray={[ARC_LENGTH, ARC_LENGTH]}
          strokeDashoffset={isOver ? 0 : fillOffset(fill)}
        />
      ) : null}
      {state === 'fresh' ? null : (
        <Line
          testID='gauge-tick'
          x1={tick.from.x}
          y1={tick.from.y}
          x2={tick.to.x}
          y2={tick.to.y}
          stroke={colors.tick}
          strokeWidth={TICK_WIDTH}
          strokeLinecap='round'
          opacity={GAUGE.tickOpacity}
        />
      )}
      {isOver ? (
        <Circle
          testID='gauge-over-dot'
          cx={end.x}
          cy={end.y}
          r={OVER_DOT_RADIUS}
          fill={colors.end.over}
        />
      ) : null}
    </Svg>
  )
}

// The drawing takes its colours as props: withUnistyles maps them from the theme and repaints on a
// theme change.
const ThemedDial = withUnistyles(Dial, gaugeColorProps)

function layoutWidth(event: LayoutChangeEvent): number {
  return event.nativeEvent.layout.width
}

function sizeOf(event: LayoutChangeEvent): { width: number; height: number } {
  const { width, height } = event.nativeEvent.layout
  return { width, height }
}

/** "₹60,000": whole rupees, Indian grouping. */
function rupees(value: number): string {
  return formatCurrency(Math.round(value))
}

/** "38,420": the large amount, without the rupee sign (drawn smaller beside it). */
function amount(value: number): string {
  return Math.round(value).toLocaleString('en-IN')
}

/**
 * What the pace pill says in each state, in the wording of the screens: "₹5,939 under pace",
 * "On pace for the month", "₹3,581 ahead of pace", "₹4,300 over budget", "Fresh month · 30 days to go".
 */
export function paceLabel(input: PaceInput, state: PaceState): string {
  const gap = Math.abs(paceGap(input) ?? 0)

  switch (state) {
    case 'fresh': {
      // Today counts: "30 days to go" on day 1 of 30, "1 day to go" on the last day.
      const left = daysLeft(input)
      return `Fresh month · ${left} ${left === 1 ? 'day' : 'days'} to go`
    }
    case 'under':
      return `${rupees(gap)} under pace`
    case 'on':
      return 'On pace for the month'
    case 'ahead':
      return `${rupees(gap)} ahead of pace`
    case 'over':
      return `${rupees(input.spent - (input.budget ?? 0))} over budget`
  }
}

/** What TalkBack reads: "Spent ₹38,420 of ₹60,000 budget. ₹3,581 ahead of pace." */
export function gaugeSentence(input: PaceInput, state: PaceState): string {
  const pace = paceLabel(input, state).replace(' · ', ', ')
  return `Spent ${rupees(input.spent)} of ${rupees(input.budget ?? 0)} budget. ${pace}.`
}
