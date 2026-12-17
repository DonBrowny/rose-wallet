import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { CircleAlert, History, RotateCw } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { EmptyState } from './empty-state'
import * as stories from './empty-state.stories'
import { EMPTY_STATE_BUTTON_MIN_WIDTH } from './empty-state.styles'

const { Playground, Empty, ErrorState, TextOnly } = composeStories(stories)

describe('EmptyState', () => {
  it('draws a 56 dp neutral tile, the title as a header in headingMd and the text in body, textMuted', () => {
    render(
      <EmptyState
        testID='state'
        icon={History}
        title='No imports yet'
        text='Statements you import show up here.'
      />
    )

    expect(
      StyleSheet.flatten(screen.getByTestId('state-tile', { includeHiddenElements: true }).props.style)
    ).toMatchObject({
      width: 56,
      backgroundColor: light.colors.surfaceInset,
    })
    const title = screen.getByRole('header', { name: 'No imports yet' })
    expect(StyleSheet.flatten(title.props.style)).toMatchObject({
      fontSize: typography.headingMd.fontSize,
      textAlign: 'center',
    })
    expect(StyleSheet.flatten(screen.getByText('Statements you import show up here.').props.style)).toMatchObject({
      fontSize: typography.body.fontSize,
      color: light.colors.textMuted,
      textAlign: 'center',
    })
  })

  it('has one primary button, at least 200 wide, that calls onAction', () => {
    const onAction = jest.fn()
    render(
      <EmptyState
        testID='state'
        icon={CircleAlert}
        title='Something went wrong'
        actionLabel='Try again'
        actionIcon={RotateCw}
        onAction={onAction}
      />
    )

    const button = screen.getByRole('button', { name: 'Try again' })
    expect(StyleSheet.flatten(button.props.style)).toMatchObject({
      backgroundColor: light.colors.actionPrimaryBg,
      minWidth: EMPTY_STATE_BUTTON_MIN_WIDTH,
    })
    expect(screen.UNSAFE_getByType(RotateCw)).toBeTruthy()

    fireEvent.press(button)

    expect(onAction).toHaveBeenCalledTimes(1)
  })

  it('has no button without onAction', () => {
    render(
      <EmptyState
        icon={History}
        title='No imports yet'
        actionLabel='Import a statement'
      />
    )

    expect(screen.queryByRole('button')).toBeNull()
  })

  it('draws a footnote under the button in mono, textSubtle', () => {
    render(
      <EmptyState
        icon={CircleAlert}
        title='Something went wrong'
        actionLabel='Try again'
        onAction={jest.fn()}
        footnote='Error DB-READ-02'
      />
    )

    expect(StyleSheet.flatten(screen.getByText('Error DB-READ-02').props.style)).toMatchObject({
      fontFamily: light.fonts.mono,
      color: light.colors.textSubtle,
    })
  })

  it.each([
    ['Playground', Playground],
    ['Empty', Empty],
    ['ErrorState', ErrorState],
    ['TextOnly', TextOnly],
  ])('renders the %s story', (_, Story) => {
    render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
