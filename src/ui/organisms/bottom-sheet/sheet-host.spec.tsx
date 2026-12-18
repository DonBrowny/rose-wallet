import { BottomSheetModalProvider } from '@gorhom/bottom-sheet'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import { BottomSheet } from './bottom-sheet'
import * as stories from './bottom-sheet.stories'
import { BehindSheets, SheetHost } from './sheet-host'

const { Playground } = composeStories(stories)

function Screen({ visible }: { visible: boolean }) {
  return (
    <>
      <Text>Behind the sheet</Text>
      <BottomSheet
        visible={visible}
        onClose={() => {}}
      >
        <Text>Body</Text>
      </BottomSheet>
    </>
  )
}

function behindSheets() {
  return screen.getAllByTestId('behind-sheets', { includeHiddenElements: true })[0]
}

describe('SheetHost', () => {
  it('shows its screens to TalkBack while no sheet is open', async () => {
    await render(
      <SheetHost>
        <Screen visible={false} />
      </SheetHost>
    )

    expect(behindSheets().props.importantForAccessibility).toBe('auto')
    expect(screen.getByText('Behind the sheet')).toBeTruthy()
  })

  it('hides its screens from TalkBack while a sheet is open, and shows them again when it closes', async () => {
    const { rerender } = await render(
      <SheetHost>
        <Screen visible />
      </SheetHost>
    )

    expect(behindSheets().props.importantForAccessibility).toBe('no-hide-descendants')
    expect(behindSheets().props.accessibilityElementsHidden).toBe(true)
    expect(screen.queryByText('Behind the sheet')).toBeNull()

    await rerender(
      <SheetHost>
        <Screen visible={false} />
      </SheetHost>
    )
    expect(behindSheets().props.importantForAccessibility).toBe('auto')
    expect(screen.getByText('Behind the sheet')).toBeTruthy()
  })

  it('keeps its view, so Android gets the setting', async () => {
    await render(
      <SheetHost>
        <Screen visible={false} />
      </SheetHost>
    )

    expect(behindSheets().props.collapsable).toBe(false)
  })

  it('does not hide its screens for a sheet that presents in another provider', async () => {
    // As in the gallery: Storybook's own provider sits inside the app's SheetHost, and its sheets
    // do not cover the app's screens.
    await render(
      <SheetHost>
        <BottomSheetModalProvider>
          <Screen visible />
        </BottomSheetModalProvider>
      </SheetHost>
    )

    expect(behindSheets().props.importantForAccessibility).toBe('auto')
  })
})

describe('BehindSheets', () => {
  it('hides what it wraps while a sheet of its provider is open', async () => {
    await render(
      <BottomSheetModalProvider>
        <BehindSheets>
          <Screen visible />
        </BehindSheets>
      </BottomSheetModalProvider>
    )

    expect(behindSheets().props.importantForAccessibility).toBe('no-hide-descendants')
  })

  it('does nothing outside a provider, where no sheet can present', async () => {
    await render(
      <BehindSheets>
        <Screen visible />
      </BehindSheets>
    )

    expect(behindSheets().props.importantForAccessibility).toBe('auto')
  })

  it('wraps the BottomSheet stories, so the story behind an open sheet is hidden too', async () => {
    // In the gallery, Storybook's provider is above the story.
    await render(
      <BottomSheetModalProvider>
        <Playground />
      </BottomSheetModalProvider>
    )
    expect(behindSheets().props.importantForAccessibility).toBe('auto')

    await fireEvent.press(screen.getByRole('button', { name: 'Open the sheet' }))
    expect(behindSheets().props.importantForAccessibility).toBe('no-hide-descendants')
  })
})
