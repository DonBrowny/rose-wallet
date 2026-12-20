import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { AccessibilityInfo, processColor } from 'react-native'
import * as stories from './home-skeleton.stories'

const { Playground } = composeStories(stories)

describe('HomeSkeleton', () => {
  it('is one busy element, announced once', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
    const { rerender } = await render(<Playground />)
    await rerender(<Playground />)

    expect(screen.getByLabelText('Loading your month').props.accessibilityState).toEqual({ busy: true })
    expect(announce.mock.calls).toEqual([['Loading your month']])
  })

  it('draws the meter in the skeleton colour', async () => {
    await render(<Playground />)
    const arc = screen.getByTestId('home-skeleton-arc', { includeHiddenElements: true })
    expect(arc.props.stroke).toMatchObject({ payload: processColor(light.colors.skeleton) })
  })
})
