import { light } from '@/theme/light'
import { fireEvent, render, screen } from '@testing-library/react-native'
import React from 'react'
import { StyleSheet, Text } from 'react-native'
import { ErrorBoundary } from './error-boundary'

function ThrowingChild(): React.ReactElement {
  throw new Error('boom')
}

describe('ErrorBoundary', () => {
  let consoleErrorSpy: jest.SpyInstance

  beforeEach(() => {
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    consoleErrorSpy.mockRestore()
  })

  it('renders children when there is no error', async () => {
    const { getByText } = await render(
      <ErrorBoundary>
        <Text>All good</Text>
      </ErrorBoundary>
    )

    expect(getByText('All good')).toBeTruthy()
  })

  it('renders the fallback UI when a child throws', async () => {
    const { getByText } = await render(
      <ErrorBoundary>
        <ThrowingChild />
      </ErrorBoundary>
    )

    expect(getByText('Something went wrong')).toBeTruthy()
    expect(getByText('Try again')).toBeTruthy()
  })

  it('is drawn in the colours of the theme', async () => {
    await render(
      <ErrorBoundary>
        <ThrowingChild />
      </ErrorBoundary>
    )

    expect(StyleSheet.flatten(screen.getByTestId('app-error').props.style).backgroundColor).toBe(light.colors.bgScreen)
    expect(StyleSheet.flatten(screen.getByText('Something went wrong').props.style).color).toBe(
      light.colors.textPrimary
    )
  })

  it('reports the caught error', async () => {
    await render(
      <ErrorBoundary>
        <ThrowingChild />
      </ErrorBoundary>
    )

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Unhandled error caught by ErrorBoundary',
      expect.any(Error),
      expect.anything()
    )
  })

  it('resets and retries rendering children when "Try again" is pressed', async () => {
    let shouldThrow = true
    function MaybeThrow() {
      if (shouldThrow) throw new Error('boom')
      return <Text>Recovered</Text>
    }

    const { getByText } = await render(
      <ErrorBoundary>
        <MaybeThrow />
      </ErrorBoundary>
    )

    expect(getByText('Something went wrong')).toBeTruthy()

    shouldThrow = false
    await fireEvent.press(getByText('Try again'))

    expect(getByText('Recovered')).toBeTruthy()
  })
})
