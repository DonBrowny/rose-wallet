import { STORY_ENTRY_CATEGORIES } from '@/gallery/story-categories'
import { getIcon } from '@/test-utils/host-queries'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { X } from 'lucide-react-native'
import { ManualEntryView, type ManualEntryViewProps } from './manual-entry-view'
import * as stories from './manual-entry-view.stories'

const { Playground, Empty, Filled, LargeAmount, LongNames, Narrow, NoCategories, Naming, Saving, SaveFailed } =
  composeStories(stories)

const saveButton = () => screen.getByRole('button', { name: 'Save expense' })

async function renderView(props: Partial<ManualEntryViewProps> = {}) {
  const handlers = {
    onAmountKey: jest.fn(),
    onSelectCategory: jest.fn(),
    onChangeName: jest.fn(),
    onBack: jest.fn(),
    onSave: jest.fn(),
  }
  await render(
    <ManualEntryView
      amount='480.5'
      categories={STORY_ENTRY_CATEGORIES}
      categoryId={1}
      name=''
      {...handlers}
      {...props}
    />
  )
  return handlers
}

describe('ManualEntryView', () => {
  it('asks for an amount, and keeps Save off, until there is one', async () => {
    const { onSave } = await renderView({ amount: '' })

    expect(screen.getByLabelText('Amount, ₹0')).toBeTruthy()
    expect(screen.getByText('Enter an amount')).toBeTruthy()
    expect(saveButton()).toBeDisabled()
    await fireEvent.press(saveButton())
    expect(onSave).not.toHaveBeenCalled()
  })

  it.each(['0.', '0.0'])('counts %s as no amount', async (amount) => {
    await renderView({ amount })

    expect(screen.getByText('Enter an amount')).toBeTruthy()
    expect(saveButton()).toBeDisabled()
  })

  it('shows the amount as it is typed, and turns Save on', async () => {
    const { onSave } = await renderView({ amount: '123456.' })

    expect(screen.getByLabelText('Amount, ₹1,23,456.')).toBeTruthy()
    expect(screen.queryByText('Enter an amount')).toBeNull()
    await fireEvent.press(saveButton())
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('turns Save off while it saves', async () => {
    await renderView({ isSaving: true })
    expect(saveButton()).toBeDisabled()
  })

  it('passes on the keys, the category, the name and Back', async () => {
    const { onAmountKey, onSelectCategory, onChangeName, onBack } = await renderView()

    await fireEvent.press(screen.getByRole('button', { name: '7' }))
    expect(onAmountKey).toHaveBeenCalledWith('7')
    expect(screen.getByRole('button', { name: 'Food & dining' })).toBeSelected()
    await fireEvent.press(screen.getByRole('button', { name: 'Bills' }))
    expect(onSelectCategory).toHaveBeenCalledWith(4)
    await fireEvent.changeText(screen.getByLabelText('What was it?'), 'Chai')
    expect(onChangeName).toHaveBeenCalledWith('Chai')
    expect(getIcon(X)).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('leaves the category out when there is none to pick, and can still save', async () => {
    await renderView({ categories: [], categoryId: null })

    expect(screen.queryByText('Category')).toBeNull()
    expect(saveButton()).toBeEnabled()
  })

  it("gives the keypad's place to the phone's keyboard", async () => {
    await renderView({ isKeyboardShown: true })

    expect(screen.queryByTestId('keypad')).toBeNull()
    expect(saveButton()).toBeEnabled()
  })

  it('takes an amount, a category and a name in the story', async () => {
    await render(<Playground />)

    for (const key of ['1', '2', '0', 'Decimal point', '5'])
      await fireEvent.press(screen.getByRole('button', { name: key }))
    await fireEvent.press(screen.getByRole('button', { name: 'Groceries' }))
    await fireEvent.changeText(screen.getByLabelText('What was it?'), 'Milk')

    expect(screen.getByLabelText('Amount, ₹120.5')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Groceries' })).toBeSelected()
    expect(screen.getByDisplayValue('Milk')).toBeTruthy()
  })

  it.each([
    ['Empty', Empty, '₹0'],
    ['Filled', Filled, '₹480.50'],
    ['LargeAmount', LargeAmount, '₹9,99,99,999.99'],
    ['LongNames', LongNames, '₹1,250'],
    ['Narrow', Narrow, '₹9,99,99,999.99'],
    ['NoCategories', NoCategories, '₹480'],
    ['Naming', Naming, '₹480'],
    ['Saving', Saving, '₹480'],
    ['SaveFailed', SaveFailed, '₹480'],
  ])('renders the %s story', async (_, Story, amount) => {
    await render(<Story />)
    expect(screen.getByLabelText(`Amount, ${amount}`)).toBeTruthy()
  })
})
