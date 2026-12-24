import { answerMeasure } from '@/test-utils/answer-measure'
import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet, Text } from 'react-native'
import { WidthRuler } from './width-ruler'
import * as stories from './width-ruler.stories'

const { Playground } = composeStories(stories)
const hidden = { includeHiddenElements: true }

describe('WidthRuler', () => {
  it('gives the width on the first render, on each new one, and when the layout changes', async () => {
    const boxes = { ruler: { x: 0, y: 0, width: 94, height: 17 } }
    const stop = answerMeasure(boxes)
    const onWidth = jest.fn()
    const ruler = (text: string) => (
      <WidthRuler
        testID='ruler'
        onWidth={onWidth}
      >
        <Text>{text}</Text>
      </WidthRuler>
    )
    try {
      const { rerender } = await render(ruler('₹1,11,11,111'))
      expect(onWidth).toHaveBeenLastCalledWith(94)

      boxes.ruler.width = 49
      await rerender(ruler('₹4,400'))
      expect(onWidth).toHaveBeenLastCalledWith(49)

      await fireEvent(screen.getByTestId('ruler', hidden), 'layout', { nativeEvent: { layout: { width: 63 } } })
      expect(onWidth).toHaveBeenLastCalledWith(63)
    } finally {
      stop()
    }
  })

  it('is not seen, touched or read, and takes no place', async () => {
    await render(<Playground />)
    const frame = screen.getAllByTestId('ruler', hidden)[0].parent!

    expect(frame.props).toMatchObject({ pointerEvents: 'none', importantForAccessibility: 'no-hide-descendants' })
    expect(StyleSheet.flatten(frame.props.style)).toMatchObject({ position: 'absolute', opacity: 0 })
    expect(talkBackStops(screen.container).map(({ name }) => name)).toEqual([
      'An amount of the gauge',
      '38,420 is 0 dp wide',
      '1,11,11,111 is 0 dp wide',
    ])
  })
})
