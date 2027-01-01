import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './format-derived-view.stories'

const {
  InUse,
  Ignored,
  CannotRead,
  NoMessages,
  CannotOpen,
  Narrow,
  NoKind,
  Loading,
  Failed,
  RoseApproved,
  StoppedReading,
} = composeStories(stories)

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

describe('FormatDerivedView', () => {
  it('shows the template with its tagged parts', async () => {
    await render(<InUse />)

    expect(screen.getByRole('header', { name: 'Card spend' })).toBeTruthy()
    expect(screen.getByText('HDFC Bank')).toBeTruthy()
    expect(screen.getByText('In use')).toBeTruthy()
    expect(
      screen.getByLabelText(
        'HDFC Bank: Rs Amount spent on Card any value at Merchant on any value Avl bal Rs any value'
      )
    ).toBeTruthy()
    expect(screen.getByText(/^Built from the three examples you tagged\./)).toBeTruthy()
  })

  it('shows three messages with what was read from each, and where the text is kept', async () => {
    await render(<InUse />)

    expect(screen.getByLabelText('Messages in this format, 3 of 37')).toBeTruthy()
    expect(screen.queryByText('No messages in this format yet.')).toBeNull()
    expect(screen.getByText('₹2,140.00 · BIGBASKET')).toBeTruthy()
    expect(screen.getByText('₹1,640.00 · NYKAA RETAIL')).toBeTruthy()
    expect(screen.getByText('₹398.00 · DECATHLON KOR')).toBeTruthy()
    expect(screen.getByText('Message text stays encrypted on this phone.')).toBeTruthy()
  })

  it('has Redo at the top, and Stop using and Done at the foot', async () => {
    const onRedo = jest.fn()
    const onStopUsing = jest.fn()
    const onBack = jest.fn()
    await render(
      <InUse
        onRedo={onRedo}
        onStopUsing={onStopUsing}
        onBack={onBack}
      />
    )

    await press('Redo')
    await press('Stop using')
    await press('Done')
    await press('Back')

    expect(onRedo).toHaveBeenCalledTimes(1)
    expect(onStopUsing).toHaveBeenCalledTimes(1)
    expect(onBack).toHaveBeenCalledTimes(2)
    expect(screen.queryByText('Bring back')).toBeNull()
  })

  it('offers a way back for an ignored format, and no Redo', async () => {
    const onBringBack = jest.fn()
    await render(<Ignored onBringBack={onBringBack} />)

    expect(screen.getByText('Ignored')).toBeTruthy()
    expect(screen.queryByText('Redo')).toBeNull()
    expect(screen.queryByText('Stop using')).toBeNull()
    expect(screen.queryByText(/you tagged/)).toBeNull()
    await press('Bring back')
    expect(onBringBack).toHaveBeenCalledTimes(1)
  })

  it('says when it cannot read a message', async () => {
    await render(<CannotRead />)

    expect(screen.getByText('Rose can’t read this message')).toBeTruthy()
    expect(screen.queryByTestId('format-sample-0-message-amount')).toBeNull()
    expect(screen.getByTestId('format-sample-1-message-amount')).toBeTruthy()
    expect(screen.getByText(/^Built from the example you tagged\./)).toBeTruthy()
  })

  it('shows a format without messages', async () => {
    await render(<NoMessages />)

    expect(screen.getByRole('header', { name: 'Messages in this format' })).toBeTruthy()
    expect(screen.getByText('No messages in this format yet.')).toBeTruthy()
    expect(screen.queryByText(/ of 0$/)).toBeNull()
    expect(screen.getByText('Unknown sender')).toBeTruthy()
  })

  it('says so when it cannot open the messages, without a count', async () => {
    await render(<CannotOpen />)

    expect(screen.getByRole('header', { name: 'Messages in this format' })).toBeTruthy()
    expect(screen.getByText('Rose couldn’t open these messages.')).toBeTruthy()
    expect(screen.queryByText('No messages in this format yet.')).toBeNull()
  })

  it('has the name of the sender as its title when the words say no kind, and says no examples are kept', async () => {
    await render(<NoKind />)

    expect(screen.getByRole('header', { name: 'THEVERYLONGCOOPERATIVEBANKNAME' })).toBeTruthy()
    expect(screen.getByText('Built from examples you tagged earlier.')).toBeTruthy()
  })

  it('counts large numbers', async () => {
    await render(<Narrow />)

    expect(screen.getByLabelText('Messages in this format, 1 of 1,28,450')).toBeTruthy()
  })

  it('shows skeleton blocks while it loads, with a way back', async () => {
    await render(<Loading />)

    expect(screen.getByLabelText('Loading the message format')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy()
  })

  it('offers to try again when it cannot be loaded', async () => {
    const onRetry = jest.fn()
    await render(<Failed onRetry={onRetry} />)

    expect(screen.queryByText('Done')).toBeNull()
    await press('Try again')
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('says how a format Rose approved by itself came into use, with Ask me again in place of Stop using (#282)', async () => {
    const onAskAgain = jest.fn()
    const onStopUsing = jest.fn()
    await render(
      <RoseApproved
        onAskAgain={onAskAgain}
        onStopUsing={onStopUsing}
      />
    )

    expect(screen.getByText('In use')).toBeTruthy()
    expect(screen.getByText('Rose uses this format because you added 3 expenses that it had read right.')).toBeTruthy()
    expect(screen.queryByText(/you tagged/)).toBeNull()
    expect(screen.queryByText('Format derived from your examples')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Stop using' })).toBeNull()
    await press('Redo')
    await press('Ask me again')
    expect(onAskAgain).toHaveBeenCalledTimes(1)
    expect(onStopUsing).not.toHaveBeenCalled()
  })

  it('says when it can’t read its newest messages, and names Redo (#283)', async () => {
    const onRedo = jest.fn()
    await render(<StoppedReading onRedo={onRedo} />)

    expect(screen.getByText('In use')).toBeTruthy()
    expect(
      screen.getByText('Rose can’t read the newest 3 messages in this format. Tap Redo to teach it the new words.')
    ).toBeTruthy()
    expect(screen.queryByText(/you tagged/)).toBeNull()
    await press('Redo')
    expect(onRedo).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Stop using' })).toBeTruthy()
  })
})
