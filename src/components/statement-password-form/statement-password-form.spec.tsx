import { fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import { StatementPasswordForm } from './statement-password-form'

describe('StatementPasswordForm', () => {
  it('submits the password typed', async () => {
    const onSubmit = jest.fn()
    const { getByTestId, getByText } = await render(
      <StatementPasswordForm
        fileName='statement.xlsx'
        wrongPassword={false}
        onSubmit={onSubmit}
        onCancel={jest.fn()}
      />
    )

    await fireEvent.press(getByText('Open'))
    expect(onSubmit).not.toHaveBeenCalled()

    await fireEvent.changeText(getByTestId('statement-password'), 'secret')
    await fireEvent.press(getByText('Open'))
    expect(onSubmit).toHaveBeenCalledWith('secret')
  })

  it('says when the password was wrong', async () => {
    const { getByText } = await render(
      <StatementPasswordForm
        fileName='statement.xlsx'
        wrongPassword
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
      />
    )

    expect(getByText('That password is not correct.')).toBeTruthy()
  })

  it('cancels', async () => {
    const onCancel = jest.fn()
    const { getByText } = await render(
      <StatementPasswordForm
        fileName='statement.xlsx'
        wrongPassword={false}
        onSubmit={jest.fn()}
        onCancel={onCancel}
      />
    )

    await fireEvent.press(getByText('Cancel'))
    expect(onCancel).toHaveBeenCalled()
  })
})
