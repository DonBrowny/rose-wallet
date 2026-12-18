import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { SOURCES } from '@/theme/expense-tokens'
import { Button } from '@/ui/atoms/button/button'
import { Chip } from '@/ui/atoms/chip/chip'
import { Text } from '@/ui/atoms/text/text'
import { TextField } from '@/ui/atoms/text-field/text-field'
import { SheetOption } from '@/ui/molecules/sheet-option/sheet-option'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { BottomSheet, type BottomSheetProps } from './bottom-sheet'
import { BehindSheets } from './sheet-host'

const meta = {
  title: 'Organisms/BottomSheet',
  component: BottomSheet,
  args: {
    visible: false,
    onClose: () => {},
    label: 'August budget',
    title: '',
  },
  argTypes: {
    visible: { control: false },
    children: { control: false },
    actions: { control: false },
    scrollable: { control: false },
  },
  // The sheets present in Storybook's own BottomSheetModalProvider, over the whole gallery. This hides
  // the story behind an open sheet from TalkBack, as SheetHost hides the screens in the app.
  decorators: [
    (Story) => (
      <BehindSheets>
        <Story />
      </BehindSheets>
    ),
  ],
} satisfies Meta<typeof BottomSheet>

export default meta

type Story = StoryObj<typeof meta>

interface DemoProps extends Omit<BottomSheetProps, 'visible' | 'onClose' | 'actions' | 'children'> {
  /** The label of the button that opens the sheet. */
  open: string
  /** Gives the sheet Cancel and this action. */
  confirm?: string
  children?: (close: () => void) => ReactNode
}

// A button that opens the sheet, and a count of how it was closed.
function Demo({ open, confirm, children, ...props }: DemoProps) {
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
      <BottomSheet
        {...props}
        visible={visible}
        onClose={close('swipe, scrim or Back')}
        actions={
          confirm
            ? {
                secondary: { label: 'Cancel', onPress: close('Cancel') },
                primary: { label: confirm, onPress: close(confirm) },
              }
            : undefined
        }
      >
        {children?.(close('an option'))}
      </BottomSheet>
    </View>
  )
}

/** Change the label and title in the controls panel, then open the sheet. */
export const Playground: Story = {
  render: (args) => (
    <Demo
      open='Open the sheet'
      label={args.label}
      title={args.title || undefined}
      confirm='Save budget'
    >
      {() => (
        <Text
          variant='caption'
          tone='muted'
        >
          Swipe down, tap the scrim, press Back or tap Cancel to close.
        </Text>
      )}
    </Demo>
  ),
}

function AddExpenseDemo() {
  return (
    <Demo
      open='Add an expense'
      label='Add an expense'
    >
      {(close) => (
        <View style={storyStyles.options}>
          <SheetOption
            icon={SOURCES.manual.icon}
            title='Type it in'
            description='Cash, splits, anything the bank misses'
            onPress={close}
          />
          <SheetOption
            icon={SOURCES.sms.icon}
            title='Scan messages'
            description='3 new bank alerts waiting'
            onPress={close}
          />
          <SheetOption
            icon={SOURCES.statement.icon}
            title='Import a statement'
            description='Excel or CSV, read on this phone'
            onPress={close}
          />
        </View>
      )}
    </Demo>
  )
}

function KeyboardDemo() {
  return (
    <Demo
      open='Edit the budget'
      label='August budget'
      confirm='Save budget'
    >
      {() => (
        <View style={storyStyles.options}>
          <TextField
            label='Monthly budget'
            defaultValue='60000'
            keyboardType='number-pad'
          />
          <View style={storyStyles.chips}>
            <Chip
              label='₹40,000'
              tabular
            />
            <Chip
              label='₹60,000'
              tabular
              selected
            />
            <Chip
              label='₹85,000'
              tabular
            />
          </View>
        </View>
      )}
    </Demo>
  )
}

function TitleDemo() {
  return (
    <Demo
      open='Recategorise'
      label='Recategorise · SUNRISE DAIRY'
      title='Move to a category'
      confirm='Move to Groceries'
    >
      {() => (
        <View style={storyStyles.chips}>
          <Chip label='Food & dining' />
          <Chip
            label='Groceries'
            selected
          />
          <Chip label='Transport' />
          <Chip label='Bills' />
        </View>
      )}
    </Demo>
  )
}

/** Screen 05: a label and three options, no action pair. */
export const AddExpense: Story = {
  render: () => <AddExpenseDemo />,
}

/**
 * Screen 06's frame, with a text field: the sheet must stay above the keyboard. TextField types into
 * the sheet's own input inside a BottomSheet, which is what moves the sheet.
 */
export const WithKeyboard: Story = {
  render: () => <KeyboardDemo />,
}

/** Screen 60's frame: label, title, content and Cancel with one action. */
export const WithTitle: Story = {
  render: () => <TitleDemo />,
}

function ScrollableDemo() {
  return (
    <Demo
      open='A long list'
      label='Recategorise · SUNRISE DAIRY'
      title='Move to a category'
      confirm='Move'
      scrollable
    >
      {() => (
        <View style={storyStyles.options}>
          {Array.from({ length: 24 }, (_, index) => (
            <Chip
              key={index}
              label={`Category ${index + 1}`}
            />
          ))}
        </View>
      )}
    </Demo>
  )
}

/** A body taller than the screen: the sheet stops below the status bar and its content scrolls. */
export const Scrollable: Story = {
  render: () => <ScrollableDemo />,
}

/** Every form, one under another. */
export const Forms: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='label · options (05)'>
        <AddExpenseDemo />
      </StorySection>
      <StorySection title='label · content · actions (06)'>
        <KeyboardDemo />
      </StorySection>
      <StorySection title='label · title · content · actions (60)'>
        <TitleDemo />
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  demo: {
    gap: theme.spacing.xs,
    alignItems: 'flex-start',
  },
  options: {
    gap: theme.spacing.xs,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
  },
}))
