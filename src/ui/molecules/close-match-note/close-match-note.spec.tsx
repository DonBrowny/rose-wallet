import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { CloseMatchNote } from './close-match-note'
import * as stories from './close-match-note.stories'

const { Playground, Names } = composeStories(stories)

describe('CloseMatchNote', () => {
  it('says the category exists and offers it', async () => {
    const onUse = jest.fn()
    await render(
      <CloseMatchNote
        testID='match'
        name='Groceries'
        onUse={onUse}
      />
    )

    expect(screen.getByText('Groceries already exists.')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Use Groceries' }))
    expect(onUse).toHaveBeenCalledTimes(1)
    expect(StyleSheet.flatten(screen.getByTestId('match').props.style).backgroundColor).toBe(light.colors.surfaceInset)
  })

  it('gives the button a touch of at least 44 dp', async () => {
    await render(
      <CloseMatchNote
        testID='match'
        name='Groceries'
        onUse={jest.fn()}
      />
    )

    const button = screen.getByTestId('match-use')
    const { height } = StyleSheet.flatten(button.props.style)
    expect(height + button.props.hitSlop * 2).toBeGreaterThanOrEqual(44)
  })

  it.each([
    ['Playground', Playground],
    ['Names', Names],
  ])('renders the %s story', async (_name, Story) => {
    await render(<Story />)
    expect(screen.getAllByText(/already exists\./).length).toBeGreaterThan(0)
  })
})
