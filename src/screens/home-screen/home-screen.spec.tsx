import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render } from '@testing-library/react-native'
import React from 'react'
import { HomeScreen } from './home-screen'

let queryClient: QueryClient

beforeEach(() => {
  queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  })
})

afterEach(() => {
  queryClient.clear()
})

async function renderWithProviders(ui: React.ReactElement) {
  return await render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

describe('HomeScreen', () => {
  // TanStack Query hands its updates to React on a timer. Let them land inside act before the screen
  // is unmounted, or React warns that they were not wrapped in act.
  afterEach(async () => {
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
  })

  it('renders header', async () => {
    const { getByText } = await renderWithProviders(<HomeScreen />)
    expect(getByText('Welcome back!')).toBeTruthy()
  })
  it('renders budget overview card', async () => {
    const { getByText } = await renderWithProviders(<HomeScreen />)
    expect(getByText('Budget Overview')).toBeTruthy()
  })
  it('renders recent expenses section', async () => {
    const { getByText } = await renderWithProviders(<HomeScreen />)
    expect(getByText('Recent Expenses')).toBeTruthy()
  })
})
