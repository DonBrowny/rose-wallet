import { getIcon } from '@/test-utils/host-queries'
import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { ShieldCheck, WalletMinimal } from 'lucide-react-native'
import { ABOUT_PRIVACY } from './about-view'
import * as stories from './about-view.stories'

const { Playground, About, Narrow } = composeStories(stories)

describe('AboutView', () => {
  it('shows the name and the version, read as one', async () => {
    await render(<About />)

    expect(screen.getByRole('header', { name: 'About Rose Wallet' })).toBeTruthy()
    expect(screen.getByText('Version 1.3.0')).toBeTruthy()
    expect(screen.getByTestId('about-version').props.accessibilityLabel).toBe('Rose Wallet, version 1.3.0')
    expect(getIcon(WalletMinimal).props.stroke).toBe(light.colors.actionPrimaryFg)
  })

  it('lists what Rose does (55)', async () => {
    await render(<About />)

    for (const feature of [
      'Reads bank SMS when you ask',
      'Reminds you to scan, when you turn it on',
      'Imports Excel and CSV statements',
      'Reads payment screenshots you share',
      'Monthly budget with a daily pace',
      'Categories that learn from your choices',
      'Learns each bank’s message formats',
    ]) {
      expect(screen.getByText(feature)).toBeTruthy()
    }
  })

  it('says how the data stays private, and promises no export until there is one (#111)', async () => {
    await render(<About />)

    expect(screen.getByRole('header', { name: 'Privacy' })).toBeTruthy()
    expect(screen.getByText(ABOUT_PRIVACY)).toBeTruthy()
    expect(ABOUT_PRIVACY).toContain(
      'They and your receipts are left out of Android’s backup, and deleted with their expense.'
    )
    expect(ABOUT_PRIVACY).toMatch(
      /Export your expenses as a CSV file from History, or delete everything at any moment from Settings\.$/
    )
    expect(getIcon(ShieldCheck)).toBeTruthy()
  })

  it('goes back', async () => {
    const onBack = jest.fn()
    await render(<About onBack={onBack} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))

    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['Playground', Playground],
    ['Narrow', Narrow],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.getByText(/^Version /)).toBeTruthy()
  })
})
