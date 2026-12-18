import { render } from '@testing-library/react-native'
import React from 'react'
import { SettingsItem } from './settings-item'

describe('SettingsItem', () => {
  it('renders header and subHeader text', async () => {
    const { getByText } = await render(
      <SettingsItem
        header='Title'
        subHeader='Subtitle'
      />
    )
    expect(getByText('Title')).toBeTruthy()
    expect(getByText('Subtitle')).toBeTruthy()
  })

  it('renders the chevron icon with testID', async () => {
    const { getAllByTestId } = await render(
      <SettingsItem
        header='A'
        subHeader='B'
      />
    )
    // The chevron is decorative: Lucide marks it aria-hidden.
    const chevrons = getAllByTestId('chevron-right', { includeHiddenElements: true })
    expect(chevrons.length).toBeGreaterThanOrEqual(1)
  })
})
