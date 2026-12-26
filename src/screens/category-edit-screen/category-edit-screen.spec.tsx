import type { Category } from '@/db/schema'
import { getAllCategories } from '@/services/database/categories-repository'
import {
  CategoryNameTakenError,
  createStyledCategory,
  deleteCategory,
  getCategoryUsage,
  updateCategory,
} from '@/services/database/category-edits-repository'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { CategoryEditScreen, toEditedCategory } from './category-edit-screen'

const mockRouter = { back: jest.fn() }
let mockId = '2'

jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => ({ id: mockId }) }))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/categories-repository')
jest.mock('@/services/database/merchant-overviews-repository', () => ({
  fetchMerchantOverviews: jest.fn().mockResolvedValue([]),
}))
jest.mock('@/services/database/category-edits-repository', () => ({
  ...jest.requireActual('@/services/database/category-edits-repository'),
  getCategoryUsage: jest.fn(),
  createStyledCategory: jest.fn(),
  updateCategory: jest.fn(),
  deleteCategory: jest.fn(),
}))
jest.mock('@/ui/molecules/toast/toast-host', () => ({
  ...jest.requireActual('@/ui/molecules/toast/toast-host'),
  showToast: jest.fn(),
}))

function category(id: number, name: string, values: Partial<Category> = {}): Category {
  return { id, name, parentId: null, isFavorite: false, icon: null, colorSlot: id, ...values }
}

const ALL = [
  category(1, 'Food & dining', { icon: 'utensils', colorSlot: 0 }),
  category(2, 'Pets', { isFavorite: true, colorSlot: 6 }),
  category(3, 'Other'),
  category(4, 'Gym', { colorSlot: 1 }),
]

let queryClient: QueryClient

beforeEach(() => {
  jest.clearAllMocks()
  mockId = '2'
  jest.mocked(getAllCategories).mockResolvedValue(ALL)
  jest.mocked(getCategoryUsage).mockResolvedValue([{ categoryId: 2, count: 2, total: 2049, lastUsed: null }])
  jest.mocked(updateCategory).mockResolvedValue(ALL[1])
  jest.mocked(createStyledCategory).mockResolvedValue(category(9, 'Dairy'))
  jest.mocked(deleteCategory).mockResolvedValue(2)
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  })
})

afterEach(() => queryClient.clear())

async function renderScreen() {
  await render(
    <QueryClientProvider client={queryClient}>
      <CategoryEditScreen />
    </QueryClientProvider>
  )
  await screen.findByTestId(/^category-edit-(form|error)$/)
}

function save() {
  return fireEvent.press(screen.getByRole('button', { name: 'Save' }))
}

describe('CategoryEditScreen', () => {
  it('shows the category with its count and total, and saves a new name and look, then goes back', async () => {
    await renderScreen()
    expect(screen.getByText('2 expenses · ₹2,049')).toBeTruthy()

    await fireEvent.changeText(screen.getByLabelText('Name'), 'Animals')
    await fireEvent.press(screen.getByRole('radio', { name: 'Paw print' }))
    await save()

    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1))
    expect(jest.mocked(updateCategory).mock.calls[0]).toEqual([2, { name: 'Animals', icon: 'paw-print', colorSlot: 6 }])
  })

  it('stays with a toast when the save fails, naming a category that took the name meanwhile', async () => {
    jest.mocked(updateCategory).mockRejectedValueOnce(new CategoryNameTakenError('Animals'))
    await renderScreen()

    await save()

    await waitFor(() => expect(showToast).toHaveBeenCalledWith({ message: 'Animals already exists.', tone: 'warning' }))
    expect(mockRouter.back).not.toHaveBeenCalled()

    jest.mocked(updateCategory).mockRejectedValueOnce(new Error('disk full'))
    await save()
    await waitFor(() =>
      expect(showToast).toHaveBeenLastCalledWith({ message: 'Couldn’t save the category. Try again.', tone: 'warning' })
    )
  })

  it('deletes after the dialog, goes back and says where the expenses went', async () => {
    await renderScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Delete category' }))
    expect(
      screen.getByText('Its 2 expenses move to Other. Your totals stay the same. It also leaves the Home strip.')
    ).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1))
    expect(jest.mocked(deleteCategory).mock.calls[0][0]).toBe(2)
    expect(showToast).toHaveBeenCalledWith({ message: 'Pets deleted. Its expenses are in Other.' })
    // The list read again without Pets: the screen keeps showing it while it goes back.
    expect(screen.queryByText('This category is gone')).toBeNull()
  })

  it('says only that it is deleted when it had no expenses', async () => {
    mockId = '4'
    await renderScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Delete category' }))
    expect(screen.getByText('It has no expenses.')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(showToast).toHaveBeenCalledWith({ message: 'Gym deleted.' }))
  })

  it('makes a new category once, however fast Save is tapped twice', async () => {
    mockId = 'new'
    let finish: (category: Category) => void = () => {}
    jest.mocked(createStyledCategory).mockReturnValue(new Promise((resolve) => (finish = resolve)))
    await renderScreen()
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Dairy')

    const button = screen.getByRole('button', { name: 'Save' })
    await act(async () => {
      fireEvent.press(button)
      fireEvent.press(button)
    })
    finish(category(9, 'Dairy'))

    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1))
    expect(createStyledCategory).toHaveBeenCalledTimes(1)
  })

  it('deletes once, however fast Delete is tapped twice', async () => {
    mockId = '4'
    await renderScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Delete category' }))

    const button = screen.getByRole('button', { name: 'Delete' })
    await act(async () => {
      fireEvent.press(button)
      fireEvent.press(button)
    })

    await waitFor(() => expect(showToast).toHaveBeenCalledWith({ message: 'Gym deleted.' }))
    expect(deleteCategory).toHaveBeenCalledTimes(1)
    expect(showToast).toHaveBeenCalledTimes(1)
  })

  it('stays with a toast when the delete fails', async () => {
    jest.mocked(deleteCategory).mockRejectedValueOnce(new Error('locked'))
    await renderScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Delete category' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }))

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith({ message: 'Couldn’t delete the category. Try again.', tone: 'warning' })
    )
    expect(mockRouter.back).not.toHaveBeenCalled()
  })

  it('makes a new one from "+ New" with the look chosen', async () => {
    mockId = 'new'
    await renderScreen()

    await fireEvent.changeText(screen.getByLabelText('Name'), 'Dairy')
    await fireEvent.press(screen.getByRole('radio', { name: 'Drop' }))
    await save()

    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1))
    // The seed's slots are 0, 6 and 1 (Other's does not count): the next free one is 2.
    expect(jest.mocked(createStyledCategory).mock.calls[0][0]).toEqual({ name: 'Dairy', icon: 'droplet', colorSlot: 2 })
  })

  it('says a category is gone when it is not there, or is Other', async () => {
    mockId = '3'
    await renderScreen()

    expect(screen.getByText('This category is gone')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Back to categories' }))
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('offers Try again when the categories cannot be read', async () => {
    jest.mocked(getAllCategories).mockRejectedValueOnce(new Error('locked'))
    await renderScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByTestId('category-edit-form')).toBeTruthy()
  })
})

describe('toEditedCategory', () => {
  it('counts the merchants always filed under it', () => {
    const merchants = [
      { setting: { categoryId: 2 } },
      { setting: { categoryId: 4 } },
      { setting: { categoryId: 2 } },
      { setting: 'automatic' as const },
      { setting: 'always-ask' as const },
    ]
    expect(toEditedCategory(ALL, [], 2, merchants)?.merchantCount).toBe(2)
    expect(toEditedCategory(ALL, [], 2)?.merchantCount).toBe(0)
  })

  it('reads a built-in category as built in, with no usage', () => {
    expect(toEditedCategory(ALL, [], 1)).toEqual({
      merchantCount: 0,
      name: 'Food & dining',
      icon: 'utensils',
      colorSlot: 0,
      kind: 'builtIn',
      count: 0,
      total: 0,
      onStrip: false,
    })
  })

  it('gives nothing for a missing category and for Other', () => {
    expect(toEditedCategory(ALL, [], 99)).toBeUndefined()
    expect(toEditedCategory(ALL, [], 3)).toBeUndefined()
  })
})
