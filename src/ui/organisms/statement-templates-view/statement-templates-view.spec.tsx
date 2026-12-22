import { HDFC_COPY, templateList, TEMPLATES, UNION_TEMPLATE } from '@/gallery/sample-imports'
import type { UserStatementTemplate } from '@/services/statement-import/statement-templates'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen, within } from '@testing-library/react-native'
import { deleteTemplateMessage } from './statement-templates-view'
import * as stories from './statement-templates-view.stories'

const { Playground, Templates, DeleteCopy, DeleteOwn, Deleting, NoneYet, Narrow, Loading, Failed } =
  composeStories(stories)

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

function copyOf(rowId: number, copy: string): UserStatementTemplate {
  return { rowId, template: { id: String(rowId), name: `Copy ${rowId}`, bank: 'HDFC', columns: [], copyOf: copy } }
}

describe('StatementTemplatesView', () => {
  it('lists the user’s templates, a copy saying which built-in one it replaces', async () => {
    await render(<Templates />)

    expect(screen.getByRole('header', { name: 'Statement templates' })).toBeTruthy()
    const copy = within(screen.getByTestId('templates-user-1'))
    expect(copy.getByText('HDFC savings account mine')).toBeTruthy()
    expect(copy.getByText('Replaces the built-in HDFC savings account')).toBeTruthy()
    const own = within(screen.getByTestId('templates-user-2'))
    expect(own.getByText('Union Bank')).toBeTruthy()
    expect(own.queryByText(/Replaces/)).toBeNull()
  })

  it('offers a copy of each built-in template, except one already replaced', async () => {
    const onEditCopy = jest.fn()
    await render(<Templates onEditCopy={onEditCopy} />)

    expect(screen.getByLabelText('HDFC savings account, HDFC, replaced by your copy')).toBeDisabled()
    expect(
      within(screen.getByTestId('templates-built-in-hdfc-savings')).getByText('Replaced by your copy')
    ).toBeTruthy()
    await press('Edit a copy of SBI savings account, SBI')
    await press('Edit a copy of ICICI credit card, ICICI')
    expect(onEditCopy.mock.calls).toEqual([['sbi-savings'], ['icici-credit-card']])
  })

  it('calls back with the template for New, Edit and Delete', async () => {
    const onNew = jest.fn()
    const onEdit = jest.fn()
    const onDelete = jest.fn()
    await render(
      <Templates
        onNew={onNew}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    )

    await press('New template')
    await press('Edit Union Bank savings')
    await press('Delete HDFC savings account mine')

    expect(onNew).toHaveBeenCalledTimes(1)
    expect(onEdit).toHaveBeenCalledWith('2')
    expect(onDelete).toHaveBeenCalledWith(HDFC_COPY)
  })

  it('asks before deleting, and Cancel closes the dialog without deleting', async () => {
    await render(<Playground />)
    expect(screen.queryByText('Delete this template?')).toBeNull()

    await press('Delete Union Bank savings')
    expect(screen.getByTestId('templates-delete-dialog')).toBeTruthy()
    await press('Cancel')

    expect(screen.queryByTestId('templates-delete-dialog')).toBeNull()
    expect(screen.getByTestId('templates-user-2')).toBeTruthy()
  })

  it('says the built-in template takes over when a copy is deleted (51)', async () => {
    const onConfirmDelete = jest.fn()
    await render(<DeleteCopy onConfirmDelete={onConfirmDelete} />)

    expect(
      screen.getByText(
        'Rose goes back to the built-in HDFC savings account for statements from this bank. Expenses already imported stay.'
      )
    ).toBeTruthy()
    await press('Delete')
    expect(onConfirmDelete).toHaveBeenCalledTimes(1)
  })

  it('says nothing takes over when the user’s own template is deleted', async () => {
    await render(<DeleteOwn />)

    expect(
      screen.getByText('Rose stops recognising statements laid out like this one. Expenses already imported stay.')
    ).toBeTruthy()
  })

  it('says the other copy stays in use when two copy the same built-in template', () => {
    const list = templateList([copyOf(5, 'hdfc-savings'), copyOf(6, 'hdfc-savings'), UNION_TEMPLATE])

    expect(deleteTemplateMessage(list, list.user[0])).toBe(
      'Rose keeps using your other copy of the built-in HDFC savings account. Expenses already imported stay.'
    )
    expect(deleteTemplateMessage(TEMPLATES, copyOf(7, 'gone-template'))).toMatch(/^Rose stops recognising/)
  })

  it('holds the buttons of the template being deleted', async () => {
    await render(<Deleting />)

    expect(screen.getByRole('button', { name: 'Delete Union Bank savings' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Edit Union Bank savings' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Delete HDFC savings account mine' })).toBeEnabled()
  })

  it('says when the user has no templates of their own', async () => {
    await render(<NoneYet />)

    expect(screen.getByTestId('templates-none')).toBeTruthy()
    expect(screen.getAllByText('Edit a copy')).toHaveLength(3)
  })

  it('shows long names in full on a narrow phone', async () => {
    await render(<Narrow />)

    expect(screen.getByText('State Bank of Sample Nagar joint savings account with sweep-in deposits')).toBeTruthy()
    expect(screen.getByText('Replaces the built-in SBI savings account')).toBeTruthy()
  })

  it('shows a skeleton while loading, and Try again when loading failed', async () => {
    const onRetry = jest.fn()
    await render(<Loading />)
    expect(screen.getByLabelText('Loading your statement templates')).toBeTruthy()
    expect(screen.queryByTestId('templates-list')).toBeNull()

    await render(<Failed onRetry={onRetry} />)
    await press('Try again')
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
