import { renderHook } from '@testing-library/react-native'
import { usePathname } from 'expo-router'
import { hiddenRoutes, useTabBarVisibility } from './use-tab-bar-visibility'

jest.mock('expo-router', () => ({ usePathname: jest.fn() }))

describe('useTabBarVisibility', () => {
  it('hides tab bar for all hidden routes', async () => {
    for (const route of hiddenRoutes) {
      ;(usePathname as unknown as jest.Mock).mockReturnValue(route)
      const { result, unmount } = await renderHook(() => useTabBarVisibility())
      expect(result.current).toEqual({ shouldHideTabBar: true })
      await unmount()
    }
  })

  it('hides tab bar for hidden routes', async () => {
    ;(usePathname as unknown as jest.Mock).mockReturnValue('/add-expense')
    const { result } = await renderHook(() => useTabBarVisibility())
    expect(result.current).toEqual({ shouldHideTabBar: true })
  })

  it('shows tab bar for other routes', async () => {
    ;(usePathname as unknown as jest.Mock).mockReturnValue('/home')
    const { result } = await renderHook(() => useTabBarVisibility())
    expect(result.current).toEqual({ shouldHideTabBar: false })
  })
})
