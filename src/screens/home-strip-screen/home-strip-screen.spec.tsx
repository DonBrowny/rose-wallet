import type { Category } from '@/db/schema'
import {
  createCategory,
  getAllCategories,
  getFavoriteCategories,
  setHomeStripCategories,
} from '@/services/database/categories-repository'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { HomeStripScreen } from './home-strip-screen'

const mockRouter = { back: jest.fn() }

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/categories-repository')
jest.mock('@/ui/molecules/toast/toast-host', () => ({
  ...jest.requireActual('@/ui/molecules/toast/toast-host'),
  showToast: jest.fn(),
}))

const NAMES = ['Food & dining', 'Groceries', 'Transport', 'Bills', 'Shopping', 'Health']

function category(index: number): Category {
  return { id: index + 1, name: NAMES[index], parentId: null, isFavorite: index < 4, icon: null, colorSlot: index }
}

const ALL = NAMES.map((_, index) => category(index))

let queryClient: QueryClient

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(getAllCategories).mockResolvedValue(ALL)
  jest.mocked(getFavoriteCategories).mockResolvedValue(ALL.slice(0, 4))
  jest.mocked(setHomeStripCategories).mockResolvedValue([])
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
})

afterEach(() => {
  queryClient.clear()
})

async function renderStrip() {
  await render(
    <QueryClientProvider client={queryClient}>
      <HomeStripScreen />
    </QueryClientProvider>
  )
  await screen.findByTestId(/^home-strip-(list|error)$/)
}

function option(name: string) {
  return screen.getByRole('checkbox', { name })
}

const PETS: Category = { id: 7, name: 'Pets', parentId: null, isFavorite: false, icon: null, colorSlot: 6 }

/** Makes Pets, as the database does: the list read after it has Pets too. */
function mockCreatePets() {
  jest.mocked(createCategory).mockImplementation(async () => {
    jest.mocked(getAllCategories).mockResolvedValue([...ALL, PETS])
    return PETS
  })
}

async function addCategory(name: string) {
  await fireEvent.changeText(screen.getByTestId('home-strip-add-input'), name)
  await fireEvent.press(screen.getByRole('button', { name: 'Add category' }))
  await screen.findByRole('checkbox', { name: 'Pets' })
}

describe('HomeStripScreen', () => {
  it('makes a category with "Add your own", chooses it while there is room, and puts it on the strip on Save', async () => {
    mockCreatePets()
    await renderStrip()
    await fireEvent.press(option('Bills'))

    await addCategory('Pets')

    expect(createCategory).toHaveBeenCalledWith('Pets')
    expect(option('Pets').props.accessibilityState).toEqual({ checked: true })
    expect(setHomeStripCategories).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
    await act(async () => {})
    expect(jest.mocked(setHomeStripCategories).mock.calls[0][0]).toEqual([1, 2, 3, 7])
  })

  it('makes a category while four are chosen without choosing it', async () => {
    mockCreatePets()
    await renderStrip()

    await addCategory('Pets')

    expect(option('Pets').props.accessibilityState).toEqual({ checked: false, disabled: true })
    expect(screen.getByText('4 of 4 selected')).toBeTruthy()
  })

  it('keeps a tap made while the category is being made', async () => {
    let finish: () => void = () => {}
    jest.mocked(createCategory).mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = () => {
            jest.mocked(getAllCategories).mockResolvedValue([...ALL, PETS])
            resolve(PETS)
          }
        })
    )
    await renderStrip()
    await fireEvent.changeText(screen.getByTestId('home-strip-add-input'), 'Pets')
    await fireEvent.press(screen.getByRole('button', { name: 'Add category' }))

    await fireEvent.press(option('Bills'))
    await act(async () => finish())
    await screen.findByRole('checkbox', { name: 'Pets' })

    expect(option('Bills').props.accessibilityState).toMatchObject({ checked: false })
    expect(option('Pets').props.accessibilityState).toEqual({ checked: true })
  })

  it('starts with the categories on the strip chosen', async () => {
    await renderStrip()

    expect(option('Food & dining').props.accessibilityState).toEqual({ checked: true })
    expect(option('Bills').props.accessibilityState).toEqual({ checked: true })
    expect(option('Shopping').props.accessibilityState).toEqual({ checked: false, disabled: true })
    expect(screen.getByText('4 of 4 selected')).toBeTruthy()
  })

  it('saves the four chosen, and goes back', async () => {
    await renderStrip()

    await fireEvent.press(option('Groceries'))
    await fireEvent.press(option('Health'))
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
    await act(async () => {})

    expect(jest.mocked(setHomeStripCategories).mock.calls[0][0]).toEqual([1, 3, 4, 6])
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('turns Save off while the save runs, so a second tap saves nothing twice', async () => {
    jest.mocked(setHomeStripCategories).mockReturnValue(new Promise(() => {}))
    await renderStrip()

    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Save' }).props.accessibilityState).toMatchObject({ disabled: true })
    )
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))

    expect(setHomeStripCategories).toHaveBeenCalledTimes(1)
  })

  it('cancels without saving', async () => {
    await renderStrip()

    await fireEvent.press(option('Groceries'))
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }))

    expect(setHomeStripCategories).not.toHaveBeenCalled()
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('stays, and says so, when the save fails', async () => {
    jest.mocked(setHomeStripCategories).mockRejectedValue(new Error('disk I/O error'))
    await renderStrip()

    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Save' }).props.accessibilityState).toMatchObject({ disabled: false })
    )
    expect(showToast).toHaveBeenCalledWith({ message: 'Couldn’t save the home strip. Try again.', tone: 'warning' })
    expect(mockRouter.back).not.toHaveBeenCalled()
  })

  it('offers Try again when the categories cannot be read, and loads them again', async () => {
    jest.mocked(getAllCategories).mockRejectedValueOnce(new Error('disk I/O error'))
    await renderStrip()

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('checkbox', { name: 'Groceries' })).toBeTruthy()
  })
})
