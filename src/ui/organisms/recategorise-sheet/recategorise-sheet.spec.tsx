import { composeStories } from '@storybook/react'
import { act, fireEvent, render, screen, userEvent } from '@testing-library/react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { pastExpensesLine } from './recategorise-sheet'
import * as stories from './recategorise-sheet.stories'

const {
  Playground,
  Open,
  NewSpends,
  FirstFromMerchant,
  AlwaysAsk,
  NoMerchant,
  TwelveCategories,
  Search,
  SearchTyping,
  SearchExactName,
  SearchNothingFound,
  SearchCreated,
  SearchCreateFailed,
  SearchWithoutCreate,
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
  const CHOSEN = { categoryId: 1 }

  it('counts the past expenses, and speaks of new ones only when there are none', () => {
    expect(pastExpensesLine(6, CHOSEN)).toBe('6 past expenses, and new ones as they arrive')
    expect(pastExpensesLine(1, CHOSEN)).toBe('1 past expense, and new ones as they arrive')
    expect(pastExpensesLine(0, CHOSEN)).toBe('New ones as they arrive')
  })

  it('says for a merchant that is learned whether a scan files new ones there, or only starts them there', () => {
    expect(pastExpensesLine(2, 'automatic', 'Groceries')).toBe('2 past expenses, and new ones as they arrive')
    expect(pastExpensesLine(1, 'automatic', 'Groceries')).toBe('1 past expense, and Rose suggests it for new ones')
    expect(pastExpensesLine(0, 'automatic', 'Groceries')).toBe('Rose suggests it for new ones')
    expect(pastExpensesLine(6, 'automatic', 'Other')).toBe('6 past expenses, and Rose suggests it for new ones')
  })

  it('says that Rose still asks about new ones when the user set Always ask', () => {
    expect(pastExpensesLine(3, 'always-ask')).toBe('3 past expenses. Rose still asks about new ones')
    expect(pastExpensesLine(1, 'always-ask')).toBe('1 past expense. Rose still asks about new ones')
  })
})

describe('RecategoriseSheet', () => {
  it('leaves the switch out for a merchant that is always asked about, when it has no other expense to move', async () => {
    await show(<AlwaysAsk />)
    expect(screen.getByRole('switch', { name: /3 past expenses. Rose still asks about new ones/ })).toBeTruthy()
    await screen.unmount()

    await show(<AlwaysAsk pastExpenseCount={0} />)
    expect(screen.queryByRole('switch')).toBeNull()
  })

  it('speaks of new spends for a merchant, also while a new category is named', async () => {
    const onMove = jest.fn()
    await show(<NewSpends onMove={onMove} />)

    expect(screen.getByText('New spends · Swiggy')).toBeTruthy()
    expect(screen.getByText('Always file under')).toBeTruthy()
    expect(screen.getByText('Use')).toBeTruthy()
    expect(moveButton().props.accessibilityState.disabled).toBe(true)

    await fireEvent.press(screen.getByRole('radio', { name: 'Groceries' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Use Groceries' }))
    expect(onMove).toHaveBeenCalledWith(2, false)

    await fireEvent.press(screen.getByTestId('recategorise-new'))
    expect(screen.getByText('Create and use')).toBeTruthy()
  })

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
    expect(screen.getByText('Rose suggests it for new ones')).toBeTruthy()
  })

  it('leaves the switch out for an expense with no merchant', async () => {
    await show(<NoMerchant />)
    expect(screen.queryByRole('switch')).toBeNull()
  })

  it('lays every category out in rows of four, Other and the user’s own included', async () => {
    await show(<TwelveCategories />)
    expect(screen.getAllByRole('radio')).toHaveLength(12)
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

  describe('search, past 12 categories (71)', () => {
    const PET_CARE = {
      id: 14,
      name: 'Pet care',
      look: { kind: 'letter', letter: 'P', slot: 7 },
      expenseCount: 0,
    } as const

    function searchInput() {
      return screen.getByTestId('recategorise-search-input')
    }

    it('keeps the grid with 12 categories', async () => {
      await show(<TwelveCategories />)
      expect(screen.queryByTestId('recategorise-search-input')).toBeNull()
      expect(screen.getByTestId('recategorise-new')).toBeTruthy()
    })

    it('shows the search in place of the grid with 13, the recent ones first and the current one chosen', async () => {
      await show(<Search />)
      expect(searchInput()).toBeTruthy()
      expect(screen.queryByTestId('recategorise-new')).toBeNull()
      expect(screen.queryByTestId('recategorise-option-1')).toBeNull()
      expect(screen.getByText('Recent')).toBeTruthy()
      const radios = screen.getAllByRole('radio')
      expect(radios.map((radio) => radio.props.accessibilityLabel)).toEqual([
        'Other, Built in · 31 expenses',
        'Groceries, Built in · 61 expenses',
        'Food & dining, Built in · 84 expenses',
        'Transport, Built in · 52 expenses',
        'Bills, Built in · 18 expenses',
      ])
      expect(radios[0].props.accessibilityState).toEqual({ checked: true })
      expect(screen.getByText('Move to Other')).toBeTruthy()
    })

    it('offers to create the typed name first, then the close matches, and the button creates and moves', async () => {
      await show(<Search />)
      await fireEvent.changeText(searchInput(), 'Pet care')

      expect(screen.getByText('Create “Pet care”')).toBeTruthy()
      expect(screen.getByText('Close matches')).toBeTruthy()
      expect(screen.getAllByRole('radio').map((radio) => radio.props.accessibilityLabel)).toEqual([
        'Pets, Your category · 1 expense',
        'Personal care, Built in · 12 expenses',
      ])
      expect(screen.getByText('Create and move')).toBeTruthy()
    })

    it('makes the category from Create as ✓ does: chosen, with its line, the sheet still open', async () => {
      const onCreateCategory = jest.fn().mockResolvedValue(PET_CARE)
      const onMove = jest.fn()
      const onClose = jest.fn()
      await show(
        <SearchTyping
          onCreateCategory={onCreateCategory}
          onMove={onMove}
          onClose={onClose}
        />
      )

      await fireEvent.press(screen.getByTestId('recategorise-search-create'))

      expect(onCreateCategory).toHaveBeenCalledWith('Pet care')
      expect(onClose).not.toHaveBeenCalled()
      expect(searchInput().props.value).toBe('')
      expect(
        screen.getByRole('radio', { name: 'Pet care, Your category · 0 expenses' }).props.accessibilityState
      ).toEqual({ checked: true })
      expect(screen.getByTestId('recategorise-added')).toBeTruthy()
      await fireEvent.press(moveButton())
      expect(onMove).toHaveBeenCalledWith(PET_CARE.id, false)
    })

    it('makes the category and moves the expense in one step with "Create and move"', async () => {
      const onCreateCategory = jest.fn().mockResolvedValue(PET_CARE)
      const onMove = jest.fn()
      const onClose = jest.fn()
      await show(
        <SearchTyping
          onCreateCategory={onCreateCategory}
          onMove={onMove}
          onClose={onClose}
        />
      )

      await fireEvent.press(screen.getByTestId('recategorise-create-move'))

      expect(onCreateCategory).toHaveBeenCalledWith('Pet care')
      expect(onMove).toHaveBeenCalledWith(PET_CARE.id, false)
      expect(onClose).toHaveBeenCalled()
    })

    it('moves the merchant’s expenses too when the switch is on', async () => {
      const onMove = jest.fn()
      await show(
        <SearchTyping
          onCreateCategory={jest.fn().mockResolvedValue(PET_CARE)}
          onMove={onMove}
        />
      )

      await fireEvent(screen.getByRole('switch'), 'valueChange', true)
      await fireEvent.press(screen.getByTestId('recategorise-create-move'))

      expect(onMove).toHaveBeenCalledWith(PET_CARE.id, true)
    })

    it('never offers a name a category has as Create, and chooses that one from the list', async () => {
      const onCreateCategory = jest.fn()
      const onMove = jest.fn()
      await show(
        <SearchExactName
          onCreateCategory={onCreateCategory}
          onMove={onMove}
        />
      )

      expect(screen.queryByTestId('recategorise-search-create')).toBeNull()
      expect(screen.queryByText('Create and move')).toBeNull()
      await fireEvent.press(screen.getByTestId('recategorise-search-option-12'))
      expect(searchInput().props.value).toBe('')
      expect(screen.getByText('Recent')).toBeTruthy()
      await fireEvent.press(screen.getByText('Move to Pets'))
      expect(onMove).toHaveBeenCalledWith(12, false)
      expect(onCreateCategory).not.toHaveBeenCalled()
    })

    it('says so when nothing matches and nothing can be made', async () => {
      await show(<SearchNothingFound />)
      expect(screen.getByText('No category matches “Uncategorized”.')).toBeTruthy()
      expect(screen.getByText('Move to Other')).toBeTruthy()
    })

    it('says so when the category cannot be made, and keeps the name', async () => {
      const onCreateCategory = jest.fn().mockRejectedValue(new Error('disk full'))
      jest.spyOn(console, 'warn').mockImplementation(() => {})
      const onMove = jest.fn()
      await show(
        <SearchTyping
          onCreateCategory={onCreateCategory}
          onMove={onMove}
        />
      )

      await fireEvent.press(screen.getByTestId('recategorise-create-move'))

      expect(screen.getByText('Rose couldn’t add the category. Try again.')).toBeTruthy()
      expect(searchInput().props.value).toBe('Pet care')
      expect(onMove).not.toHaveBeenCalled()
    })

    it('drops the failed line once a category is chosen', async () => {
      await show(<SearchCreateFailed />)
      await fireEvent.press(screen.getByTestId('recategorise-search-option-12'))
      expect(screen.queryByTestId('recategorise-create-failed')).toBeNull()
    })

    describe('closed while the category is still being made', () => {
      async function cancelWhileCreating(button: 'recategorise-create-move' | 'recategorise-search-create') {
        let finish = { resolve: (_: typeof PET_CARE) => {}, reject: (_: Error) => {} }
        const making = new Promise<typeof PET_CARE>((resolve, reject) => (finish = { resolve, reject }))
        const onMove = jest.fn()
        const onClose = jest.fn()
        await show(
          <SearchTyping
            onCreateCategory={() => making}
            onMove={onMove}
            onClose={onClose}
          />
        )
        // fireEvent would wait for the handler, which waits for the category.
        await userEvent.press(screen.getByTestId(button))
        await fireEvent.press(screen.getByTestId('recategorise-cancel'))
        return { ...finish, onMove, onClose }
      }

      it('does not move the expense', async () => {
        const { resolve, onMove, onClose } = await cancelWhileCreating('recategorise-create-move')
        await act(async () => resolve(PET_CARE))
        expect(onMove).not.toHaveBeenCalled()
        expect(onClose).toHaveBeenCalledTimes(1)
      })

      it('opens again with the current category chosen, and no line about the new one', async () => {
        const { resolve } = await cancelWhileCreating('recategorise-search-create')
        await act(async () => resolve(PET_CARE))
        expect(screen.queryByTestId('recategorise-added')).toBeNull()
        expect(screen.getByRole('radio', { checked: true }).props.accessibilityLabel).toMatch(/^Other,/)
      })

      it('opens again without the failed line', async () => {
        jest.spyOn(console, 'warn').mockImplementation(() => {})
        const { reject } = await cancelWhileCreating('recategorise-create-move')
        await act(async () => reject(new Error('disk full')))
        expect(screen.queryByTestId('recategorise-create-failed')).toBeNull()
      })

      it('can make a category again at once', async () => {
        await cancelWhileCreating('recategorise-create-move')
        await fireEvent.changeText(searchInput(), 'Dairy')
        expect(screen.getByTestId('recategorise-create-move')).toBeEnabled()
      })
    })

    it('forgets what was typed on Cancel', async () => {
      const onClose = jest.fn()
      await show(<SearchTyping onClose={onClose} />)
      await fireEvent.press(screen.getByTestId('recategorise-cancel'))
      expect(onClose).toHaveBeenCalled()
      expect(searchInput().props.value).toBe('')
    })

    it('clears the name with Clear', async () => {
      await show(<SearchTyping />)
      await fireEvent.press(screen.getByTestId('recategorise-search-clear'))
      expect(searchInput().props.value).toBe('')
      expect(screen.getByText('Recent')).toBeTruthy()
    })

    it('offers nothing to create when the screen cannot make categories', async () => {
      await show(<SearchWithoutCreate />)
      expect(screen.queryByTestId('recategorise-search-create')).toBeNull()
      expect(screen.getByText('Move to Other')).toBeTruthy()
    })

    it('keeps the grid when the twelfth category’s grid makes a thirteenth', async () => {
      const onCreateCategory = jest.fn().mockResolvedValue(DAIRY)
      await show(<TwelveCategories onCreateCategory={onCreateCategory} />)

      await fireEvent.press(screen.getByTestId('recategorise-new'))
      await fireEvent.changeText(screen.getByTestId('recategorise-name-input'), 'Dairy')
      await fireEvent.press(screen.getByTestId('recategorise-name-confirm'))

      expect(screen.queryByTestId('recategorise-search-input')).toBeNull()
      expect(screen.getAllByRole('radio')).toHaveLength(13)
      expect(screen.getByText('Move to Dairy')).toBeTruthy()
    })

    it('shows a category just made first among the recent ones, chosen, with its line', async () => {
      await show(<SearchCreated />)
      const [first] = screen.getAllByRole('radio')
      expect(first.props.accessibilityLabel).toBe('Pet care, Your category · 0 expenses')
      expect(first.props.accessibilityState).toEqual({ checked: true })
      expect(screen.getByTestId('recategorise-added')).toBeTruthy()
    })

    it('shows the failed line in its story', async () => {
      await show(<SearchCreateFailed />)
      expect(screen.getByTestId('recategorise-create-failed')).toBeTruthy()
    })
  })
})
