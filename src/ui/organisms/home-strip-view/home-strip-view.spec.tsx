import { STORY_PICKER_CATEGORIES } from '@/gallery/story-categories'
import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { stripSize } from './home-strip-view'
import * as stories from './home-strip-view.stories'

const { Playground, Full, TwoChosen, NoneChosen, OwnNarrow, FewerThanFour, NoCategories, Saving, Loading, Failed } =
  composeStories(stories)

function option(name: string) {
  return screen.getByRole('checkbox', { name })
}

function saveButton() {
  return screen.getByRole('button', { name: 'Save' })
}

describe('HomeStripView', () => {
  it('shows every category, the four on the strip chosen and the others dimmed (57)', async () => {
    await render(<Full />)

    expect(screen.getByRole('header', { name: 'Home strip categories' })).toBeTruthy()
    expect(screen.getByText('Pick exactly four for quick access on Home and when you add an expense.')).toBeTruthy()
    expect(screen.getAllByRole('checkbox')).toHaveLength(10)
    expect(option('Food & dining').props.accessibilityState).toEqual({ checked: true })
    expect(option('Bills').props.accessibilityState).toEqual({ checked: true })
    expect(option('Shopping').props.accessibilityState).toEqual({ checked: false, disabled: true })
    expect(option('Learning').props.accessibilityState).toEqual({ checked: false, disabled: true })
  })

  it('says four of four in the positive colours, and how to pick another', async () => {
    await render(<Full />)

    expect(screen.getByText('4 of 4 selected')).toBeTruthy()
    expect(screen.getByText('Remove one to pick another')).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByTestId('home-strip-count').props.style)).toMatchObject({
      borderColor: light.colors.positiveEdge,
      backgroundColor: light.colors.positiveFill,
    })
  })

  it('dims nothing and turns Save off with fewer than four', async () => {
    await render(<TwoChosen />)

    expect(screen.getByText('2 of 4 selected')).toBeTruthy()
    expect(screen.getByText('Pick 2 more')).toBeTruthy()
    expect(option('Shopping').props.accessibilityState).toEqual({ checked: false })
    expect(saveButton().props.accessibilityState).toMatchObject({ disabled: true })
    expect(StyleSheet.flatten(screen.getByTestId('home-strip-count').props.style).borderColor).toBe(
      light.colors.lineStrong
    )
  })

  it('says none are chosen', async () => {
    await render(<NoneChosen />)

    expect(screen.getByText('0 of 4 selected')).toBeTruthy()
    expect(screen.getByText('Pick 4 more')).toBeTruthy()
  })

  it('saves only with exactly four', async () => {
    const onSave = jest.fn()
    await render(<Full onSave={onSave} />)

    await fireEvent.press(saveButton())

    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('chooses and clears a category on a tap, and ignores a dimmed one', async () => {
    const onToggle = jest.fn()
    await render(<Full onToggle={onToggle} />)

    await fireEvent.press(option('Groceries'))
    await fireEvent.press(option('Shopping'))

    expect(onToggle.mock.calls).toEqual([[2]])
  })

  it('lets another be chosen once one is cleared', async () => {
    await render(<Playground />)

    await fireEvent.press(option('Bills'))
    expect(option('Shopping').props.accessibilityState).toEqual({ checked: false })
    await fireEvent.press(option('Shopping'))

    expect(option('Shopping').props.accessibilityState).toEqual({ checked: true })
    expect(option('Bills').props.accessibilityState).toEqual({ checked: false, disabled: true })
    expect(saveButton().props.accessibilityState).toMatchObject({ disabled: false })
  })

  it('cancels and goes back', async () => {
    const onCancel = jest.fn()
    const onBack = jest.fn()
    await render(
      <Full
        onCancel={onCancel}
        onBack={onBack}
      />
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))

    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('shows the user’s own categories and Other', async () => {
    await render(<OwnNarrow />)

    expect(option('Pets').props.accessibilityState).toEqual({ checked: true })
    expect(option('Other').props.accessibilityState).toEqual({ checked: true })
    expect(option('Weekend trips with the whole family and friends from college')).toBeTruthy()
  })

  it('needs every category when there are fewer than four', async () => {
    await render(<FewerThanFour />)

    expect(screen.getByText('1 of 3 selected')).toBeTruthy()
    expect(screen.getByText('Pick exactly three for quick access on Home and when you add an expense.')).toBeTruthy()
    expect(stripSize(STORY_PICKER_CATEGORIES.slice(0, 3))).toBe(3)
    expect(stripSize(STORY_PICKER_CATEGORIES)).toBe(4)
  })

  it('keeps Save off while the categories load', async () => {
    await render(<Loading />)

    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(saveButton().props.accessibilityState).toMatchObject({ disabled: true })
  })

  it('offers Try again when the categories could not be loaded', async () => {
    const onRetry = jest.fn()
    await render(<Failed onRetry={onRetry} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))

    expect(onRetry).toHaveBeenCalledTimes(1)
    expect(saveButton().props.accessibilityState).toMatchObject({ disabled: true })
  })

  it('says there are no categories, with Save off', async () => {
    await render(<NoCategories />)

    expect(screen.getByText('No categories yet')).toBeTruthy()
    expect(screen.queryByText(/selected$/)).toBeNull()
    expect(saveButton().props.accessibilityState).toMatchObject({ disabled: true })
  })

  it('turns Save off while saving', async () => {
    const onSave = jest.fn()
    await render(<Saving onSave={onSave} />)

    expect(saveButton().props.accessibilityState).toMatchObject({ disabled: true })
    await fireEvent.press(saveButton())
    expect(onSave).not.toHaveBeenCalled()
  })
})
