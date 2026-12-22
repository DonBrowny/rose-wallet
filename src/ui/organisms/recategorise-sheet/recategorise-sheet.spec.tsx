import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { pastExpensesLine } from './recategorise-sheet'
import * as stories from './recategorise-sheet.stories'

const {
  Playground,
  Open,
  FirstFromMerchant,
  NoMerchant,
  ManyCategories,
  Uncategorized,
  WithNew,
  Naming,
  NamingEmpty,
  NamingCloseMatch,
  NamingLongName,
  Created,
  CreateFailed,
  WithoutNew,
} = composeStories(stories)

const DAIRY = { id: 50, name: 'Dairy', look: { kind: 'letter', letter: 'D', slot: 2 } } as const

async function show(story: React.ReactElement) {
  await render(story, { wrapper: GestureHandlerRootView })
}

function moveButton() {
  return screen.getByTestId('recategorise-move')
}

describe('pastExpensesLine', () => {
  it('counts the past expenses, and speaks of new ones only when there are none', () => {
    expect(pastExpensesLine(6)).toBe('6 past expenses, and new ones as they arrive')
    expect(pastExpensesLine(1)).toBe('1 past expense, and new ones as they arrive')
    expect(pastExpensesLine(0)).toBe('New ones as they arrive')
  })
})

describe('RecategoriseSheet', () => {
  it('shows the merchant, the grid with the current category chosen, and the switch off', async () => {
    await show(<Open />)

    expect(screen.getByText('Recategorise · SUNRISE DAIRY')).toBeTruthy()
    expect(screen.getByText('Move to a category')).toBeTruthy()
    expect(screen.getAllByRole('radio')).toHaveLength(10)
    expect(screen.getByRole('radio', { name: 'Groceries' }).props.accessibilityState).toEqual({ checked: true })
    expect(screen.getByRole('switch').props.accessibilityState).toMatchObject({ checked: false })
    expect(screen.getByText('6 past expenses, and new ones as they arrive')).toBeTruthy()
    // Nothing to move yet.
    expect(screen.getByText('Move to Groceries')).toBeTruthy()
    expect(moveButton().props.accessibilityState).toMatchObject({ disabled: true })
  })

  it('names the chosen category on the button', async () => {
    await show(<Open />)

    await fireEvent.press(screen.getByRole('radio', { name: 'Transport' }))

    expect(screen.getByText('Move to Transport')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Groceries' }).props.accessibilityState).toEqual({ checked: false })
    expect(moveButton().props.accessibilityState).toMatchObject({ disabled: false })
  })

  it('moves this expense only with the switch off', async () => {
    const onMove = jest.fn()
    const onClose = jest.fn()
    await show(
      <Open
        onMove={onMove}
        onClose={onClose}
      />
    )

    await fireEvent.press(screen.getByRole('radio', { name: 'Health' }))
    await fireEvent.press(moveButton())

    expect(onMove).toHaveBeenCalledWith(6, false)
    expect(onClose).toHaveBeenCalled()
  })

  it('moves the merchant’s expenses too with the switch on, even to the current category', async () => {
    const onMove = jest.fn()
    await show(<Open onMove={onMove} />)

    await fireEvent.press(screen.getByRole('switch'))
    expect(moveButton().props.accessibilityState).toMatchObject({ disabled: false })
    await fireEvent.press(moveButton())

    expect(onMove).toHaveBeenCalledWith(2, true)
  })

  it('forgets the choice and the switch on Cancel', async () => {
    await show(<Playground />)
    await fireEvent.press(screen.getByText('Recategorise'))
    await fireEvent.press(screen.getByRole('radio', { name: 'Bills' }))
    await fireEvent.press(screen.getByRole('switch'))
    await fireEvent.press(screen.getByTestId('recategorise-cancel'))

    await fireEvent.press(screen.getByText('Recategorise'))

    expect(screen.getByText('Move to Groceries')).toBeTruthy()
    expect(screen.getByRole('switch').props.accessibilityState).toMatchObject({ checked: false })
    expect(screen.getByText('Nothing moved yet')).toBeTruthy()
  })

  it('starts from the new category after a move', async () => {
    await show(<Playground />)
    await fireEvent.press(screen.getByText('Recategorise'))
    await fireEvent.press(screen.getByRole('radio', { name: 'Bills' }))
    await fireEvent.press(screen.getByRole('switch'))
    await fireEvent.press(moveButton())

    expect(screen.getByText('Moved to 4, with the merchant')).toBeTruthy()
    await fireEvent.press(screen.getByText('Recategorise'))
    expect(screen.getByRole('radio', { name: 'Bills' }).props.accessibilityState).toEqual({ checked: true })
  })

  it('shows the switch for a merchant with no other expense', async () => {
    await show(<FirstFromMerchant />)
    expect(screen.getByText('New ones as they arrive')).toBeTruthy()
  })

  it('leaves the switch out for an expense with no merchant', async () => {
    await show(<NoMerchant />)
    expect(screen.queryByRole('switch')).toBeNull()
  })

  it('lays every category out in rows of four, Other and the user’s own included', async () => {
    await show(<ManyCategories />)
    expect(screen.getAllByRole('radio')).toHaveLength(13)
    expect(screen.getByRole('radio', { name: 'Other' }).props.accessibilityState).toEqual({ checked: true })
    expect(screen.getByText('Pets')).toBeTruthy()
  })

  it('waits for a choice when the expense has no category', async () => {
    await show(<Uncategorized />)
    expect(screen.getByText('Move')).toBeTruthy()
    expect(moveButton().props.accessibilityState).toMatchObject({ disabled: true })
    await fireEvent.press(screen.getByRole('radio', { name: 'Gifts' }))
    expect(screen.getByText('Move to Gifts')).toBeTruthy()
  })

  describe('+ New', () => {
    it('is the last cell of the grid, after the user’s own', async () => {
      await show(<WithNew />)

      expect(screen.getByRole('button', { name: 'New category' })).toBeTruthy()
      expect(screen.getAllByRole('radio')).toHaveLength(11)
    })

    it('is left out when the screen cannot make categories', async () => {
      await show(<WithoutNew />)
      expect(screen.queryByRole('button', { name: 'New category' })).toBeNull()
    })

    it('opens the field under the first row, with "Create and move"', async () => {
      await show(<Open />)

      await fireEvent.press(screen.getByRole('button', { name: 'New category' }))

      expect(screen.getAllByRole('radio')).toHaveLength(4)
      expect(screen.getByTestId('recategorise-name-input')).toBeTruthy()
      expect(screen.getByTestId('recategorise-create-move').props.accessibilityState).toMatchObject({
        disabled: true,
      })
    })

    it('makes the category on ✓, chooses it, and says it was added', async () => {
      const onCreateCategory = jest.fn().mockResolvedValue(DAIRY)
      const onMove = jest.fn()
      await show(
        <Naming
          onCreateCategory={onCreateCategory}
          onMove={onMove}
        />
      )

      await fireEvent.press(screen.getByTestId('recategorise-name-confirm'))

      expect(onCreateCategory).toHaveBeenCalledWith('Dairy')
      expect(screen.getByRole('radio', { name: 'Dairy' }).props.accessibilityState).toEqual({ checked: true })
      expect(screen.getByText('Dairy added. Change its icon or colour any time in Settings › Categories.')).toBeTruthy()
      await fireEvent.press(moveButton())
      expect(onMove).toHaveBeenCalledWith(DAIRY.id, false)
    })

    it('makes the category and moves the expense in one step with "Create and move"', async () => {
      const onCreateCategory = jest.fn().mockResolvedValue(DAIRY)
      const onMove = jest.fn()
      const onClose = jest.fn()
      await show(
        <Naming
          onCreateCategory={onCreateCategory}
          onMove={onMove}
          onClose={onClose}
        />
      )

      expect(screen.getByTestId('recategorise-name-preview')).toBeTruthy()
      await fireEvent.press(screen.getByTestId('recategorise-create-move'))

      expect(onCreateCategory).toHaveBeenCalledWith('Dairy')
      expect(onMove).toHaveBeenCalledWith(DAIRY.id, false)
      expect(onClose).toHaveBeenCalled()
    })

    it('moves to the existing category for its name in other capitals, and makes none', async () => {
      const onCreateCategory = jest.fn()
      const onMove = jest.fn()
      await show(
        <Naming
          startNaming='GROCERIES'
          onCreateCategory={onCreateCategory}
          onMove={onMove}
        />
      )

      await fireEvent.press(screen.getByTestId('recategorise-create-move'))

      expect(onCreateCategory).not.toHaveBeenCalled()
      expect(onMove).toHaveBeenCalledWith(2, false)
    })

    it('offers a close match first, and "Use" chooses it', async () => {
      const onCreateCategory = jest.fn()
      await show(<NamingCloseMatch onCreateCategory={onCreateCategory} />)

      expect(screen.getByText('Groceries already exists.')).toBeTruthy()
      await fireEvent.press(screen.getByRole('button', { name: 'Use Groceries' }))

      expect(onCreateCategory).not.toHaveBeenCalled()
      expect(screen.getByRole('radio', { name: 'Groceries' }).props.accessibilityState).toEqual({ checked: true })
      expect(screen.queryByTestId('recategorise-name-input')).toBeNull()
    })

    it('shows the made category chosen, with its line, and Move names it', async () => {
      await show(<Created />)

      expect(screen.getByRole('radio', { name: 'Pets' }).props.accessibilityState).toEqual({ checked: true })
      expect(screen.getByTestId('recategorise-added')).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Move to Pets' })).toBeTruthy()
    })

    it('says so when the category could not be made', async () => {
      await show(<CreateFailed />)

      expect(screen.getByText('Rose couldn’t add the category. Try again.')).toBeTruthy()
      expect(screen.getByTestId('recategorise-name-input')).toBeTruthy()
    })

    it('cannot make an empty name, and holds 20 characters', async () => {
      await show(<NamingEmpty />)
      expect(screen.queryByTestId('recategorise-name-preview')).toBeNull()
      expect(screen.getByTestId('recategorise-create-move').props.accessibilityState).toMatchObject({
        disabled: true,
      })
      expect(screen.getByTestId('recategorise-name-input').props.maxLength).toBe(20)

      await show(<NamingLongName />)
      expect(screen.getByText('20/20')).toBeTruthy()
    })

    it('ends naming when a category of the first row is chosen', async () => {
      await show(<Naming />)

      await fireEvent.press(screen.getByRole('radio', { name: 'Transport' }))

      expect(screen.queryByTestId('recategorise-name-input')).toBeNull()
      expect(screen.getByText('Move to Transport')).toBeTruthy()
    })

    it('says so when the category cannot be made, and keeps the name', async () => {
      const onCreateCategory = jest.fn().mockRejectedValue(new Error('disk full'))
      jest.spyOn(console, 'warn').mockImplementation(() => {})
      const onMove = jest.fn()
      await show(
        <Naming
          onCreateCategory={onCreateCategory}
          onMove={onMove}
        />
      )

      await fireEvent.press(screen.getByTestId('recategorise-create-move'))

      expect(screen.getByText('Rose couldn’t add the category. Try again.')).toBeTruthy()
      expect(screen.getByTestId('recategorise-name-input').props.value).toBe('Dairy')
      expect(onMove).not.toHaveBeenCalled()
    })
  })
})
