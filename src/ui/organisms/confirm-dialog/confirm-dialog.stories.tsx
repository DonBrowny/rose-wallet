import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { TriangleAlert, Undo2 } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ConfirmDialog, type ConfirmDialogProps } from './confirm-dialog'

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
      'This deletes all your data on this phone: transactions, message formats, categories and settings. It can’t be undone.',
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

const storyStyles = StyleSheet.create((theme) => ({
  demo: {
    gap: theme.spacing.xs,
    alignItems: 'flex-start',
  },
}))
