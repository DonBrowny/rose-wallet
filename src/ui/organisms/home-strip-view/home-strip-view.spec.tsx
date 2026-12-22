import { STORY_PICKER_CATEGORIES } from '@/gallery/story-categories'
import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { stripSize } from './home-strip-view'
import * as stories from './home-strip-view.stories'

const {
  Playground,
  Full,
  TwoChosen,
  NoneChosen,
  OwnNarrow,
  FewerThanFour,
  NoCategories,
  Saving,
  Loading,
  Failed,
  AddingName,
  AddingCloseMatch,
  Added,
  AddFailed,
} = composeStories(stories)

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

  describe('Add your own', () => {
    it('makes a category from the name typed under the grid', async () => {
      const onCreateCategory = jest.fn().mockResolvedValue(undefined)
      await render(<AddingName onCreateCategory={onCreateCategory} />)

      expect(screen.getByText('Add your own')).toBeTruthy()
      await fireEvent.press(screen.getByRole('button', { name: 'Add category' }))

      expect(onCreateCategory).toHaveBeenCalledWith('Pets')
      expect(screen.getByTestId('home-strip-add-input').props.value).toBe('')
    })

    it('adds one in the Playground story, chosen while there is room, with its line', async () => {
      await render(<Playground />)
      await fireEvent.press(option('Bills'))

      await fireEvent.changeText(screen.getByTestId('home-strip-add-input'), 'Pets')
      await fireEvent.press(screen.getByRole('button', { name: 'Add category' }))

      expect(option('Pets').props.accessibilityState).toMatchObject({ checked: true })
      expect(screen.getByText('Pets added. Change its icon or colour any time in Settings › Categories.')).toBeTruthy()
    })

    it('offers a close match, and "Use" chooses the existing one without making one', async () => {
      const onCreateCategory = jest.fn()
      const onToggle = jest.fn()
      await render(
        <AddingCloseMatch
          selected={[5]}
          onCreateCategory={onCreateCategory}
          onToggle={onToggle}
        />
      )

      await fireEvent.press(screen.getByRole('button', { name: 'Use Groceries' }))

      expect(onToggle).toHaveBeenCalledWith(2)
      expect(onCreateCategory).not.toHaveBeenCalled()
    })

    it('never makes a name that exists in other capitals', async () => {
      const onCreateCategory = jest.fn()
      const onToggle = jest.fn()
      await render(
        <AddingName
          startName='TRANSPORT'
          onCreateCategory={onCreateCategory}
          onToggle={onToggle}
        />
      )

      await fireEvent.press(screen.getByRole('button', { name: 'Add category' }))

      expect(onCreateCategory).not.toHaveBeenCalled()
      expect(onToggle).toHaveBeenCalledWith(3)
    })

    it('cannot add an empty name, and stops at 20 characters', async () => {
      await render(<TwoChosen />)

      expect(screen.getByRole('button', { name: 'Add category' })).toBeDisabled()
      expect(screen.getByTestId('home-strip-add-input').props.maxLength).toBe(20)
    })

    it('says so when the category cannot be made, and keeps the name', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {})
      await render(<AddingName onCreateCategory={jest.fn().mockRejectedValue(new Error('disk full'))} />)

      await fireEvent.press(screen.getByRole('button', { name: 'Add category' }))

      expect(screen.getByText('Rose couldn’t add the category. Try again.')).toBeTruthy()
      expect(screen.getByTestId('home-strip-add-input').props.value).toBe('Pets')
    })

    it('shows the made category chosen, with its line', async () => {
      await render(<Added />)

      expect(option('Pets').props.accessibilityState).toMatchObject({ checked: true })
      expect(screen.getByTestId('home-strip-added')).toBeTruthy()
    })

    it('shows the line for a category that could not be made', async () => {
      await render(<AddFailed />)

      expect(screen.getByTestId('home-strip-add-failed')).toBeTruthy()
      expect(screen.getByTestId('home-strip-add-input').props.value).toBe('Pets')
    })
  })
})
