import { templateList, TEMPLATES } from '@/gallery/sample-imports'
import {
  deleteUserTemplate,
  listStatementTemplates,
  type StatementTemplateList,
} from '@/services/statement-import/statement-templates'
import { settle } from '@/test-utils/settle'
import { ToastHost } from '@/ui/molecules/toast/toast-host'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StatementTemplatesScreen } from './statement-templates-screen'

const mockRouter = { push: jest.fn(), back: jest.fn() }

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => 'db' }))
jest.mock('@/services/statement-import/statement-templates', () => ({
  listStatementTemplates: jest.fn(),
  deleteUserTemplate: jest.fn(),
}))

let stored: StatementTemplateList

async function renderScreen() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  await render(
    <QueryClientProvider client={queryClient}>
      <StatementTemplatesScreen />
      <ToastHost />
    </QueryClientProvider>
  )
  await settle()
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

beforeEach(() => {
  jest.clearAllMocks()
  stored = TEMPLATES
  jest.mocked(listStatementTemplates).mockImplementation(async () => stored)
  jest.mocked(deleteUserTemplate).mockImplementation(async (_, rowId) => {
    stored = templateList(stored.user.filter((entry) => entry.rowId !== rowId))
  })
})

describe('StatementTemplatesScreen', () => {
  it('opens the import screen to build a template: new, from one of the user’s, or from a built-in one', async () => {
    await renderScreen()

    await press('New template')
    await press('Edit HDFC savings account mine')
    await press('Edit a copy of SBI savings account, SBI')

    const templates = mockRouter.push.mock.calls.map(([route]) => route.params.template)
    expect(templates).toEqual(['new', '1', 'sbi-savings'])
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/(shared)/import-statement',
      params: { template: 'new' },
    })
  })

  it('asks before deleting a template, and Cancel deletes nothing', async () => {
    await renderScreen()

    await press('Delete HDFC savings account mine')
    expect(screen.getByText('Delete this template?')).toBeTruthy()
    await press('Cancel')
    await settle()

    expect(screen.queryByText('Delete this template?')).toBeNull()
    expect(deleteUserTemplate).not.toHaveBeenCalled()
    expect(screen.getByTestId('templates-user-1')).toBeTruthy()
  })

  it('deletes the template once confirmed, and the built-in one it replaced can be copied again', async () => {
    await renderScreen()

    await press('Delete HDFC savings account mine')
    await press('Delete')
    await settle()

    expect(deleteUserTemplate).toHaveBeenCalledWith('db', 1)
    expect(screen.queryByTestId('templates-user-1')).toBeNull()
    expect(screen.getByRole('button', { name: 'Edit a copy of HDFC savings account, HDFC' })).toBeTruthy()
  })

  it('says so when a template could not be deleted', async () => {
    jest.mocked(deleteUserTemplate).mockRejectedValue(new Error('disk full'))
    await renderScreen()

    await press('Delete Union Bank savings')
    await press('Delete')
    await settle()

    expect(screen.getByText('Couldn’t delete the template')).toBeTruthy()
    expect(screen.getByTestId('templates-user-2')).toBeTruthy()
  })

  it('tries again when the templates could not be loaded', async () => {
    jest.mocked(listStatementTemplates).mockRejectedValueOnce(new Error('locked'))
    await renderScreen()

    await press('Try again')
    await settle()

    expect(screen.getByTestId('templates-list')).toBeTruthy()
  })

  it('goes back with Back', async () => {
    await renderScreen()

    await press('Back')

    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })
})
