import { act, renderHook } from '@testing-library/react-native'
import { SETTLE_MS, useTypedText } from './use-typed-text'

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

/** No key for long enough. */
const settle = () => act(() => jest.advanceTimersByTime(SETTLE_MS))

async function setUp(value = '') {
  const onChangeText = jest.fn()
  const hook = await renderHook(({ value }: { value: string }) => useTypedText(value, onChangeText), {
    initialProps: { value },
  })
  return {
    onChangeText,
    text: () => hook.result.current.text,
    type: (text: string) => act(() => hook.result.current.changeText(text)),
    /** The owner's value arrives. */
    answer: (value: string) => hook.rerender({ value }),
  }
}

describe('useTypedText', () => {
  it('shows what is typed at once, before the owner answers', async () => {
    const { text, type, onChangeText } = await setUp()

    await type('P')

    expect(text()).toBe('P')
    expect(onChangeText).toHaveBeenCalledWith('P')
  })

  it('keeps the keys typed while an older value is on its way', async () => {
    const { text, type, answer } = await setUp()

    await type('P')
    await type('Pe')
    await answer('P')
    expect(text()).toBe('Pe')

    await type('Pet')
    await answer('Pet')
    expect(text()).toBe('Pet')
  })

  it('takes a value that was not typed: Clear, or a name put in by the owner', async () => {
    const { text, type, answer } = await setUp('Pet')

    await type('Pets')
    await answer('Pets')
    await answer('')
    expect(text()).toBe('')

    await answer('Groceries')
    expect(text()).toBe('Groceries')
  })

  it('takes a Clear that comes before the owner answered the last key', async () => {
    const { text, type, answer } = await setUp('Pe')

    await type('Pet')
    await answer('')

    expect(text()).toBe('')
  })

  it('takes a value typed before, once it was answered', async () => {
    const { text, type, answer } = await setUp()

    await type('P')
    await answer('P')
    await type('Pe')
    await answer('Pe')
    await answer('P')

    expect(text()).toBe('P')
  })

  it('takes a Clear after a text typed, deleted and typed again was answered once', async () => {
    const { text, type, answer } = await setUp()

    await type('x')
    await type('')
    await type('x')
    await answer('x')
    await settle()
    await answer('')

    expect(text()).toBe('')
  })

  it('takes a Clear that looks like an answer once no key has come for a while', async () => {
    const { text, type, answer } = await setUp()

    await type('x')
    await type('')
    await type('x')
    await answer('x')
    await answer('')
    await settle()

    expect(text()).toBe('')
  })

  it('goes back to the owner’s value when it never changed: a choice made before the first key was answered', async () => {
    const { text, type } = await setUp()

    await type('x')
    await settle()

    expect(text()).toBe('')
  })

  it('waits from the last key, not from the first', async () => {
    const { text, type, answer } = await setUp()

    await type('P')
    await act(() => jest.advanceTimersByTime(SETTLE_MS - 1))
    await type('Pe')
    await act(() => jest.advanceTimersByTime(SETTLE_MS - 1))
    expect(text()).toBe('Pe')

    await answer('Pe')
    await settle()
    expect(text()).toBe('Pe')
  })
})
