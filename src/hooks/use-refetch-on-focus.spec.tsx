import { router, Stack, type Href } from 'expo-router'
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library'
import { Text } from 'react-native'
import { useRefetchOnFocus } from './use-refetch-on-focus'

// `details` and `other` exist only in this spec's router. Once Metro has written the app's typed routes
// (.expo/types), they are not among them, so the path is not checked against that list.
function push(path: string) {
  act(() => router.push(path as Href))
}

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
  push('/details')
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

    push('/other')
    await screen.findByText('other')
    expect(refetch).not.toHaveBeenCalled()

    act(() => router.back())
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1))

    push('/other')
    await screen.findByText('other')
    act(() => router.back())
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(2))
  })
})
