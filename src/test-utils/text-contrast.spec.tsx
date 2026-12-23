import { render, screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { Text, TextInput, View } from 'react-native'
import { drawnTexts } from './text-contrast'

const WHITE = '#ffffff'

async function texts(children: ReactNode, ground = WHITE) {
  await render(children as React.ReactElement)
  return drawnTexts(screen.container, ground).map(({ ratio, ...text }) => ({
    ...text,
    ratio: Number(ratio.toFixed(1)),
  }))
}

describe('drawnTexts', () => {
  it('measures a string against the nearest colour around it', async () => {
    expect(await texts(<Text style={{ color: '#000000' }}>a</Text>)).toEqual([
      { text: 'a', color: '#000000', ratio: 21, disabled: false },
    ])
    expect(
      await texts(
        <View style={{ backgroundColor: '#000000' }}>
          <View>
            <Text style={{ color: '#000000' }}>a</Text>
          </View>
        </View>
      )
    ).toMatchObject([{ ratio: 1 }])
  })

  it('works in a colour that lets the ground through, and every opacity above the string', async () => {
    // Half black on white is #808080, by the colour and by the opacity: about 4:1 both times.
    expect(await texts(<Text style={{ color: 'rgba(0,0,0,.5)' }}>a</Text>)).toMatchObject([{ ratio: 4 }])
    expect(
      await texts(
        <View style={{ opacity: 0.5 }}>
          <Text style={{ color: '#000000' }}>a</Text>
        </View>
      )
    ).toMatchObject([{ ratio: 4 }])
    // A filled box that fades takes its fill with it.
    expect(
      await texts(
        <View style={{ opacity: 0.5, backgroundColor: '#000000' }}>
          <Text style={{ color: WHITE }}>a</Text>
        </View>
      )
    ).toMatchObject([{ ratio: 4 }])
  })

  it('gives a nested string the colour of the text around it', async () => {
    expect(
      await texts(
        <Text style={{ color: '#000000' }}>
          a<Text>b</Text>
        </Text>
      )
    ).toMatchObject([
      { text: 'a', ratio: 21 },
      { text: 'b', ratio: 21 },
    ])
  })

  it('reports a string, or a placeholder, that has no colour of its own: Android draws it in one the theme does not know', async () => {
    expect(
      await texts(
        <>
          <Text>a</Text>
          <TextInput value='v' />
          <TextInput placeholder='p' />
        </>
      )
    ).toMatchObject([
      { text: 'a', color: 'no colour', ratio: 0 },
      { text: 'v', color: 'no colour', ratio: 0 },
      { text: 'p', color: 'no colour', ratio: 0 },
    ])
  })

  it('counts the background of a sheet, which lies beside its content', async () => {
    expect(
      await texts(
        <View>
          <View
            testID='sheet-background'
            style={{ backgroundColor: '#000000' }}
          />
          <Text style={{ color: WHITE }}>a</Text>
        </View>
      )
    ).toMatchObject([{ ratio: 21 }])
  })

  it('reads a placeholder, says what is disabled, and leaves out what is not seen', async () => {
    expect(
      await texts(
        <>
          <TextInput
            placeholder='p'
            placeholderTextColor='#000000'
          />
          <View accessibilityState={{ disabled: true }}>
            <Text style={{ color: '#000000' }}>d</Text>
          </View>
          <View style={{ opacity: 0 }}>
            <Text style={{ color: '#000000' }}>gone</Text>
          </View>
        </>
      )
    ).toMatchObject([
      { text: 'p', ratio: 21, disabled: false },
      { text: 'd', ratio: 21, disabled: true },
    ])
  })
})
