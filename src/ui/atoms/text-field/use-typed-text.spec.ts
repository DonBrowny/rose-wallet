import { act, renderHook } from '@testing-library/react-native'
import { useTypedText } from './use-typed-text'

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
})
