import { act, screen, waitFor } from '@testing-library/react-native'
import { router, Stack, type Href } from 'expo-router'
// expo-router 6 types its act as React's (sync); at run time it is Testing Library's, which returns a promise.
import { renderRouter } from 'expo-router/testing-library'
import { Text } from 'react-native'
import { useRefetchOnFocus } from './use-refetch-on-focus'

// `details` and `other` exist only in this spec's router. Once Metro has written the app's typed routes
// (.expo/types), they are not among them, so the path is not checked against that list.
function push(path: string) {
  return act(() => router.push(path as Href))
}

// A real stack, so that pushing a screen on top blurs `details` and going back focuses it again.
async function openDetails(refetch: () => void) {
  function Details() {
    useRefetchOnFocus(refetch)
    return <Text>details</Text>
  }

  await renderRouter(
    {
      _layout: () => <Stack />,
      index: () => <Text>home</Text>,
      details: Details,
      other: () => <Text>other</Text>,
    },
    { initialUrl: '/' }
  )
  await push('/details')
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

    await push('/other')
    await screen.findByText('other')
    expect(refetch).not.toHaveBeenCalled()

    await act(() => router.back())
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1))

    await push('/other')
    await screen.findByText('other')
    await act(() => router.back())
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(2))
  })
})
