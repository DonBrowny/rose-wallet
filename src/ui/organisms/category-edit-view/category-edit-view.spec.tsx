import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { CategoryEditView, deleteMessage } from './category-edit-view'
import * as stories from './category-edit-view.stories'

const {
  Playground,
  Yours,
  YoursEnd,
  Letter,
  BuiltIn,
  BuiltInEnd,
  New,
  NameTaken,
  NameReserved,
  Busy,
  ConfirmDelete,
  LongNarrow,
  Loading,
  Failed,
  Missing,
} = composeStories(stories)

function save() {
  return screen.getByRole('button', { name: 'Save' })
}

function nameInput() {
  return screen.getByLabelText('Name')
}

describe('CategoryEditView', () => {
  it('shows the category as 73 draws it: preview with count and total, name, icon and colour', async () => {
    await render(<Yours />)

    expect(screen.getByText('Edit category')).toBeTruthy()
    expect(screen.getByText('1 expense · ₹1,240')).toBeTruthy()
    expect(nameInput().props.value).toBe('Pets')
    expect(screen.getByRole('radio', { name: 'Paw print' }).props.accessibilityState).toEqual({ checked: true })
    expect(screen.getByRole('radio', { name: 'Colour 7' }).props.accessibilityState).toEqual({ checked: true })
    expect(save().props.accessibilityState).toMatchObject({ disabled: false })
  })

  it('saves the new name, icon and colour', async () => {
    const onSave = jest.fn()
    await render(<Yours onSave={onSave} />)

    await fireEvent.changeText(nameInput(), '  Animals ')
    await fireEvent.press(screen.getByRole('radio', { name: 'Letter' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Colour 2' }))
    await fireEvent.press(save())

    expect(onSave).toHaveBeenCalledWith({ name: 'Animals', icon: null, colorSlot: 1 })
  })

  it('previews the choice: the letter of the name typed on the colour picked', async () => {
    await render(<Letter />)

    const letter = () => screen.getByTestId('category-edit-preview-tile-letter', { includeHiddenElements: true })
    expect(letter()).toHaveTextContent('P')
    await fireEvent.changeText(nameInput(), 'Animals')
    expect(letter()).toHaveTextContent('A')
    // The name, and the chip that shows how it looks in a picker.
    expect(screen.getAllByText('Animals', { includeHiddenElements: true })).toHaveLength(2)
  })

  it('refuses a name another category has in other capitals, and an empty one', async () => {
    const onSave = jest.fn()
    await render(<NameTaken onSave={onSave} />)

    expect(screen.getByText('Groceries already exists.')).toBeTruthy()
    expect(save().props.accessibilityState).toMatchObject({ disabled: true })
    await fireEvent.changeText(nameInput(), '   ')
    expect(save().props.accessibilityState).toMatchObject({ disabled: true })
    await fireEvent.press(save())
    expect(onSave).not.toHaveBeenCalled()
  })

  it('keeps a built-in category’s name and offers its own icon, with no Delete', async () => {
    const onSave = jest.fn()
    await render(<BuiltIn onSave={onSave} />)

    expect(nameInput().props.editable).toBe(false)
    expect(screen.getByText('Built-in categories keep their name and can’t be deleted.')).toBeTruthy()
    expect(screen.getAllByRole('radio')[1].props.accessibilityLabel).toBe('Fork and knife')
    expect(screen.queryByRole('button', { name: 'Delete category' })).toBeNull()

    await fireEvent.press(screen.getByRole('radio', { name: 'Pizza' }))
    await fireEvent.press(save())
    expect(onSave).toHaveBeenCalledWith({ name: 'Food & dining', icon: 'pizza', colorSlot: 0 })
  })

  it('has no Delete at the end of a built-in category’s form', async () => {
    await render(<BuiltInEnd />)

    expect(screen.queryByText('Its expenses move to Other. Built-in categories can’t be deleted.')).toBeNull()
  })

  it('asks before deleting, and deletes only on Delete', async () => {
    const onDelete = jest.fn()
    await render(<YoursEnd onDelete={onDelete} />)

    expect(screen.getByText('Its expenses move to Other. Built-in categories can’t be deleted.')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Delete category' }))
    expect(screen.getByText('Delete Pets?')).toBeTruthy()
    expect(screen.getByText('Its 1 expense moves to Other. Your totals stay the same.')).toBeTruthy()
    expect(onDelete).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }))
    expect(onDelete).toHaveBeenCalledTimes(1)
  })

  it('closes the dialog on Cancel without deleting', async () => {
    const onDelete = jest.fn()
    await render(<ConfirmDelete onDelete={onDelete} />)

    expect(
      screen.getByText('Its 12 expenses move to Other. Your totals stay the same. It also leaves the Home strip.')
    ).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('Delete Pets?')).toBeNull()
    expect(onDelete).not.toHaveBeenCalled()
  })

  it('starts a new one empty: titled New category, Save off until a name, no Delete', async () => {
    const onSave = jest.fn()
    await render(<New onSave={onSave} />)

    // The bar, the preview's name and its chip.
    expect(screen.getAllByText('New category', { includeHiddenElements: true })).toHaveLength(3)
    expect(screen.getByText('No expenses yet')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Delete category' })).toBeNull()
    expect(save().props.accessibilityState).toMatchObject({ disabled: true })

    await fireEvent.changeText(nameInput(), 'Dairy ')
    expect(screen.getByText('Dairy already exists.')).toBeTruthy()
    await fireEvent.changeText(nameInput(), 'Coffee')
    await fireEvent.press(screen.getByRole('radio', { name: 'Coffee' }))
    await fireEvent.press(save())
    expect(onSave).toHaveBeenCalledWith({ name: 'Coffee', icon: 'coffee', colorSlot: 3 })
  })

  it('turns Save and Delete off while busy', async () => {
    const onSave = jest.fn()
    await render(<Busy onSave={onSave} />)

    expect(save().props.accessibilityState).toMatchObject({ disabled: true })
    await fireEvent.press(save())
    expect(onSave).not.toHaveBeenCalled()
  })

  it('keeps a name made before the limit whole, and saves a new colour under it', async () => {
    const onSave = jest.fn()
    await render(<LongNarrow onSave={onSave} />)

    expect(screen.getByText('1,23,456 expenses · ₹9,87,65,432.5')).toBeTruthy()
    expect(nameInput().props.value).toBe('Weekend trips with family')
    expect(nameInput().props.maxLength).toBe(25)
    await fireEvent.press(screen.getByRole('radio', { name: 'Colour 1' }))
    await fireEvent.press(save())
    expect(onSave).toHaveBeenCalledWith({ name: 'Weekend trips with family', icon: 'plane', colorSlot: 0 })
  })

  it('says why Save is off while a name made before the limit is still too long', async () => {
    await render(<LongNarrow />)

    await fireEvent.changeText(nameInput(), 'Weekend trips with fam')
    expect(screen.getByText('Up to 20 characters.')).toBeTruthy()
    expect(save().props.accessibilityState).toMatchObject({ disabled: true })
  })

  it('limits a name to 20 characters', async () => {
    await render(<Yours />)

    expect(nameInput().props.maxLength).toBe(20)
  })

  it('saves a category whose name another shares, without renaming it', async () => {
    const onSave = jest.fn()
    await render(
      <Yours
        otherNames={['PETS']}
        onSave={onSave}
      />
    )

    expect(screen.queryByText('PETS already exists.')).toBeNull()
    await fireEvent.press(save())
    expect(onSave).toHaveBeenCalledWith({ name: 'Pets', icon: 'paw-print', colorSlot: 6 })
  })

  it('refuses Other and Uncategorized, which Rose keeps', async () => {
    await render(<NameReserved />)

    expect(screen.getByText('Rose keeps this name for expenses with no category of their own.')).toBeTruthy()
    expect(save().props.accessibilityState).toMatchObject({ disabled: true })
  })

  it('shows nothing while loading, and the error and gone states', async () => {
    await render(<Loading />)
    expect(screen.queryByTestId('category-edit-form')).toBeNull()

    const onRetry = jest.fn()
    await render(<Failed onRetry={onRetry} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)

    const onBack = jest.fn()
    await render(<Missing onBack={onBack} />)
    expect(screen.getByText('This category is gone')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Back to categories' }))
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('goes back from the bar', async () => {
    const onBack = jest.fn()
    await render(<Playground onBack={onBack} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('shows an unknown stored icon as the letter', async () => {
    await render(
      <CategoryEditView
        category={{ name: 'Pets', icon: 'rocket', colorSlot: 1, kind: 'yours', count: 0, total: 0, onStrip: false }}
        otherNames={[]}
        onSave={jest.fn()}
        onDelete={jest.fn()}
        onBack={jest.fn()}
        onRetry={jest.fn()}
      />
    )

    expect(screen.getByRole('radio', { name: 'Letter' }).props.accessibilityState).toEqual({ checked: true })
  })
})

describe('deleteMessage', () => {
  it('says where the expenses go and that the Home strip loses it', () => {
    expect(deleteMessage({ count: 0, onStrip: false })).toBe('It has no expenses.')
    expect(deleteMessage({ count: 1500, onStrip: false })).toBe(
      'Its 1,500 expenses move to Other. Your totals stay the same.'
    )
    expect(deleteMessage({ count: 0, onStrip: true })).toBe('It has no expenses. It also leaves the Home strip.')
  })

  it('says what happens to the merchants always filed under it', () => {
    expect(deleteMessage({ count: 0, onStrip: false, merchantCount: 1 })).toBe(
      'It has no expenses. The merchant you always file under it goes back to Automatic.'
    )
    expect(deleteMessage({ count: 1, onStrip: true, merchantCount: 3 })).toBe(
      'Its 1 expense moves to Other. Your totals stay the same. The 3 merchants you always file under it go back to Automatic. It also leaves the Home strip.'
    )
  })
})
