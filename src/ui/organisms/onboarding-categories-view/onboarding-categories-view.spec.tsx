import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { OnboardingCategoriesView } from './onboarding-categories-view'
import * as stories from './onboarding-categories-view.stories'

const {
  Playground,
  Full,
  TwoChosen,
  NoneChosen,
  OwnNarrow,
  Many,
  Saving,
  Loading,
  Failed,
  NamingCloseMatch,
  NamingNew,
  Added,
} = composeStories(stories)

function chip(name: string) {
  return screen.getByRole('button', { name })
}

function finish() {
  return screen.getByRole('button', { name: 'Start tracking' })
}

describe('OnboardingCategoriesView', () => {
  it('with four chosen, fades the others and says four is the most', async () => {
    await render(<Full />)

    expect(screen.getByTestId('onboarding-count')).toHaveTextContent('4 of 4 selected')
    expect(chip('Food & dining').props.accessibilityState).toEqual({ selected: true, disabled: false })
    expect(chip('Shopping').props.accessibilityState).toEqual({ selected: false, disabled: true })
    expect(StyleSheet.flatten(chip('Shopping').props.style).opacity).toBe(0.45)
    expect(screen.getByText('Four is the maximum. Remove one to swap it out.')).toBeTruthy()
    expect(finish().props.accessibilityState).toMatchObject({ disabled: false })
  })

  it('with fewer chosen, fades nothing and leaves out the line', async () => {
    await render(<TwoChosen />)

    expect(screen.getByTestId('onboarding-count')).toHaveTextContent('2 of 4 selected')
    expect(chip('Shopping').props.accessibilityState).toEqual({ selected: false, disabled: false })
    expect(screen.queryByTestId('onboarding-full-note')).toBeNull()
  })

  it('goes on with none chosen', async () => {
    await render(<NoneChosen />)

    expect(screen.getByTestId('onboarding-count')).toHaveTextContent('0 of 4 selected')
    expect(finish().props.accessibilityState).toMatchObject({ disabled: false })
  })

  it('passes the tapped category’s name, and the buttons’ presses', async () => {
    const props = {
      categories: [{ name: 'Pets', look: { kind: 'letter' as const, letter: 'P', slot: 3 } }],
      selected: [],
      onToggle: jest.fn(),
      onAdd: jest.fn(),
      onBack: jest.fn(),
      onFinish: jest.fn(),
      onRetry: jest.fn(),
    }
    await render(<OnboardingCategoriesView {...props} />)

    await fireEvent.press(chip('Pets'))
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    await fireEvent.press(finish())

    expect(props.onToggle).toHaveBeenCalledWith('Pets')
    expect(props.onBack).toHaveBeenCalledTimes(1)
    expect(props.onFinish).toHaveBeenCalledTimes(1)
  })

  it('draws a category with no icon with its letter, in its colours', async () => {
    await render(<OwnNarrow />)

    expect(screen.getByTestId('onboarding-category-5-tile', { includeHiddenElements: true })).toBeTruthy()
    expect(chip('Pets').props.accessibilityState).toMatchObject({ selected: true })
  })

  it.each([
    ['loading', Loading],
    ['saving', Saving],
    ['failed', Failed],
  ])('turns Start tracking off while %s', async (_, Story) => {
    await render(<Story />)

    expect(finish().props.accessibilityState).toMatchObject({ disabled: true })
  })

  it('shows a problem with Try again when the categories cannot be loaded', async () => {
    const onRetry = jest.fn()
    await render(<Failed onRetry={onRetry} />)

    expect(screen.getByText('Rose couldn’t load your categories. Your expenses are safe on this phone.')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))

    expect(onRetry).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('onboarding-category-list')).toBeNull()
  })

  it('draws the count in textSecondary and the line in brandLink', async () => {
    await render(<Full />)

    expect(StyleSheet.flatten(screen.getByTestId('onboarding-count').props.style).color).toBe(
      light.colors.textSecondary
    )
    expect(StyleSheet.flatten(screen.getByTestId('onboarding-full-note').props.style).color).toBe(
      light.colors.brandLink
    )
  })

  it('toggles in the Playground story', async () => {
    await render(<Playground />)

    await fireEvent.press(chip('Bills'))

    expect(screen.getByTestId('onboarding-count')).toHaveTextContent('3 of 4 selected')
  })

  it('renders the Many story, with every category', async () => {
    await render(<Many />)

    expect(chip('Charity')).toBeTruthy()
  })

  describe('Add your own', () => {
    it('is the last chip, also while four are chosen', async () => {
      await render(<Full />)

      expect(screen.getByRole('button', { name: 'Add your own category' })).toBeEnabled()
    })

    it('names a new category and adds it', async () => {
      const onAdd = jest.fn()
      await render(<TwoChosen onAdd={onAdd} />)

      await fireEvent.press(screen.getByRole('button', { name: 'Add your own category' }))
      await fireEvent.changeText(screen.getByTestId('onboarding-new-category-input'), ' Pets ')
      await fireEvent.press(screen.getByTestId('onboarding-new-category-confirm'))

      expect(onAdd).toHaveBeenCalledWith('Pets')
      expect(screen.queryByTestId('onboarding-new-category-input')).toBeNull()
    })

    it('adds one in the Playground story, chosen while there is room, with its line', async () => {
      await render(<Playground />)
      await fireEvent.press(chip('Bills'))

      await fireEvent.press(screen.getByRole('button', { name: 'Add your own category' }))
      await fireEvent.changeText(screen.getByTestId('onboarding-new-category-input'), 'Pets')
      await fireEvent.press(screen.getByTestId('onboarding-new-category-confirm'))

      expect(chip('Pets')).toBeSelected()
      expect(screen.getByTestId('onboarding-count')).toHaveTextContent('4 of 4 selected')
      expect(screen.getByText('Pets added. Change its icon or colour any time in Settings › Categories.')).toBeTruthy()
    })

    it('offers a close match, and "Use" chooses the one offered without adding', async () => {
      const onAdd = jest.fn()
      const onToggle = jest.fn()
      await render(
        <NamingCloseMatch
          onAdd={onAdd}
          onToggle={onToggle}
        />
      )

      await fireEvent.press(screen.getByRole('button', { name: 'Use Groceries' }))

      expect(onToggle).toHaveBeenCalledWith('Groceries')
      expect(onAdd).not.toHaveBeenCalled()
    })

    it('never adds a name offered in other capitals', async () => {
      const onAdd = jest.fn()
      const onToggle = jest.fn()
      await render(
        <NamingNew
          startNaming='HEALTH'
          onAdd={onAdd}
          onToggle={onToggle}
        />
      )

      await fireEvent.press(screen.getByTestId('onboarding-new-category-confirm'))

      expect(onAdd).not.toHaveBeenCalled()
      // Health is chosen already: it stays so.
      expect(onToggle).not.toHaveBeenCalled()
    })

    it('cannot add an empty name, and stops at 20 characters', async () => {
      await render(<NamingNew startNaming='' />)

      expect(screen.getByRole('button', { name: 'Create category' })).toBeDisabled()
      expect(screen.getByTestId('onboarding-new-category-input').props.maxLength).toBe(20)
    })

    it('shows the added category chosen, with its line', async () => {
      await render(<Added />)

      expect(chip('Pets')).toBeSelected()
      expect(screen.getByTestId('onboarding-category-added')).toBeTruthy()
    })
  })
})
