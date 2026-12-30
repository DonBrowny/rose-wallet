import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import { BottomSheet } from '@/ui/organisms/bottom-sheet/bottom-sheet'
import { BehindSheets } from '@/ui/organisms/bottom-sheet/sheet-host'
import { combineQuestion } from '@/utils/merchant/combine-message'
import type { Meta, StoryObj } from '@storybook/react-native'
import { GitMerge, TriangleAlert, Undo2 } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ConfirmCard, ConfirmDialog, type ConfirmDialogProps } from './confirm-dialog'

type DialogContent = Pick<ConfirmDialogProps, 'title' | 'message' | 'confirmLabel' | 'destructive' | 'icon'>

// The four dialogs the screens draw.
const dialogs: Record<string, DialogContent> = {
  'Delete expense (61)': {
    title: 'Delete expense?',
    message: 'Delete this expense of ₹560 from SUNRISE DAIRY? It comes off your totals straight away.',
    confirmLabel: 'Delete',
    destructive: true,
  },
  'Delete template (51)': {
    title: 'Delete this template?',
    message:
      'Rose goes back to the built-in HDFC savings account for statements from this bank. Expenses already imported stay.',
    confirmLabel: 'Delete',
    destructive: true,
  },
  'Undo import (53)': {
    title: 'Undo this import?',
    message:
      'This removes the 30 transactions it added. Transactions Rose already had stay. You can import the file again later.',
    confirmLabel: 'Undo import',
    destructive: true,
    icon: Undo2,
  },
  'Reset app (56)': {
    title: 'Reset app?',
    message:
      'This deletes all your data on this phone: transactions with their screenshots and receipts, message formats, categories and settings. It can’t be undone.',
    confirmLabel: 'Reset',
    destructive: true,
    icon: TriangleAlert,
  },
}

// A button that opens the dialog, and what closed it last.
function Demo({ open, ...content }: DialogContent & { open: string }) {
  const [visible, setVisible] = useState(false)
  const [last, setLast] = useState('not opened yet')
  const close = (how: string) => () => {
    setVisible(false)
    setLast(how)
  }

  return (
    <View style={storyStyles.demo}>
      <Button
        kind='secondary'
        label={open}
        onPress={() => setVisible(true)}
      />
      <Text
        variant='caption'
        tone='muted'
      >
        {`Last closed: ${last}`}
      </Text>
      <ConfirmDialog
        testID='confirm-demo'
        {...content}
        visible={visible}
        onClose={close('Cancel, scrim or Back')}
        onConfirm={close(content.confirmLabel)}
      />
    </View>
  )
}

const meta = {
  title: 'Organisms/ConfirmDialog',
  component: ConfirmDialog,
  args: {
    visible: false,
    onClose: () => {},
    onConfirm: () => {},
    ...dialogs['Delete expense (61)'],
  },
  argTypes: {
    visible: { control: false },
    icon: { control: false },
  },
} satisfies Meta<typeof ConfirmDialog>

export default meta

type Story = StoryObj<typeof meta>

/** Change the text and the kind in the controls panel, then open the dialog. */
export const Playground: Story = {
  render: (args) => (
    <Demo
      open='Open the dialog'
      title={args.title}
      message={args.message}
      confirmLabel={args.confirmLabel}
      destructive={args.destructive}
    />
  ),
}

/** The four destructive dialogs of the screens. */
export const Destructive: Story = {
  render: () => (
    <StoryScroll>
      {Object.entries(dialogs).map(([name, content]) => (
        <StorySection
          key={name}
          title={name}
        >
          <Demo
            open={name}
            {...content}
          />
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/**
 * A dialog whose action destroys nothing (design answer on #139): a surfaceSelected tile with a
 * brandLink icon, Cancel, and one primary button labelled with a verb ("Skip tour", not "OK"). The
 * icon is optional.
 */
export const Plain: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='with the icon'>
        <Demo
          open='Plain dialog'
          title='Skip the tour?'
          message='You can see it again from Settings › Show the tour again.'
          confirmLabel='Skip tour'
        />
      </StorySection>
      <StorySection title='without an icon'>
        <Demo
          open='Plain dialog, no icon'
          title='Skip the tour?'
          message='You can see it again from Settings › Show the tour again.'
          confirmLabel='Skip tour'
          icon={null}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** The dialogs' cards, laid out as the layer does on a phone 360 dp wide: every other use of the dialog looks like one. */
export const Cards: Story = {
  render: () => (
    <View
      testID='confirm-cards-frame'
      style={storyStyles.cards}
    >
      {[dialogs['Delete expense (61)'], dialogs['Reset app (56)'], { ...dialogs['Undo import (53)'], icon: null }].map(
        (content) => (
          <ConfirmCard
            key={content.title}
            {...content}
            onClose={() => {}}
            onConfirm={() => {}}
          />
        )
      )}
    </View>
  ),
}

const LONG_DIALOG: DialogContent = {
  ...combineQuestion({
    kept: { name: 'SUNRISE ORGANIC DAIRY AND FARM PRODUCTS PVT LTD INDIRANAGAR', setting: { categoryId: 1 } },
    removed: { name: 'SUNRISE ORGANIC DAIRY AND FARM PRODUCTS BANGALORE EAST', count: 12345, setting: 'always-ask' },
    categoryName: () => 'Weekend trips with the family',
  }),
  confirmLabel: 'Combine',
  destructive: true,
  icon: GitMerge,
}

/** Two long names in less room than they need, at 360 dp: the text scrolls, and the buttons stay in sight. */
export const LongNames: Story = {
  render: () => (
    <View
      testID='confirm-long-frame'
      style={storyStyles.small}
    >
      <ConfirmCard
        {...LONG_DIALOG}
        testID='confirm-long'
        onClose={() => {}}
        onConfirm={() => {}}
      />
    </View>
  ),
}

/** The same dialog over the whole screen: for the largest text sizes. */
export const LongNamesOpen: Story = {
  render: () => (
    <Demo
      open='Combine two long names'
      {...LONG_DIALOG}
    />
  ),
}

// A sheet with a delete button that asks first: the dialog opens over the open sheet.
function OverSheetDemo() {
  const [isSheetOpen, setSheetOpen] = useState(false)
  const [isDialogOpen, setDialogOpen] = useState(false)
  const [last, setLast] = useState('nothing yet')

  function closeDialog() {
    setDialogOpen(false)
    setLast('dialog closed (Cancel, scrim or Back); the sheet stays')
  }

  function confirmDelete() {
    setDialogOpen(false)
    setSheetOpen(false)
    setLast('Delete: dialog and sheet closed')
  }

  return (
    <View style={storyStyles.demo}>
      <Button
        kind='secondary'
        label='Open the expense sheet'
        onPress={() => setSheetOpen(true)}
      />
      <Text
        variant='caption'
        tone='muted'
      >
        {`Last: ${last}`}
      </Text>
      <BottomSheet
        visible={isSheetOpen}
        onClose={() => {
          setSheetOpen(false)
          setLast('sheet closed')
        }}
        label='SUNRISE DAIRY · ₹560'
      >
        <Button
          kind='destructive'
          label='Delete expense'
          onPress={() => setDialogOpen(true)}
          fullWidth
        />
      </BottomSheet>
      <ConfirmDialog
        {...dialogs['Delete expense (61)']}
        visible={isDialogOpen}
        onClose={closeDialog}
        onConfirm={confirmDelete}
      />
    </View>
  )
}

/**
 * A dialog asked from inside an open BottomSheet: it draws above the sheet, and Back, a scrim tap or
 * Cancel close only the dialog. Delete closes both.
 */
export const OverSheet: Story = {
  decorators: [
    (Story) => (
      <BehindSheets>
        <Story />
      </BehindSheets>
    ),
  ],
  render: () => <OverSheetDemo />,
}

const storyStyles = StyleSheet.create((theme) => ({
  // 24 from the sides, as ModalLayer.
  cards: {
    width: 360,
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
  },
  small: {
    width: 360,
    height: 380,
    justifyContent: 'center',
    padding: theme.spacing.xl,
    backgroundColor: theme.colors.bgScreen,
  },
  demo: {
    gap: theme.spacing.xs,
    alignItems: 'flex-start',
  },
}))
