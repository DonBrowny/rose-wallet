import { categories, merchantAliases, merchants, transactions } from '@/db/schema'
import { addMerchantAlias } from '@/services/database/merchant-aliases-repository'
import * as aliasesRepository from '@/services/database/merchant-aliases-repository'
import { MerchantCombineScreen } from '@/screens/merchant-combine-screen/merchant-combine-screen'
import { MerchantsScreen } from '@/screens/merchants-screen/merchants-screen'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { showToast } from '@/ui/molecules/toast/toast-host'
import * as findMerchants from '@/utils/merchant/find-merchants'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { asc } from 'drizzle-orm'
import type { ComponentType } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { MerchantScreen } from './merchant-screen'

// The three screens of Settings › Merchants on a real database.
const mockRouter = { back: jest.fn(), push: jest.fn() }
let mockId = '1'
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => ({ id: mockId }) }))
jest.mock('rose-sms-reader', () => ({}))
let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => mockDb }))
jest.mock('@/ui/molecules/toast/toast-host', () => ({
  ...jest.requireActual('@/ui/molecules/toast/toast-host'),
  showToast: jest.fn(),
}))

const SWIGGY = 1
const INSTAMART = 2
const FOOD = 1
const GROCERIES = 2

let dbFile: string
let local: LocalSqliteDb
let queryClient: QueryClient

beforeEach(async () => {
  jest.clearAllMocks()
  mockId = String(SWIGGY)
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  mockDb = local.db
  await local.db.insert(categories).values([
    { name: 'Food & dining', icon: 'utensils', colorSlot: 0 },
    { name: 'Groceries', icon: 'shopping-cart', colorSlot: 1 },
  ])
  await local.db
    .insert(merchants)
    .values([{ name: 'Swiggy' }, { name: 'SWIGGY INSTAMART' }, { name: 'Uber' }, { name: 'Unknown' }])
  await addMerchantAlias(local.db, 'bundl', SWIGGY)
  await local.db.insert(transactions).values(
    [
      [SWIGGY, FOOD],
      [SWIGGY, FOOD],
      [SWIGGY, FOOD],
      [INSTAMART, GROCERIES],
      [INSTAMART, FOOD],
      [4, FOOD],
    ].map(([merchantId, categoryId]) => ({ amount: 100, type: 'debit' as const, merchantId, categoryId }))
  )
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } },
  })
})

afterEach(() => {
  jest.restoreAllMocks()
  queryClient.clear()
  local.client.close()
  removeDbFile(dbFile)
})

async function show(Screen: ComponentType) {
  await render(
    <GestureHandlerRootView>
      <QueryClientProvider client={queryClient}>
        <Screen />
      </QueryClientProvider>
    </GestureHandlerRootView>
  )
}

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }))
const merchantRows = () => local.db.select().from(merchants).orderBy(asc(merchants.id))

describe('MerchantsScreen', () => {
  it('lists the merchants with their category and expenses, without Unknown, and opens one', async () => {
    await show(MerchantsScreen)

    expect(await screen.findByLabelText('Swiggy, Food & dining, 3 expenses')).toBeTruthy()
    expect(screen.getAllByTestId(/^merchants-row-/).map((row) => row.props.accessibilityLabel)).toEqual([
      'Swiggy, Food & dining, 3 expenses',
      'SWIGGY INSTAMART, 2 categories, 2 expenses',
      'Uber, 0 expenses',
    ])

    await press(/^Swiggy, /)
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/(shared)/settings/merchant/[id]',
      params: { id: '1' },
    })
  })

  it('says when they cannot be loaded, and tries again', async () => {
    const working = mockDb
    mockDb = undefined
    await show(MerchantsScreen)
    expect(await screen.findByText('Something went wrong')).toBeTruthy()

    mockDb = working
    await press('Try again')
    expect(await screen.findByLabelText('Swiggy, Food & dining, 3 expenses')).toBeTruthy()
  })
})

describe('MerchantScreen', () => {
  it('saves a setting at once', async () => {
    await show(MerchantScreen)
    await fireEvent.press(await screen.findByRole('radio', { name: /^Always ask/ }))

    await waitFor(() =>
      expect(screen.getByRole('radio', { name: /^Always ask/ }).props.accessibilityState.checked).toBe(true)
    )
    expect((await merchantRows())[0]).toMatchObject({ alwaysAsk: true, chosenCategoryId: null })

    await fireEvent.press(screen.getByRole('radio', { name: /^Always the same/ }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Groceries' }))
    await press('Use Groceries')
    expect(await screen.findByRole('radio', { name: 'Always the same, Groceries · tap to change' })).toBeTruthy()
    expect((await merchantRows())[0]).toMatchObject({ alwaysAsk: false, chosenCategoryId: GROCERIES })
  })

  async function rename(name: string) {
    await fireEvent.press(await screen.findByRole('button', { name: /^Rename / }))
    await fireEvent.changeText(screen.getByTestId('merchant-rename-name'), name)
    await press('Save')
  }

  it('renames, and shows the old name among the other names', async () => {
    await show(MerchantScreen)
    await rename('Food orders')

    expect(await screen.findByRole('button', { name: 'Remove Swiggy' })).toBeTruthy()
    expect((await merchantRows())[0].name).toBe('Food orders')
  })

  it('asks to combine when another merchant has the new name, and changes nothing on Cancel', async () => {
    await show(MerchantScreen)
    await rename('Swiggy Instamart')

    expect(screen.getByText('Combine with SWIGGY INSTAMART?')).toBeTruthy()
    expect(
      screen.getByText(/^Another merchant is already named SWIGGY INSTAMART\. Its 2 expenses move here/)
    ).toBeTruthy()
    await press('Cancel')
    expect((await merchantRows()).map(({ name }) => name)).toEqual(['Swiggy', 'SWIGGY INSTAMART', 'Uber', 'Unknown'])

    await rename('Swiggy Instamart')
    await press('Combine')
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith({ message: 'Combined. Swiggy Instamart now has 5 expenses.' })
    )
    expect((await merchantRows()).map(({ name }) => name)).toEqual(['Swiggy Instamart', 'Uber', 'Unknown'])
    expect(await screen.findByText('5 expenses · ₹500')).toBeTruthy()
  })

  it('removes another name once confirmed', async () => {
    await show(MerchantScreen)
    await fireEvent.press(await screen.findByRole('button', { name: 'Remove Bundl' }))
    await press('Remove')

    await waitFor(() => expect(screen.queryByText('Bundl')).toBeNull())
    expect(showToast).toHaveBeenCalledWith({ message: 'Bundl removed' })
    expect(await local.db.select().from(merchantAliases)).toEqual([])
  })

  it('says when a change fails', async () => {
    jest.spyOn(aliasesRepository, 'renameMerchant').mockRejectedValue(new Error('disk full'))
    await show(MerchantScreen)
    await rename('Food orders')
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith({ message: 'Couldn’t rename the merchant. Try again.', tone: 'warning' })
    )
  })

  it.each(['99', '4', 'x'])('says that merchant %s is gone', async (id) => {
    mockId = id
    await show(MerchantScreen)
    expect(await screen.findByText('This merchant is gone')).toBeTruthy()
  })
})

describe('MerchantCombineScreen', () => {
  it('offers the others, similar names first, says what will happen, and combines', async () => {
    await show(MerchantCombineScreen)

    expect(await screen.findByText('Combine Swiggy with')).toBeTruthy()
    expect(screen.getAllByTestId(/^merchants-row-/).map((row) => row.props.testID)).toEqual([
      `merchants-row-${INSTAMART}`,
      'merchants-row-3',
    ])
    await press(/^SWIGGY INSTAMART, /)
    expect(screen.getByText('Combine SWIGGY INSTAMART into Swiggy?')).toBeTruthy()
    expect(
      screen.getByText(
        'Its 2 expenses move to Swiggy and keep their categories. New spends from both go to Swiggy. This can’t be undone.'
      )
    ).toBeTruthy()
    expect(await merchantRows()).toHaveLength(4)

    await press('Combine')
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1))
    expect(showToast).toHaveBeenCalledWith({ message: 'Combined. Swiggy now has 5 expenses.' })
    expect((await merchantRows()).map(({ name }) => name)).toEqual(['Swiggy', 'Uber', 'Unknown'])
    const spends = await local.db.select().from(transactions)
    expect(spends.map(({ merchantId, categoryId }) => [merchantId, categoryId])).toEqual([
      [SWIGGY, FOOD],
      [SWIGGY, FOOD],
      [SWIGGY, FOOD],
      [SWIGGY, GROCERIES],
      [SWIGGY, FOOD],
      [4, FOOD],
    ])
  })

  it('looks for similar names once, not again when the dialog opens and closes', async () => {
    const similar = jest.spyOn(findMerchants, 'similarMerchants')
    await show(MerchantCombineScreen)
    await fireEvent.press(await screen.findByRole('button', { name: /^SWIGGY INSTAMART, / }))
    await press('Cancel')
    expect(similar).toHaveBeenCalledTimes(1)
  })

  it('stays when it fails, with the other merchant still there to choose again', async () => {
    jest.spyOn(aliasesRepository, 'mergeMerchants').mockRejectedValueOnce(new Error('disk full'))
    await show(MerchantCombineScreen)
    await fireEvent.press(await screen.findByRole('button', { name: /^SWIGGY INSTAMART, / }))
    await press('Combine')
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith({ message: 'Couldn’t combine them. Try again.', tone: 'warning' })
    )
    expect(mockRouter.back).not.toHaveBeenCalled()

    await press(/^SWIGGY INSTAMART, /)
    await press('Combine')
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1))
  })
})
