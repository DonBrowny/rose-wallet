import { Icon } from '@/ui/atoms/icon/icon'
import { render, screen } from '@testing-library/react-native'
import { Plus } from 'lucide-react-native'
import type { ReactElement } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { talkBackStops } from './talkback'

const noop = () => {}

async function stopsOf(element: ReactElement) {
  await render(element)
  return talkBackStops(screen.container)
}

describe('talkBackStops', () => {
  it('gives a button with only an icon no name, unless it has a label', async () => {
    const stops = await stopsOf(
      <View>
        <Pressable onPress={noop}>
          <Icon icon={Plus} />
        </Pressable>
        <Pressable
          onPress={noop}
          accessibilityRole='button'
          accessibilityLabel='Add'
        >
          <Icon icon={Plus} />
        </Pressable>
      </View>
    )

    expect(stops).toMatchObject([
      { name: '', role: undefined, isPressable: true },
      { name: 'Add', role: 'button', isPressable: true },
    ])
  })

  it('reads the text inside a button as its name, once', async () => {
    const stops = await stopsOf(
      <Pressable onPress={noop}>
        <Text>
          Move <Text>to</Text> {'Bills'}
        </Text>
        <Text>1 expense</Text>
      </Pressable>
    )

    expect(stops.map(({ name }) => name)).toEqual(['Move to Bills, 1 expense'])
  })

  it('stops on a button inside a card that is a stop itself, and leaves it out of the name of the card', async () => {
    const stops = await stopsOf(
      <View accessible>
        <Text>SMS access is off</Text>
        <Pressable onPress={noop}>
          <Text>Allow</Text>
        </Pressable>
      </View>
    )

    expect(stops.map(({ name }) => name)).toEqual(['SMS access is off', 'Allow'])
  })

  it('leaves out what is hidden', async () => {
    const stops = await stopsOf(
      <View>
        <View importantForAccessibility='no-hide-descendants'>
          <Text>Behind the sheet</Text>
        </View>
        <View aria-hidden>
          <Text>Decoration</Text>
        </View>
        <Icon icon={Plus} />
        <Text>In front</Text>
      </View>
    )

    expect(stops.map(({ name }) => name)).toEqual(['In front'])
  })

  it('names a field by its label only, not by a placeholder', async () => {
    const stops = await stopsOf(
      <View>
        <TextInput placeholder='Merchant' />
        <TextInput
          accessibilityLabel='Name'
          value='Pets'
        />
      </View>
    )

    expect(stops).toMatchObject([
      { name: '', role: 'edit box' },
      { name: 'Name', states: ['Pets'] },
    ])
  })

  it('tells what can be tapped from what cannot, and gives the state', async () => {
    const stops = await stopsOf(
      <View>
        <Pressable
          onPress={noop}
          disabled
          accessibilityLabel='Other'
        />
        <Pressable
          onPress={noop}
          accessibilityRole='radio'
          accessibilityState={{ checked: false }}
          accessibilityLabel='Dark'
        />
      </View>
    )

    expect(stops).toMatchObject([
      { name: 'Other', isPressable: false, states: ['disabled'] },
      { name: 'Dark', isPressable: true, states: ['not checked'] },
    ])
  })
})
