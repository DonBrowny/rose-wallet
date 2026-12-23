import { act, render, screen } from '@testing-library/react-native'
import { router, Stack, type Href } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { Text } from 'react-native'
import { useIsScreenFocused } from './use-is-screen-focused'

const hidden = { includeHiddenElements: true }

function Screen({ name }: { name: string }) {
  return <Text>{`${name} ${useIsScreenFocused() ? 'seen' : 'covered'}`}</Text>
}

// As in the app, `index` lies under a screen opened from a link. The routes are only this spec's.
function open(initialUrl: string) {
  return renderRouter(
    {
      _layout: { unstable_settings: { anchor: 'index' }, default: () => <Stack /> },
      index: () => <Screen name='home' />,
      'group/_layout': () => <Stack />,
      'group/one': () => <Screen name='one' />,
    },
    { initialUrl }
  )
}

describe('useIsScreenFocused', () => {
  it('is false while another screen covers this one', async () => {
    await open('/')
    expect(await screen.findByText('home seen')).toBeTruthy()

    await act(() => router.push('/group/one' as Href))
    expect(screen.getByText('one seen')).toBeTruthy()
    expect(screen.getByText('home covered', hidden)).toBeTruthy()

    await act(() => router.back())
    expect(screen.getByText('home seen')).toBeTruthy()
  })

  it('is false from the start on a screen that mounts under another one', async () => {
    await open('/group/one')

    expect(await screen.findByText('one seen')).toBeTruthy()
    expect(screen.getByText('home covered', hidden)).toBeTruthy()
  })

  it('is true where there is no screen', async () => {
    await render(<Screen name='nowhere' />)

    expect(screen.getByText('nowhere seen')).toBeTruthy()
  })
})
