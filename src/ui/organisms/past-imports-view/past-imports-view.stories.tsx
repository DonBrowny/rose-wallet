import type { StatementImport } from '@/db/schema'
import { IMPORTS, ODD_IMPORTS } from '@/gallery/sample-imports'
import type { Decorator, Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { PastImportsView } from './past-imports-view'

const noop = () => {}

const meta = {
  title: 'Organisms/PastImportsView',
  component: PastImportsView,
  args: {
    imports: IMPORTS,
    onBack: noop,
    onUndo: noop,
    onCancelUndo: noop,
    onConfirmUndo: noop,
    onImport: noop,
    onRetry: noop,
  },
  parameters: { controls: { include: ['failed'] } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='imports-frame'
        style={storyStyles.frame}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof PastImportsView>

export default meta

type Story = StoryObj<typeof meta>

/** A phone 360 dp wide. */
const narrow: Decorator = (Story) => (
  <View style={storyStyles.narrow}>
    <Story />
  </View>
)

/** Undo import asks here, and Cancel closes the dialog. */
export const Playground: Story = {
  render: function Asking(args) {
    const [confirming, setConfirming] = useState<StatementImport | null>(null)
    return (
      <PastImportsView
        {...args}
        confirmingUndo={confirming}
        onUndo={setConfirming}
        onCancelUndo={() => setConfirming(null)}
        onConfirmUndo={() => setConfirming(null)}
      />
    )
  },
}

/** 52: three imports, the latest first. */
export const Imports: Story = {}

/** 53: Undo import asks first. */
export const UndoDialog: Story = { args: { confirmingUndo: IMPORTS[0] } }

/** Undoing an import that added nothing. */
export const UndoNothingAdded: Story = { args: { imports: ODD_IMPORTS, confirmingUndo: ODD_IMPORTS[2] } }

/** While an import is undone, its button waits. */
export const Undoing: Story = { args: { undoingId: IMPORTS[0].id } }

/** 54: no imports yet. */
export const Empty: Story = { args: { imports: [] } }

/** One row added, nothing new, no account or dates, and long names, on a phone 360 dp wide. */
export const Narrow: Story = { args: { imports: ODD_IMPORTS }, decorators: [narrow] }

/** While they load. */
export const Loading: Story = { args: { imports: undefined } }

/** They could not be loaded. */
export const Failed: Story = { args: { imports: undefined, failed: true } }

const storyStyles = StyleSheet.create({
  frame: {
    height: 760,
  },
  narrow: {
    flex: 1,
    width: 360,
  },
})
