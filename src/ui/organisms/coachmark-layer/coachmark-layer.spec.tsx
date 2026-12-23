import { mockActiveTheme } from '@/test-utils/active-theme'
import { answerMeasure } from '@/test-utils/answer-measure'
import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo, BackHandler, StyleSheet } from 'react-native'
import * as stories from './coachmark-layer.stories'

const { UnderCard, OverAddButton, UnderCardNarrow, OverAddButtonNarrow, LittleRoom } = composeStories(stories)

let backListeners: Parameters<typeof BackHandler.addEventListener>[1][] = []
let boxes: Parameters<typeof answerMeasure>[0]
let stopMeasuring: () => void

beforeEach(() => {
  backListeners = []
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, listener) => {
    backListeners.push(listener)
    return { remove: () => (backListeners = backListeners.filter((other) => other !== listener)) }
  })
  // The layer starts 100 down the window, as a story does under the theme bar.
  boxes = {
    coachmark: { x: 0, y: 100, width: 412, height: 640 },
    'coachmark-element': { x: 20, y: 160, width: 372, height: 140 },
  }
  stopMeasuring = answerMeasure(boxes)
})

afterEach(() => {
  stopMeasuring()
  jest.restoreAllMocks()
})

const styleOf = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style)

describe('CoachmarkLayer', () => {
  it('rings the element where it is in the layer, and puts the tip clear of it', async () => {
    await render(<UnderCard />)

    expect(styleOf('coachmark-ring')).toMatchObject({
      left: 14,
      top: 54,
      width: 384,
      height: 152,
      borderWidth: 2,
      borderColor: light.colors.brand,
      borderRadius: light.radius.md + 6,
    })
    // The card ends at 200.
    expect(styleOf('coachmark-tip')).toMatchObject({ top: 214, left: 20, right: 20 })
    expect(styleOf('coachmark-tip').bottom).toBeUndefined()
  })

  it('puts the tip over an element at the foot of the screen', async () => {
    boxes['coachmark-element'] = { x: 332, y: 656, width: 60, height: 60 }
    await render(<OverAddButton />)

    expect(styleOf('coachmark-tip')).toMatchObject({ bottom: 102 })
    expect(screen.getByText('2/2')).toBeTruthy()
  })

  it('puts the tip under the element once its height is known to fit there', async () => {
    boxes['coachmark-element'] = { x: 20, y: 380, width: 372, height: 140 }
    const { rerender } = await render(<UnderCard />)
    // 280 above it, 220 below.
    expect(styleOf('coachmark-tip').bottom).toBe(378)

    boxes['coachmark-tip'] = { x: 20, y: 0, width: 372, height: 160 }
    await rerender(<UnderCard />)
    expect(styleOf('coachmark-tip')).toMatchObject({ top: 434 })
    expect(styleOf('coachmark-tip').bottom).toBeUndefined()
  })

  describe('where the tip fits below by less than a pixel', () => {
    // Android rounds a height to whole pixels by where the view is, so the same tip can be a pixel higher below its
    // element than above it: at 3.5 px a dp, 180.15 above and 180.44 below.
    const heights = { above: 180.15, below: 180.44 }
    /** An element with this much room for a tip below it, and more above. */
    const withRoomBelow = (room: number) => ({ x: 20, y: 100 + 640 - 8 - 14 - room - 140, width: 372, height: 140 })

    function measureBySide({ above, below }: typeof heights) {
      boxes['coachmark-tip'] = ({ bottom }) => ({
        x: 20,
        y: 0,
        width: 372,
        height: bottom === undefined ? below : above,
      })
    }

    beforeEach(() => measureBySide(heights))

    it('settles above, coming from above', async () => {
      boxes['coachmark-element'] = withRoomBelow(180.37)
      await render(<UnderCard />)

      expect(styleOf('coachmark-tip').top).toBeUndefined()
    })

    it('settles above, coming from below', async () => {
      boxes['coachmark-element'] = withRoomBelow(200)
      const { rerender } = await render(<UnderCard />)
      expect(styleOf('coachmark-tip').bottom).toBeUndefined()

      boxes['coachmark-element'] = withRoomBelow(180.37)
      await rerender(<UnderCard />)
      expect(styleOf('coachmark-tip').top).toBeUndefined()
    })

    it('settles too where a pixel is more than a dp', async () => {
      measureBySide({ above: 180, below: 181.34 })
      boxes['coachmark-element'] = withRoomBelow(181)
      await render(<UnderCard />)

      expect(styleOf('coachmark-tip').top).toBeUndefined()
    })
  })

  it('measures a tip with another text anew', async () => {
    boxes['coachmark-element'] = { x: 20, y: 380, width: 372, height: 140 }
    boxes['coachmark-tip'] = { x: 20, y: 0, width: 372, height: 240 }
    const { rerender } = await render(<UnderCard />)
    expect(styleOf('coachmark-tip').top).toBeUndefined()

    boxes['coachmark-tip'] = { x: 20, y: 0, width: 372, height: 120 }
    await rerender(<UnderCard text='Short.' />)
    expect(styleOf('coachmark-tip').bottom).toBeUndefined()
  })

  it('measures an open tip anew when the theme changes: its font can take fewer lines', async () => {
    const theme = mockActiveTheme('light')
    boxes['coachmark-element'] = { x: 20, y: 380, width: 372, height: 140 }
    boxes['coachmark-tip'] = { x: 20, y: 0, width: 372, height: 240 }
    await render(<UnderCard />)
    expect(styleOf('coachmark-tip').top).toBeUndefined()

    boxes['coachmark-tip'] = { x: 20, y: 0, width: 372, height: 120 }
    await theme.change('dark')
    expect(styleOf('coachmark-tip').bottom).toBeUndefined()
  })

  it('draws the ring over the shadow of the tip', async () => {
    await render(<UnderCard />)

    const order = screen.getAllByTestId(/^coachmark-(tip|ring|anchor)$/).map(({ props }) => props.testID)
    expect(order).toEqual(['coachmark-tip', 'coachmark-ring', 'coachmark-anchor'])
  })

  it('calls the element, Next and Skip, and nothing for a tap beside them', async () => {
    const handlers = { onAnchorPress: jest.fn(), onNext: jest.fn(), onSkip: jest.fn() }
    await render(<UnderCard {...handlers} />)

    await fireEvent.press(screen.getByTestId('coachmark'))
    for (const handler of Object.values(handlers)) expect(handler).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByRole('button', { name: 'UPI payment' }))
    expect(handlers.onAnchorPress).toHaveBeenCalledTimes(1)
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }))
    expect(handlers.onNext).toHaveBeenCalledTimes(1)
    await fireEvent.press(screen.getByRole('button', { name: 'Skip' }))
    expect(handlers.onSkip).toHaveBeenCalledTimes(1)
  })

  it("skips on Android's Back", async () => {
    const onSkip = jest.fn()
    await render(<UnderCard onSkip={onSkip} />)

    expect(backListeners.map((listener) => listener({} as never))).toEqual([true])
    expect(onSkip).toHaveBeenCalledTimes(1)
  })

  it('blocks nothing while the element cannot be measured, and shows once it can', async () => {
    boxes['coachmark-element'] = undefined
    await render(<UnderCard />)

    expect(screen.queryByTestId('coachmark-tip')).toBeNull()
    expect(screen.getByTestId('coachmark').props.pointerEvents).toBe('none')
    expect(backListeners).toHaveLength(0)

    boxes['coachmark-element'] = { x: 20, y: 160, width: 372, height: 140 }
    await act(async () => screen.getByTestId('coachmark').props.onLayout())

    expect(screen.getByTestId('coachmark-tip')).toBeTruthy()
    expect(screen.getByTestId('coachmark').props.pointerEvents).toBe('auto')
  })

  it('follows the element when it moves', async () => {
    const { rerender } = await render(<UnderCard />)
    boxes['coachmark-element'] = { x: 20, y: 230, width: 372, height: 140 }
    await rerender(<UnderCard />)

    expect(styleOf('coachmark-ring').top).toBe(124)
    expect(styleOf('coachmark-tip').top).toBe(284)
  })

  it("moves TalkBack's focus to the tip", async () => {
    const send = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockClear()
    await render(<UnderCard />)

    expect(send).toHaveBeenCalledTimes(1)
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        props: expect.objectContaining({ accessibilityLabel: expect.stringMatching(/^Tip 1/) }),
      }),
      'focus'
    )
  })

  it.each([
    ['UnderCardNarrow', UnderCardNarrow],
    ['OverAddButtonNarrow', OverAddButtonNarrow],
    ['LittleRoom', LittleRoom],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.getByTestId('coachmark-tip')).toBeTruthy()
  })
})
