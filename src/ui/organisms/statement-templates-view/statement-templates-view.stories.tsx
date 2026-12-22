import { HDFC_COPY, LONG_TEMPLATES, templateList, TEMPLATES, UNION_TEMPLATE } from '@/gallery/sample-imports'
import type { UserStatementTemplate } from '@/services/statement-import/statement-templates'
import type { Decorator, Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { StatementTemplatesView } from './statement-templates-view'

const noop = () => {}

const meta = {
  title: 'Organisms/StatementTemplatesView',
  component: StatementTemplatesView,
  args: {
    templates: TEMPLATES,
    onBack: noop,
    onNew: noop,
    onEdit: noop,
    onEditCopy: noop,
    onDelete: noop,
    onCancelDelete: noop,
    onConfirmDelete: noop,
    onRetry: noop,
  },
  parameters: { controls: { include: ['failed'] } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='templates-frame'
        style={storyStyles.frame}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof StatementTemplatesView>

export default meta

type Story = StoryObj<typeof meta>

/** A phone 360 dp wide. */
const narrow: Decorator = (Story) => (
  <View style={storyStyles.narrow}>
    <Story />
  </View>
)

/** Delete asks here, and Cancel closes the dialog. */
export const Playground: Story = {
  render: function Asking(args) {
    const [confirming, setConfirming] = useState<UserStatementTemplate | null>(null)
    return (
      <StatementTemplatesView
        {...args}
        confirmingDelete={confirming}
        onDelete={setConfirming}
        onCancelDelete={() => setConfirming(null)}
        onConfirmDelete={() => setConfirming(null)}
      />
    )
  },
}

/** 49: a copy that replaces a built-in template, a template of the user's own, and the built-in ones. */
export const Templates: Story = {}

/** 51: deleting a copy, so the built-in template takes over again. */
export const DeleteCopy: Story = { args: { confirmingDelete: HDFC_COPY } }

/** Deleting a template of the user's own: nothing takes over. */
export const DeleteOwn: Story = { args: { confirmingDelete: UNION_TEMPLATE } }

/** While a template is deleted, its buttons wait. */
export const Deleting: Story = { args: { deletingRowId: UNION_TEMPLATE.rowId } }

/** No templates of the user's own yet: every built-in one can be copied. */
export const NoneYet: Story = { args: { templates: templateList([]) } }

/** Long names on a phone 360 dp wide. */
export const Narrow: Story = { args: { templates: LONG_TEMPLATES }, decorators: [narrow] }

/** While they load. */
export const Loading: Story = { args: { templates: undefined } }

/** They could not be loaded. */
export const Failed: Story = { args: { templates: undefined, failed: true } }

const storyStyles = StyleSheet.create({
  frame: {
    height: 760,
  },
  narrow: {
    flex: 1,
    width: 360,
  },
})
