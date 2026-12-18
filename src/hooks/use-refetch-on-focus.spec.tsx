import { router, Stack } from 'expo-router'
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library'
import { Text } from 'react-native'
import { useRefetchOnFocus } from './use-refetch-on-focus'

// A real stack, so that pushing a screen on top blurs `details` and going back focuses it again.
async function openDetails(refetch: () => void) {
  function Details() {
    useRefetchOnFocus(refetch)
    return <Text>details</Text>
  }

  renderRouter(
    {
      _layout: () => <Stack />,
      index: () => <Text>home</Text>,
      details: Details,
      other: () => <Text>other</Text>,
    },
    { initialUrl: '/' }
  )
  act(() => router.push('/details'))
  await screen.findByText('details')
}

describe('useRefetchOnFocus', () => {
  it('does not refetch when the screen is first focused', async () => {
    const refetch = jest.fn()

    await openDetails(refetch)

    expect(refetch).not.toHaveBeenCalled()
  })

  it('refetches each time the screen is focused again', async () => {
    const refetch = jest.fn()
    await openDetails(refetch)

    act(() => router.push('/other'))
    await screen.findByText('other')
    expect(refetch).not.toHaveBeenCalled()

    act(() => router.back())
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1))

    act(() => router.push('/other'))
    await screen.findByText('other')
    act(() => router.back())
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(2))
  })
})
