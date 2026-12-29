import { androidKeyboard, sessionEnd } from '@/test-utils/android-keyboard'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router, Stack, type Href } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { useEffect } from 'react'
import { Text, TextInput } from 'react-native'
import { KeyboardSessionEnd } from './keyboard-session'
import { TextField } from './text-field'

// A screen that opens over one with a field: the one below stays mounted, so its field is never removed (#191).

// A covered screen is hidden from TalkBack in this router, so its field is found among the hidden elements.
function field(testID: string) {
  return screen.getByTestId(testID, { includeHiddenElements: true })
}

// The routes are only this spec's, not among the app's typed ones. The view that ends the session comes a task later: the
// router's test library has fake timers.
async function push(path: string) {
  await act(() => router.push(path as Href))
  await act(() => jest.advanceTimersByTime(0))
}

// React Native notes an input the app focuses at once; the focus event comes later.
function FocusedByTheApp() {
  useEffect(() => {
    focused = { testID: 'opened-field' }
  }, [])
  return <TextField testID='opened-field' />
}

const Opened = () => <Text>opened</Text>

// `card` has the field, as SMS review does. `group/nested` is in a stack of its own, as the app's (shared) screens are.
async function openCard() {
  await renderRouter(
    {
      _layout: () => (
        <>
          <Stack />
          <KeyboardSessionEnd />
        </>
      ),
      index: () => <Text>home</Text>,
      card: () => (
        <TextField
          testID='field'
          defaultValue='Pet care'
        />
      ),
      plain: Opened,
      autofocus: () => (
        <TextField
          testID='opened-field'
          autoFocus
        />
      ),
      'by-the-app': FocusedByTheApp,
      'group/_layout': () => <Stack />,
      'group/nested': () => <TextField testID='field' />,
      'group/other': Opened,
      'group/autofocus': () => (
        <TextField
          testID='opened-field'
          autoFocus
        />
      ),
    },
    { initialUrl: '/' }
  )
}

// What React Native keeps: the input with the focus. Jest's TextInput does not tell it.
let focused: unknown = null
let blurTextInput: jest.SpyInstance

beforeEach(() => {
  focused = null
  jest.spyOn(TextInput.State, 'currentlyFocusedInput').mockImplementation(() => focused as never)
  blurTextInput = jest.spyOn(TextInput.State, 'blurTextInput').mockImplementation((input) => {
    if (input === focused) focused = null
  })
})

afterEach(() => jest.restoreAllMocks())

async function focus(testID: string) {
  focused = { testID }
  await fireEvent(field(testID), 'focus')
}

describe('a field on a screen that another one covers', () => {
  it('lets go of the focus and the keyboard’s session, so Android’s Back works on the screen above', async () => {
    await openCard()
    await push('/card')
    await focus('field')
    const before = sessionEnd()

    await push('/plain')

    expect(await screen.findByText('opened')).toBeOnTheScreen()
    expect(blurTextInput).toHaveBeenCalledWith({ testID: 'field' })
    expect(focused).toBeNull()
    expect(sessionEnd()).not.toBeNull()
    expect(sessionEnd()).not.toBe(before)
  })

  it('does so after a blur too: Android stays connected to a blurred field', async () => {
    await openCard()
    await push('/card')
    await focus('field')
    focused = null
    await fireEvent(field('field'), 'blur')
    const before = sessionEnd()

    await push('/plain')

    expect(sessionEnd()).not.toBe(before)
  })

  it.each([
    ['another screen of its own stack', '/group/other'],
    ['a screen of the stack around it', '/plain'],
  ])('in a stack inside the app’s, under %s', async (_, path) => {
    await openCard()
    await push('/group/nested')
    await focus('field')
    const before = sessionEnd()

    await push(path)

    expect(sessionEnd()).not.toBe(before)
  })

  it('closes the keyboard when its views leave the window before the blur arrives', async () => {
    await openCard()
    await push('/card')
    const keyboard = androidKeyboard()
    focused = { testID: 'field' }
    await keyboard.focus('field')
    const before = sessionEnd()

    await push('/plain')
    expect(sessionEnd()).toBe(before)
    await keyboard.cover()
    await keyboard.blurArrives()

    expect(keyboard.isOpen()).toBe(false)
    expect(sessionEnd()).not.toBe(before)
  })

  it('does nothing when it never had the focus', async () => {
    await openCard()
    await push('/card')
    const before = sessionEnd()

    await push('/plain')

    expect(blurTextInput).not.toHaveBeenCalled()
    expect(sessionEnd()).toBe(before)
  })

  it.each([
    ['in the same stack', '/autofocus'],
    ['in a stack that opens with it', '/group/autofocus'],
  ])('leaves the focus to a field of the opening screen that takes it as it mounts, %s', async (_, path) => {
    await openCard()
    await push('/card')
    await focus('field')
    const before = sessionEnd()

    await push(path)

    expect(field('opened-field')).toBeTruthy()
    expect(sessionEnd()).toBe(before)
  })

  it('leaves the focus to a field the opening screen focuses itself', async () => {
    await openCard()
    await push('/card')
    await focus('field')
    const before = sessionEnd()

    await push('/by-the-app')

    expect(focused).toEqual({ testID: 'opened-field' })
    expect(sessionEnd()).toBe(before)
  })

  it('is as it was on the way back, and starts a session again when it is tapped', async () => {
    await openCard()
    await push('/card')
    await focus('field')
    await push('/plain')
    const covered = sessionEnd()

    await act(() => router.back())

    expect(screen.getByTestId('field')).toHaveProp('defaultValue', 'Pet care')
    expect(sessionEnd()).toBe(covered)

    await focus('field')
    expect(sessionEnd()).toBe(covered)
    await push('/plain')
    expect(sessionEnd()).not.toBe(covered)
  })
})
