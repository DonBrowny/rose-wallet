import type { StatementTemplateList } from '@/services/statement-import/statement-templates'
import type { StatementTemplate } from '@/utils/statement/types'
import { fireEvent, render } from '@testing-library/react-native'
import { router } from 'expo-router'
import React from 'react'
import { Alert } from 'react-native'
import { StatementTemplatesScreen } from './statement-templates-screen'

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))

const mockMutate = jest.fn()
let mockList: StatementTemplateList
jest.mock('@/hooks/use-statement-templates', () => ({
  useStatementTemplates: () => ({ data: mockList, isLoading: false }),
  useDeleteStatementTemplate: () => ({ mutate: mockMutate, isPending: false, variables: undefined }),
}))

// Synthetic templates: made-up banks.
function template(id: string, name: string, extra: Partial<StatementTemplate> = {}): StatementTemplate {
  return { id, name, bank: 'Example Bank', columns: [], ...extra }
}

const SAVINGS = template('example-savings', 'Example savings')
const CARD = template('example-card', 'Example card')
const COPY = { rowId: 3, template: template('3', 'My savings', { copyOf: 'example-savings' }) }
const OWN = { rowId: 4, template: template('4', 'Other Bank account', { bank: 'Other Bank' }) }

describe('StatementTemplatesScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockList = {
      user: [COPY, OWN],
      defaults: [
        { template: SAVINGS, replacedBy: COPY },
        { template: CARD, replacedBy: null },
      ],
    }
  })

  it("lists the user's templates and the defaults, with the copy that replaces a default", async () => {
    const { getByText, getByTestId } = await render(<StatementTemplatesScreen />)

    expect(getByText('Example Bank · replaces the built-in Example savings')).toBeTruthy()
    expect(getByText('Other Bank')).toBeTruthy()
    expect(getByText('Replaced by your copy, My savings')).toBeTruthy()
    // A replaced default has nothing to edit: the copy is edited instead
    expect(getByTestId('default-template-example-savings')).not.toHaveTextContent(/Edit a copy/)
  })

  it('opens the builder for a new template, an own template, or a copy of a default', async () => {
    const { getByText, getByTestId } = await render(<StatementTemplatesScreen />)

    await fireEvent.press(getByText('New template'))
    expect(router.push).toHaveBeenLastCalledWith({
      pathname: '/(shared)/import-statement',
      params: { template: 'new' },
    })

    const own = getByTestId('user-template-4')
    await fireEvent.press(own.findByProps({ children: 'Edit' }))
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/(shared)/import-statement', params: { template: '4' } })

    await fireEvent.press(getByText('Edit a copy'))
    expect(router.push).toHaveBeenLastCalledWith({
      pathname: '/(shared)/import-statement',
      params: { template: 'example-card' },
    })
  })

  it('deletes a template after the user confirms', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    const { getByTestId } = await render(<StatementTemplatesScreen />)

    await fireEvent.press(getByTestId('user-template-4').findByProps({ children: 'Delete' }))

    const [title, message, buttons] = alert.mock.calls[0]
    expect(title).toBe('Delete this template?')
    expect(message).toContain('Transactions already imported with it stay.')
    buttons?.find((button) => button.text === 'Delete')?.onPress?.()
    expect(mockMutate).toHaveBeenCalledWith(4, expect.anything())
  })

  it('says when the user has no templates of their own', async () => {
    mockList = { user: [], defaults: [{ template: CARD, replacedBy: null }] }
    const { getByText } = await render(<StatementTemplatesScreen />)

    expect(getByText('None yet.')).toBeTruthy()
  })
})
