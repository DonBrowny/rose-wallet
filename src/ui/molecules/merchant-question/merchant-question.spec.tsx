import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './merchant-question.stories'

const { Playground, States } = composeStories(stories)

it.each([
  ['Yes, same as Swiggy', 'same'],
  ['No, not Swiggy', 'different'],
])('gives "%s" as %s', async (name, answer) => {
  const onAnswer = jest.fn()
  await render(
    <stories.default.component
      {...stories.default.args}
      onAnswer={onAnswer}
    />
  )

  await fireEvent.press(screen.getByRole('button', { name }))
  expect(onAnswer.mock.calls).toEqual([[answer]])
})

it('says the answer after Yes, and asks again after Change', async () => {
  await render(<Playground />)

  await fireEvent.press(screen.getByRole('button', { name: 'Yes, same as Swiggy' }))
  expect(screen.getByText('Same as Swiggy')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'No, not Swiggy' })).toBeNull()

  await fireEvent.press(screen.getByRole('button', { name: 'Change, same as Swiggy' }))
  expect(screen.getByText('Same as Swiggy?')).toBeTruthy()
})

it('shows a long name whole', async () => {
  await render(<States />)
  expect(screen.getByText('Same as Sunrise Dairy and Milk Products Cooperative?')).toBeTruthy()
})
