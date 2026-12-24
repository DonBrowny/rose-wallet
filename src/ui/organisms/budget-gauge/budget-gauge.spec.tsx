import { getAllByHostType, getIcon, queryAllByHostType, queryIcon } from '@/test-utils/host-queries'
import { GAUGE } from '@/theme/expense-tokens'
import { light } from '@/theme/light'
import type { PaceState } from '@/theme/pace'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { Pencil } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { BudgetGauge, gaugeSentence, paceLabel, type BudgetGaugeProps } from './budget-gauge'
import {
  ARC_LENGTH,
  ARC_PATH,
  ENDS_GAP,
  OVER_DOT_RADIUS,
  TICK_WIDTH,
  amountRoom,
  arcPoint,
  endsCollide,
  endsPlace,
  fillOffset,
  styles,
  tickLabelFits,
  tickLine,
} from './budget-gauge.styles'
import * as stories from './budget-gauge.stories'

// Testing Library sees only host elements, and react-native-svg's carry the props in its native form
// (colours as numbers, a gradient's stops folded into one array). Here each SVG element is a host
// element of its own name that keeps the props the gauge gives it.
jest.mock('react-native-svg', () => {
  const { createElement, forwardRef } = jest.requireActual<typeof import('react')>('react')
  const names = ['Svg', 'Circle', 'Defs', 'G', 'Line', 'LinearGradient', 'Path', 'Rect', 'Stop']
  const elements = Object.fromEntries(
    names.map((name) => [name, forwardRef<unknown, object>((props, ref) => createElement(name, { ...props, ref }))])
  )
  return { ...jest.requireActual<object>('react-native-svg'), ...elements, default: elements.Svg, __esModule: true }
})

const {
  Playground,
  States,
  Fresh,
  Under,
  On,
  Ahead,
  Over,
  EditBudget,
  Widths,
  LongPill,
  Tick,
  NoBudget,
  LongAmounts,
  LongAmountsNarrow,
  LongAmountsShrunk,
} = composeStories(stories)

const colors = light.colors

// The months of 21-Hero-states and 25-Home-over: a ₹60,000 budget on day 18 of 31. The fresh month is
// 23-Home-empty's: day 1 of 30.
const MONTHS: Record<PaceState, BudgetGaugeProps> = {
  fresh: { spent: 0, budget: 60000, day: 1, daysInMonth: 30 },
  under: { spent: 28900, budget: 60000, day: 18, daysInMonth: 31 },
  on: { spent: 34900, budget: 60000, day: 18, daysInMonth: 31 },
  ahead: { spent: 42800, budget: 60000, day: 18, daysInMonth: 31 },
  over: { spent: 64300, budget: 60000, day: 18, daysInMonth: 31 },
}

// What each pill says in the designs.
const PILLS: Record<PaceState, string> = {
  fresh: 'Fresh month · 30 days to go',
  under: '₹5,939 under pace',
  on: 'On pace for the month',
  ahead: '₹7,961 ahead of pace',
  over: '₹4,300 over budget',
}

const states = Object.keys(MONTHS) as PaceState[]

async function renderGauge(props: BudgetGaugeProps) {
  return await render(
    <BudgetGauge
      testID='gauge'
      {...props}
    />
  )
}

function svgPart(type: string, testID: string) {
  return queryAllByHostType(type).find((part) => part.props.testID === testID) ?? null
}

function endStopColor() {
  const stops = getAllByHostType('Stop')
  return stops[stops.length - 1].props.stopColor
}

// Jest's View and Text share one mock `measure`, which never answers. With the New Architecture,
// `measure` answers at once in a layout effect: this makes it answer at once with the box given for
// the view's testID, and returns a function that stops it.
const nativeMethods = jest.requireActual('@react-native/jest-preset/jest/MockNativeMethods').default as {
  measure: jest.Mock
}

function answerMeasureAtOnce(boxes: Record<string, { x?: number; y?: number; width: number; height: number }>) {
  nativeMethods.measure.mockImplementation(function (
    this: { props: { testID?: string } },
    callback: (...box: number[]) => void
  ) {
    const box = boxes[this.props.testID ?? '']
    if (box != null) callback(box.x ?? 0, box.y ?? 0, box.width, box.height, 0, 0)
  })
  return () => nativeMethods.measure.mockReset()
}

describe('BudgetGauge', () => {
  it('draws the arc of the design: radius 126 round (150, 150), 395.8 long', () => {
    expect(ARC_PATH).toBe('M24 150 A126 126 0 0 1 276 150')
    expect(ARC_LENGTH).toBeCloseTo(395.8, 0)
  })

  it('draws the whole arc as the track: gaugeTrack, 13 wide with round ends', async () => {
    await renderGauge(MONTHS.under)

    expect(svgPart('Path', 'gauge-track')?.props).toMatchObject({
      d: ARC_PATH,
      stroke: colors.gaugeTrack,
      strokeWidth: GAUGE.strokeWidth,
      strokeLinecap: 'round',
    })
  })

  it.each([
    ['under', 205.2],
    ['on', 165.6],
    ['ahead', 113.5],
  ] as const)('fills %s as far as the spending goes (dash offset %d, as drawn)', async (state, offset) => {
    await renderGauge(MONTHS[state])
    const fill = svgPart('Path', 'gauge-fill')

    expect(fill?.props.strokeDasharray).toEqual([ARC_LENGTH, ARC_LENGTH])
    expect(fill?.props.strokeDashoffset).toBeCloseTo(offset, 0)
    expect(fill?.props.stroke).toMatch(/^url\(#gauge-/)
  })

  it('fills from gaugeStart through gaugeMid at 55 %', async () => {
    await renderGauge(MONTHS.under)
    const stops = getAllByHostType('Stop').map((stop) => [stop.props.offset, stop.props.stopColor])

    expect(stops.slice(0, 2)).toEqual([
      ['0%', colors.gaugeStart],
      ['55%', colors.gaugeMid],
    ])
  })

  it.each([
    ['fresh', 'gaugeEnd'],
    ['under', 'gaugeEnd'],
    ['on', 'gaugeEnd'],
    ['ahead', 'warning'],
  ] as const)('ends the gradient of %s in %s', async (state, token) => {
    await renderGauge({ ...MONTHS[state], spent: Math.max(MONTHS[state].spent, 1000) })

    expect(endStopColor()).toBe(colors[token])
  })

  it('draws nothing of the fill when nothing is spent', async () => {
    await renderGauge(MONTHS.fresh)

    expect(svgPart('Path', 'gauge-fill')).toBeNull()
  })

  it('draws the whole arc in danger over budget, with a dot at its end', async () => {
    await renderGauge(MONTHS.over)
    const end = arcPoint(1)

    expect(svgPart('Path', 'gauge-fill')?.props).toMatchObject({ stroke: colors.danger, strokeDashoffset: 0 })
    expect(svgPart('Circle', 'gauge-over-dot')?.props).toMatchObject({
      cx: end.x,
      cy: end.y,
      r: OVER_DOT_RADIUS,
      fill: colors.danger,
    })
    expect([end.x, end.y]).toEqual([276, 150])
  })

  it.each(['fresh', 'under', 'on', 'ahead'] as const)('draws no dot in %s', async (state) => {
    await renderGauge(MONTHS[state])

    expect(svgPart('Circle', 'gauge-over-dot')).toBeNull()
  })

  it('draws the tick where the month says spending should be, as drawn on day 18 of 31', async () => {
    await renderGauge(MONTHS.under)
    const tick = svgPart('Line', 'gauge-tick')?.props

    expect(tick?.x1).toBeCloseTo(177.8, 1)
    expect(tick?.y1).toBeCloseTo(42.5, 1)
    expect(tick?.x2).toBeCloseTo(185.3, 1)
    expect(tick?.y2).toBeCloseTo(13.5, 1)
    expect(tick).toMatchObject({
      stroke: colors.textPrimary,
      strokeWidth: TICK_WIDTH,
      opacity: GAUGE.tickOpacity,
    })
  })

  it('runs the tick from 15 inside the arc to 15 outside it', () => {
    const { from, to } = tickLine(0.5)

    expect(from).toEqual({ x: expect.closeTo(150), y: expect.closeTo(150 - 111) })
    expect(to).toEqual({ x: expect.closeTo(150), y: expect.closeTo(150 - 141) })
  })

  it('draws no tick in a fresh month', async () => {
    await renderGauge(MONTHS.fresh)

    expect(svgPart('Line', 'gauge-tick')).toBeNull()
    expect(screen.queryByTestId('gauge-tick-label')).toBeNull()
  })

  it.each(['under', 'on', 'ahead'] as const)('labels the tick "On pace" in %s', async (state) => {
    await renderGauge(MONTHS[state])

    expect(screen.getByTestId('gauge-tick-label')).toBeTruthy()
    expect(screen.getByText('On pace', { includeHiddenElements: true })).toBeTruthy()
  })

  it('draws the tick over budget but not its label (25-Home-over)', async () => {
    await renderGauge(MONTHS.over)

    expect(svgPart('Line', 'gauge-tick')).not.toBeNull()
    expect(screen.queryByTestId('gauge-tick-label')).toBeNull()
  })

  it.each([
    [4, true],
    [27, true],
    [28, false],
  ])('on day %d of 31 shows the tick label: %s', async (day, shown) => {
    await renderGauge({ spent: (60000 * day) / 31, budget: 60000, day, daysInMonth: 31 })

    expect(screen.queryByTestId('gauge-tick-label') !== null).toBe(shown)
  })

  // The design draws 9 view-box units (about 11 dp at 372 dp wide) in #75798c, which is only 3.8:1 in Light.
  it('draws the tick label in the label token in textMuted', async () => {
    await renderGauge(MONTHS.under)
    const label = StyleSheet.flatten(screen.getByText('On pace', { includeHiddenElements: true }).props.style)

    expect(label).toMatchObject({ fontSize: typography.label.fontSize, color: colors.textMuted })
  })

  it('sets the tick label above the tick at the top of the arc, and beside it near the ends', async () => {
    async function labelShift(props: BudgetGaugeProps) {
      await renderGauge(props)
      const [x, y] = StyleSheet.flatten(screen.getByTestId('gauge-tick-label').props.style).transform
      await screen.unmount()
      return { x: parseFloat(x.translateX), y: parseFloat(y.translateY) }
    }

    // Day 18 of 31: the label sits above the tick, nearly centred on it.
    const top = await labelShift(MONTHS.under)
    // Day 4 of 31: the label sits to the left of the tick, clear of the arc.
    const side = await labelShift({ spent: 0, budget: 60000, day: 4, daysInMonth: 31 })

    expect(top.y).toBeLessThan(-95)
    expect(top.x).toBeGreaterThan(-40)
    expect(side.x).toBeLessThan(-90)
  })

  // Placed from the left near the right end, the label only had the room left of the edge and was
  // cut to "ON" on the device.
  it('places the tick label from the nearer side of the gauge', async () => {
    async function labelPlace(day: number) {
      await renderGauge({ spent: 0, budget: 60000, day, daysInMonth: 31 })
      const style = StyleSheet.flatten(screen.getByTestId('gauge-tick-label').props.style)
      await screen.unmount()
      return style
    }

    const left = await labelPlace(4)
    const right = await labelPlace(27)

    expect(left.left).toBeDefined()
    expect(left.right).toBeUndefined()
    expect(right.left).toBeUndefined()
    expect(parseFloat(right.right)).toBeLessThan(10)
    // To the right of the tick, clear of the arc.
    expect(parseFloat(right.transform[0].translateX)).toBeGreaterThan(90)
  })

  // On the device a 51 dp label was cut off at day 4 and day 27 of 31 on a 353 dp gauge (393 dp screen).
  it.each([
    [4 / 31, 353, false],
    [5 / 31, 353, false],
    [8 / 31, 353, true],
    [18 / 31, 353, true],
    [24 / 31, 367, true],
    [26 / 31, 353, false],
    [27 / 31, 412, false],
  ])('at %f of the month on a %d dp gauge fits a 51 dp label: %s', (fraction, width, fits) => {
    expect(tickLabelFits(fraction, width, 51)).toBe(fits)
  })

  it('shows the tick label only once it is measured and fits', async () => {
    await renderGauge(MONTHS.under)
    const label = () => StyleSheet.flatten(screen.getByTestId('gauge-tick-label').props.style)

    expect(label().opacity).toBe(0)

    await fireEvent(screen.getByTestId('gauge-dial'), 'layout', {
      nativeEvent: { layout: { width: 353, height: 202 } },
    })
    await fireEvent(screen.getByTestId('gauge-tick-label'), 'layout', {
      nativeEvent: { layout: { width: 51, height: 16 } },
    })

    expect(label().opacity).toBe(1)
  })

  it('shows the tick label on the first render where measure answers at once', async () => {
    const stop = answerMeasureAtOnce({
      'gauge-dial': { width: 353, height: 202 },
      'gauge-tick-label': { width: 51, height: 16 },
    })
    try {
      await renderGauge(MONTHS.under)

      expect(StyleSheet.flatten(screen.getByTestId('gauge-tick-label').props.style).opacity).toBe(1)
    } finally {
      stop()
    }
  })

  it.each(states)('shows the %s pill with the wording of the designs', async (state) => {
    await renderGauge(MONTHS[state])

    expect(screen.getByText(PILLS[state], { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByTestId('gauge-pill')).toBeTruthy()
    expect(paceLabel(MONTHS[state], state)).toBe(PILLS[state])
  })

  // User decision (2026-12-18): today counts, as on 23-Home-empty.
  it('counts the days to go in a fresh month, today included', () => {
    expect(paceLabel({ spent: 0, budget: 60000, day: 1, daysInMonth: 30 }, 'fresh')).toBe('Fresh month · 30 days to go')
    expect(paceLabel({ spent: 0, budget: 60000, day: 3, daysInMonth: 31 }, 'fresh')).toBe('Fresh month · 29 days to go')
  })

  it('says "1 day to go" on the last day, never 0', () => {
    expect(paceLabel({ spent: 0, budget: 60000, day: 28, daysInMonth: 28 }, 'fresh')).toBe('Fresh month · 1 day to go')
  })

  it('shows the amount, the budget and both ends of the arc', async () => {
    await renderGauge(MONTHS.ahead)

    expect(screen.getByText('Spent so far', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByTestId('gauge-amount')).toHaveTextContent('42,800')
    expect(screen.getByText('of ₹60,000 budget', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByText('₹0', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByText('₹60,000', { includeHiddenElements: true })).toBeTruthy()
  })

  it('writes the amount in amountLg, in textPrimary', async () => {
    await renderGauge(MONTHS.ahead)
    const amount = StyleSheet.flatten(screen.getByTestId('gauge-amount').props.style)

    expect(amount).toMatchObject({ fontSize: typography.amountLg.fontSize, color: colors.textPrimary })
  })

  it('writes the amount in dangerText over budget', async () => {
    await renderGauge(MONTHS.over)
    const amount = StyleSheet.flatten(screen.getByTestId('gauge-amount').props.style)

    expect(amount.color).toBe(colors.dangerText)
  })

  it.each(states)('reads %s to TalkBack as one sentence: the amount, the budget and the pace', async (state) => {
    await renderGauge(MONTHS[state])
    const sentence = gaugeSentence(MONTHS[state], state)

    expect(screen.getByLabelText(sentence)).toBeTruthy()
    expect(sentence).toContain('of ₹60,000 budget')
  })

  it('writes the sentence in words TalkBack reads well', () => {
    expect(gaugeSentence(MONTHS.ahead, 'ahead')).toBe('Spent ₹42,800 of ₹60,000 budget. ₹7,961 ahead of pace.')
    expect(gaugeSentence(MONTHS.fresh, 'fresh')).toBe('Spent ₹0 of ₹60,000 budget. Fresh month, 30 days to go.')
  })

  it('is one element for TalkBack', async () => {
    await renderGauge(MONTHS.under)

    expect(screen.getByTestId('gauge').props.accessible).toBe(true)
  })

  describe('a long amount', () => {
    // On a 411 dp screen, with the amount's line 94 below the top of the drawing: 200 dp for the number.
    const boxes = {
      'gauge-dial': { width: 371, height: 213 },
      'gauge-amount-row': { y: 94, width: 160, height: 42 },
      'gauge-rupee': { width: 12, height: 40 },
      'gauge-amount-ruler': { width: 249, height: 42 },
      'gauge-short-ruler': { width: 147, height: 42 },
    }
    let stop: () => void

    beforeEach(() => {
      boxes['gauge-amount-ruler'] = { width: 249, height: 42 }
      boxes['gauge-short-ruler'] = { width: 147, height: 42 }
      stop = answerMeasureAtOnce(boxes)
    })

    afterEach(() => stop())

    const LONG: BudgetGaugeProps = { ...MONTHS.over, spent: 11111111 }
    const shown = () => screen.getByTestId('gauge-amount')

    it('has the room inside the arc at the height of its line, clear of the arc', () => {
      expect(amountRoom(371, 94, 12)).toBeCloseTo(200.1, 0)
      // Narrower on a 360 dp screen, and wider lower down in the arc.
      expect(amountRoom(320, 94, 12)).toBeCloseTo(186.1, 0)
      expect(amountRoom(371, 120, 12)).toBeGreaterThan(amountRoom(371, 94, 12))
      // Large text can push it below the ends of the arc: no wider than between them.
      expect(amountRoom(320, 400, 12)).toBeCloseTo(amountRoom(320, 160, 12), 5)
      expect(amountRoom(0, 0, 0)).toBe(0)
    })

    it('is short from the first frame on where the whole one does not fit', async () => {
      await renderGauge(LONG)

      expect(shown().children).toEqual(['1.11\u00a0Cr'])
      expect(shown().props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true })
      expect(StyleSheet.flatten(shown().props.style).maxWidth).toBeCloseTo(200.1, 0)
    })

    it('is drawn in full, and never smaller, where it fits', async () => {
      boxes['gauge-amount-ruler'] = { width: 184, height: 42 }
      await renderGauge({ ...LONG, spent: 734568 })

      expect(shown().children).toEqual(['7,34,568'])
      expect(shown().props.adjustsFontSizeToFit).toBeFalsy()
    })

    it('stays whole, and gets smaller, when the short form is no narrower', async () => {
      boxes['gauge-amount-ruler'] = { width: 230, height: 84 }
      boxes['gauge-short-ruler'] = { width: 250, height: 84 }
      await renderGauge({ ...LONG, spent: 38420 })

      expect(shown().children).toEqual(['38,420'])
      expect(shown().props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true })
    })

    it('has TalkBack read all of it, and leaves the other figures alone', async () => {
      await renderGauge(LONG)

      expect(screen.getByLabelText('Spent ₹1,11,11,111 of ₹60,000 budget. ₹1,10,51,111 over budget.')).toBeTruthy()
      expect(screen.getByText('₹1,10,51,111 over budget')).toBeTruthy()
    })

    it('follows a change of the font', async () => {
      await renderGauge(LONG)
      const layout = { width: 194, height: 42 }
      boxes['gauge-amount-ruler'] = layout
      await fireEvent(screen.getByTestId('gauge-amount-ruler', { includeHiddenElements: true }), 'layout', {
        nativeEvent: { layout },
      })

      expect(shown().children).toEqual(['1,11,11,111'])
    })

    it('measures again when the amount changes', async () => {
      const { rerender } = await renderGauge(LONG)
      boxes['gauge-amount-ruler'] = { width: 160, height: 42 }
      await rerender(
        <BudgetGauge
          testID='gauge'
          {...MONTHS.over}
        />
      )

      expect(shown().children).toEqual(['64,300'])
    })

    it('renders the stories', async () => {
      await render(<LongAmounts />)
      expect(screen.getByLabelText(/^Spent ₹99,99,999 of/)).toBeTruthy()
      await render(<LongAmountsShrunk />)
      expect(screen.getByLabelText(/^Spent ₹1,23,45,67,890 of/)).toBeTruthy()
      await render(<LongAmountsNarrow />)
      expect(screen.getByLabelText(/^Spent ₹99,99,999 of/)).toBeTruthy()
    })
  })

  it.each([null, undefined, 0])('draws nothing with no budget (%s)', async (budget) => {
    await renderGauge({ spent: 38420, budget, day: 18, daysInMonth: 31 })

    expect(screen.toJSON()).toBeNull()
  })

  it('has no pencil and no button when the budget cannot be changed from it', async () => {
    await renderGauge(MONTHS.under)

    expect(queryIcon(Pencil)).toBeNull()
    expect(screen.queryByTestId('gauge-edit')).toBeNull()
    expect(screen.getByTestId('gauge').props.accessibilityRole).toBeUndefined()
  })

  it('opens the budget sheet from the budget line and from TalkBack', async () => {
    const onEditBudget = jest.fn()
    await renderGauge({ ...MONTHS.under, onEditBudget })

    expect(getIcon(Pencil)).toBeTruthy()
    await fireEvent.press(screen.getByTestId('gauge-edit'))
    await fireEvent(screen.getByTestId('gauge'), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } })

    expect(onEditBudget).toHaveBeenCalledTimes(2)
    expect(screen.getByTestId('gauge').props).toMatchObject({
      accessibilityRole: 'button',
      accessibilityActions: [{ name: 'activate' }],
    })
  })

  // On the device TalkBack also stopped on the budget line alone ("of ₹60,000 budget").
  it('keeps the budget line out of TalkBack, which reads the gauge as one button', async () => {
    await renderGauge({ ...MONTHS.under, onEditBudget: jest.fn() })

    expect(screen.getByTestId('gauge-edit').props).toMatchObject({
      accessible: false,
      importantForAccessibility: 'no',
    })
  })

  // On the device the ends hung below a gauge wider than about 350 dp, where the next block would cover them.
  it('is as high as the drawing or the text inside it, whichever is higher', () => {
    expect(styles.container).toMatchObject({ flexDirection: 'row', alignItems: 'flex-start' })
    expect(styles.dial).toMatchObject({ width: '100%' })
    expect(styles.center).toMatchObject({ width: '100%', marginLeft: '-100%' })
  })

  describe('₹0 and the budget beside the pill', () => {
    // Measured on the Pixel 4a: a 320 dp gauge (360 dp screen) is 183 high; the fresh pill with
    // "Fresh month · 30 days to go" is 201 wide and comes down to y 165; "₹1,20,000" is 57 wide.
    const narrow = { width: 320, height: 183 }
    const freshPill = { x: 59.5, y: 165, width: 201, height: 25 }
    const ends = { height: 13, startWidth: 15, endWidth: 57 }

    it('find the pill in their way on a narrow gauge with a long pill and a six-digit budget', () => {
      expect(endsCollide(narrow, freshPill, ends)).toBe(true)
    })

    it('keep their place with a five-digit budget', () => {
      expect(endsCollide(narrow, freshPill, { ...ends, endWidth: 45 })).toBe(false)
    })

    it('keep their place where the pill is shorter', () => {
      expect(endsCollide(narrow, { ...freshPill, x: 96, width: 128 }, ends)).toBe(false)
    })

    it('keep their place where the pill is above their row (a gauge wider than the text)', () => {
      // 393 dp screen: a 353 dp gauge, 202 high; the pill ends above the row of the ends.
      expect(endsCollide({ width: 353, height: 202 }, { ...freshPill, x: 76, y: 160, height: 25 }, ends)).toBe(false)
      expect(endsCollide({ width: 372, height: 213 }, { ...freshPill, x: 85.5, y: 160 }, ends)).toBe(false)
    })

    it(`keep ${ENDS_GAP} dp from the pill`, () => {
      const endLeft = narrow.width - 2 - ends.endWidth
      const touching = { ...freshPill, x: endLeft - ENDS_GAP - freshPill.width }

      expect(endsCollide(narrow, touching, ends)).toBe(false)
      expect(endsCollide(narrow, { ...touching, x: touching.x + 1 }, ends)).toBe(true)
    })

    it('keep their place until everything is measured', () => {
      expect(endsCollide({ width: 0, height: 0 }, freshPill, ends)).toBe(false)
      expect(endsCollide(narrow, { x: 0, y: 0, width: 0, height: 0 }, ends)).toBe(false)
      expect(endsCollide(narrow, freshPill, { height: 0, startWidth: 0, endWidth: 0 })).toBe(false)
    })

    async function measure(pill: typeof freshPill, budget = '₹1,20,000', endWidth = ends.endWidth) {
      await act(async () => {
        await fireEvent(screen.getByTestId('gauge-dial'), 'layout', {
          nativeEvent: { layout: { x: 0, y: 0, ...narrow } },
        })
        await fireEvent(screen.getByTestId('gauge-pill-frame'), 'layout', { nativeEvent: { layout: pill } })
        await fireEvent(screen.getByTestId('gauge-ends', { includeHiddenElements: true }), 'layout', {
          nativeEvent: { layout: { height: ends.height } },
        })
        await fireEvent(screen.getByText('₹0', { includeHiddenElements: true }), 'layout', {
          nativeEvent: { layout: { width: ends.startWidth } },
        })
        await fireEvent(screen.getByText(budget, { includeHiddenElements: true }), 'layout', {
          nativeEvent: { layout: { width: endWidth } },
        })
      })
    }

    // On the device, ₹0 and the budget were hidden for one frame on every mount (a cold open, a theme
    // switch) until onLayout arrived. Measured in a layout effect, they show at once in their place.
    it.each([
      ['below the pill, where they would run into it', freshPill, false],
      ['under the arc, where the pill is clear of them', { ...freshPill, x: 96, width: 128 }, true],
    ])('show on the first render where measure answers at once: %s', async (_, pill, underArc) => {
      const stop = answerMeasureAtOnce({
        'gauge-dial': narrow,
        'gauge-pill-frame': pill,
        'gauge-ends': { width: narrow.width - 4, height: ends.height },
        'gauge-ends-start': { width: ends.startWidth, height: ends.height },
        'gauge-ends-end': { width: ends.endWidth, height: ends.height },
      })
      try {
        await renderGauge({ spent: 0, budget: 120000, day: 1, daysInMonth: 30 })

        expect(endsUnderArc()).toBe(underArc)
        expect(endsStyle().opacity ?? 1).toBe(1)
        expect(screen.getByTestId('gauge-ends').props.importantForAccessibility).toBeUndefined()
      } finally {
        stop()
      }
    })

    function endsStyle() {
      return StyleSheet.flatten(screen.getByTestId('gauge-ends', { includeHiddenElements: true }).props.style)
    }

    function endsUnderArc() {
      return (
        within(screen.getByTestId('gauge-dial')).queryByTestId('gauge-ends', { includeHiddenElements: true }) !== null
      )
    }

    it('drop below the pill where they would run into it', async () => {
      await renderGauge({ spent: 0, budget: 120000, day: 1, daysInMonth: 30 })

      expect(endsUnderArc()).toBe(true)

      await measure(freshPill)

      // Out of the drawing, into the text column after the pill, across the gauge.
      expect(endsUnderArc()).toBe(false)
      const style = endsStyle()
      expect(style).toMatchObject({ alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between' })
      expect(style.position).toBeUndefined()
      expect(style.opacity).toBeUndefined()
    })

    it('stay under the ends of the arc where the pill is clear of them', async () => {
      await renderGauge({ spent: 0, budget: 120000, day: 1, daysInMonth: 30 })

      await measure({ ...freshPill, y: 140 })

      expect(endsStyle()).toMatchObject({ position: 'absolute', bottom: 2 })
    })

    // Every size starts at 0, so on the first frame the gauge cannot tell whether they collide. On a
    // narrow screen they showed over the pill for a frame and then jumped below it (#138).
    it('are laid out under the arc but not shown before they are measured', async () => {
      await renderGauge({ spent: 0, budget: 120000, day: 1, daysInMonth: 30 })

      expect(endsUnderArc()).toBe(true)
      expect(endsStyle()).toMatchObject({ position: 'absolute', opacity: 0 })
    })

    it('are not read by TalkBack while they are not shown', async () => {
      await renderGauge({ spent: 0, budget: 120000, day: 1, daysInMonth: 30 })

      expect(screen.getByTestId('gauge-ends', { includeHiddenElements: true }).props.importantForAccessibility).toBe(
        'no-hide-descendants'
      )
      expect(screen.queryByText('₹1,20,000')).toBeNull()

      await measure({ ...freshPill, y: 140 })

      expect(screen.getByTestId('gauge-ends').props.importantForAccessibility).toBeUndefined()
      expect(screen.getByText('₹1,20,000')).toBeTruthy()
      // Still one element: the gauge's sentence says the budget.
      expect(screen.getByTestId('gauge').props.accessible).toBe(true)
    })

    it('stay hidden until the drawing, the pill and both labels are all measured', async () => {
      await renderGauge({ spent: 0, budget: 120000, day: 1, daysInMonth: 30 })

      await act(async () => {
        await fireEvent(screen.getByTestId('gauge-dial'), 'layout', {
          nativeEvent: { layout: { x: 0, y: 0, ...narrow } },
        })
        await fireEvent(screen.getByTestId('gauge-pill-frame'), 'layout', {
          nativeEvent: { layout: { ...freshPill, y: 140 } },
        })
        await fireEvent(screen.getByTestId('gauge-ends', { includeHiddenElements: true }), 'layout', {
          nativeEvent: { layout: { height: ends.height } },
        })
        await fireEvent(screen.getByText('₹0', { includeHiddenElements: true }), 'layout', {
          nativeEvent: { layout: { width: ends.startWidth } },
        })
      })

      expect(endsStyle().opacity).toBe(0)

      await fireEvent(screen.getByText('₹1,20,000', { includeHiddenElements: true }), 'layout', {
        nativeEvent: { layout: { width: ends.endWidth } },
      })

      expect(endsStyle().opacity).toBe(1)
    })

    it('show at once in their place below the pill, without a frame under the arc', async () => {
      await renderGauge({ spent: 0, budget: 120000, day: 1, daysInMonth: 30 })

      await measure(freshPill)

      expect(endsUnderArc()).toBe(false)
      expect(endsStyle().opacity).toBeUndefined()
    })

    // A new budget or pill is measured again. Where the labels keep their place, they stay shown the
    // whole time: no frame at opacity 0 between the old sizes and the new ones.
    it('stay shown while they are measured again in the same place', async () => {
      const month = { spent: 0, budget: 60000, day: 1, daysInMonth: 30 }
      await renderGauge(month)
      await measure(freshPill, '₹60,000', 45)
      expect(endsStyle().opacity).toBe(1)

      await screen.rerender(
        <BudgetGauge
          testID='gauge'
          {...month}
          budget={70000}
        />
      )
      expect(endsStyle().opacity).toBe(1)

      const opacities: unknown[] = []
      const events: [string, object][] = [
        ['gauge-dial', { x: 0, y: 0, ...narrow }],
        ['gauge-pill-frame', freshPill],
        ['gauge-ends', { height: ends.height }],
      ]
      for (const [testID, layout] of events) {
        await fireEvent(screen.getByTestId(testID), 'layout', { nativeEvent: { layout } })
        opacities.push(endsStyle().opacity)
      }
      await fireEvent(screen.getByText('₹70,000'), 'layout', { nativeEvent: { layout: { width: 45 } } })
      opacities.push(endsStyle().opacity)

      expect(opacities).toEqual([1, 1, 1, 1])
      expect(endsUnderArc()).toBe(true)
    })

    it('move below the pill when a larger budget runs into it', async () => {
      const month = { spent: 0, budget: 60000, day: 1, daysInMonth: 30 }
      await renderGauge(month)
      await measure(freshPill, '₹60,000', 45)
      expect(endsUnderArc()).toBe(true)

      await screen.rerender(
        <BudgetGauge
          testID='gauge'
          {...month}
          budget={120000}
        />
      )
      await fireEvent(screen.getByText('₹1,20,000'), 'layout', { nativeEvent: { layout: { width: ends.endWidth } } })

      expect(endsUnderArc()).toBe(false)
      expect(endsStyle()).toMatchObject({ alignSelf: 'stretch' })
      expect(endsStyle().opacity).toBeUndefined()
    })

    it('move back under the arc when the pill no longer reaches them', async () => {
      await renderGauge({ spent: 0, budget: 120000, day: 1, daysInMonth: 30 })
      await measure(freshPill)
      expect(endsUnderArc()).toBe(false)

      await fireEvent(screen.getByTestId('gauge-pill-frame'), 'layout', {
        nativeEvent: { layout: { ...freshPill, x: 96, width: 128 } },
      })

      expect(endsUnderArc()).toBe(true)
      expect(endsStyle().opacity).toBe(1)
    })

    it.each([
      ['the drawing', { dial: { width: 0, height: 0 } }],
      ['the pill', { pill: { x: 0, y: 0, width: 0, height: 0 } }],
      ['their row', { ends: { ...ends, height: 0 } }],
      ['₹0', { ends: { ...ends, startWidth: 0 } }],
      ['the budget', { ends: { ...ends, endWidth: 0 } }],
    ])('have no place until %s is measured', (_, missing) => {
      const sizes = { dial: narrow, pill: freshPill, ends, ...missing }

      expect(endsPlace(sizes.dial, sizes.pill, sizes.ends)).toBe('unmeasured')
    })

    it('go below the pill or under the arc once everything is measured', () => {
      expect(endsPlace(narrow, freshPill, ends)).toBe('below')
      expect(endsPlace(narrow, { ...freshPill, y: 140 }, ends)).toBe('arc')
    })
  })

  it('fills a fraction of the arc by pushing the dash back', () => {
    expect(fillOffset(0)).toBeCloseTo(ARC_LENGTH)
    expect(fillOffset(1)).toBe(0)
  })

  it.each([
    ['Playground', Playground],
    ['States', States],
    ['Fresh', Fresh],
    ['Under', Under],
    ['On', On],
    ['Ahead', Ahead],
    ['Over', Over],
    ['EditBudget', EditBudget],
    ['Widths', Widths],
    ['LongPill', LongPill],
    ['Tick', Tick],
    ['NoBudget', NoBudget],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
