import { fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import { StatementTemplateChoice } from './statement-template-choice'

describe('StatementTemplateChoice', () => {
  it('lists the templates and passes on the one chosen', async () => {
    const onChoose = jest.fn()
    const { getByText } = await render(
      <StatementTemplateChoice
        templates={[
          { id: 'example-savings', name: 'Example Savings', bank: 'Example Bank' },
          { id: '7', name: 'My card', bank: null },
        ]}
        onChoose={onChoose}
      />
    )

    expect(getByText('Example Bank')).toBeTruthy()
    expect(getByText('Your template')).toBeTruthy()
    await fireEvent.press(getByText('My card'))
    expect(onChoose).toHaveBeenCalledWith('7')
  })
})
