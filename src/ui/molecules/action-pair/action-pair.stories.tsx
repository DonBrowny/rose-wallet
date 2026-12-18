import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ActionPair, type ActionPairButton, type ActionPairSplit } from './action-pair'

const meta = {
  title: 'Molecules/ActionPair',
  component: ActionPair,
  args: {
    primary: { label: 'Save budget' },
    secondary: { label: 'Cancel' },
  },
} satisfies Meta<typeof ActionPair>

export default meta

type Story = StoryObj<typeof meta>

/** Change the labels in the controls panel. Tap a button to count presses. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [presses, setPresses] = useState(0)
    const count = presses ? ` · ${presses}` : ''

    return (
      <ActionPair
        primary={{ ...args.primary, label: `${args.primary.label}${count}`, onPress: () => setPresses((n) => n + 1) }}
        secondary={args.secondary}
      />
    )
  },
}

/** The pairs the screens use: a sheet, a destructive dialog, a footer with one button. The action takes 1.3 of the row. */
export const Pairs: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='cancel · primary (06)'>
        <ActionPair
          secondary={{ label: 'Cancel' }}
          primary={{ label: 'Save budget' }}
        />
      </StorySection>
      <StorySection title='cancel · destructive (61)'>
        <ActionPair
          secondary={{ label: 'Cancel' }}
          primary={{ label: 'Delete', kind: 'destructive' }}
        />
      </StorySection>
      <StorySection title='one button'>
        <ActionPair primary={{ label: 'Save and import' }} />
      </StorySection>
      <StorySection title='primary disabled'>
        <ActionPair
          secondary={{ label: 'Back' }}
          primary={{ label: 'Next', disabled: true }}
        />
      </StorySection>
    </StoryScroll>
  ),
}

// The gallery pads a story 16 from the screen's sides. Sheets and footers set their buttons 20 from
// the sides, dialogs 44 (24 to the card, 20 inside it), so these frames make each row as wide as it is
// on a phone.
const GALLERY_INSET = 16
const SHEET_INSET = 20
const DIALOG_INSET = 44

interface ScreenPair {
  screens: string
  secondary?: ActionPairButton
  primary: ActionPairButton
  split?: ActionPairSplit
}

const sheetAndFooterPairs: ScreenPair[] = [
  { screens: '06', secondary: { label: 'Cancel' }, primary: { label: 'Save budget' } },
  { screens: '60, 69', secondary: { label: 'Cancel' }, primary: { label: 'Move to Groceries' } },
  { screens: '70, 71', secondary: { label: 'Cancel' }, primary: { label: 'Create and move' } },
  { screens: '38', secondary: { label: 'Done' }, primary: { label: 'See December 2026' } },
  { screens: '47, 48', secondary: { label: 'Back' }, primary: { label: 'Save and import' } },
  { screens: '17', secondary: { label: 'Not an expense' }, primary: { label: 'Next example' } },
  { screens: '40, 41', secondary: { label: 'Choose another file' }, primary: { label: 'Next' }, split: 'even' },
  { screens: '36', primary: { label: 'Import, adding 1 as new' } },
]

const dialogPairs: ScreenPair[] = [
  { screens: '53', secondary: { label: 'Cancel' }, primary: { label: 'Undo import' } },
  { screens: '51, 61', secondary: { label: 'Cancel' }, primary: { label: 'Delete', kind: 'destructive' } },
]

/**
 * The longest labels the screens put in a pair, in rows as wide as a sheet or footer and as a dialog.
 * Check them at 360 dp: a label that does not fit ends in "…".
 */
export const ScreenLabels: Story = {
  render: () => (
    <StoryScroll>
      {sheetAndFooterPairs.map(({ screens, secondary, primary, split }) => (
        <StorySection
          key={screens}
          title={`sheet or footer (${screens})`}
        >
          <View style={storyStyles.sheetRow}>
            <ActionPair
              secondary={secondary}
              primary={primary}
              split={split}
            />
          </View>
        </StorySection>
      ))}
      {dialogPairs.map(({ screens, secondary, primary }) => (
        <StorySection
          key={screens}
          title={`dialog (${screens})`}
        >
          <View style={storyStyles.dialogRow}>
            <ActionPair
              secondary={secondary}
              primary={primary}
            />
          </View>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create({
  sheetRow: {
    marginHorizontal: SHEET_INSET - GALLERY_INSET,
  },
  dialogRow: {
    marginHorizontal: DIALOG_INSET - GALLERY_INSET,
  },
})
