import { render } from '@testing-library/react-native'
import { createElement } from 'react'
import type { NavigationBar } from './navigation-bar'

function load(nativeModule: object | null) {
  const library = jest.fn(() => null)
  let Bar: typeof NavigationBar | undefined
  jest.isolateModules(() => {
    jest.doMock('expo', () => ({ requireOptionalNativeModule: () => nativeModule }))
    jest.doMock('expo-navigation-bar', () => {
      if (!nativeModule) throw new Error("Cannot find native module 'ExpoNavigationBar'")
      return { NavigationBar: library }
    })
    Bar = jest.requireActual<{ NavigationBar: typeof NavigationBar }>('./navigation-bar').NavigationBar
  })
  return { Bar: Bar!, library }
}

describe('NavigationBar', () => {
  it('gives the style to Android’s navigation bar', async () => {
    const { Bar, library } = load({})
    await render(createElement(Bar, { style: 'light' }))

    expect(library).toHaveBeenCalledWith({ style: 'light' }, undefined)
  })

  it('does nothing in a build without the native module, and does not crash it', async () => {
    const { Bar, library } = load(null)
    await render(createElement(Bar, { style: 'light' }))

    expect(library).not.toHaveBeenCalled()
  })
})
