import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import { FooterActionBar } from '@/ui/molecules/footer-action-bar/footer-action-bar'
import type { Meta, StoryObj } from '@storybook/react-native'
import { Inbox } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Toast } from './toast'
import { useFooterHeight } from './toast-footer'
import { showToast, ToastHost } from './toast-host'
import { styles as toastStyles, type ToastTone } from './toast.styles'

const tones: ToastTone[] = ['info', 'warning']

const sampleMessage: Record<ToastTone, string> = {
  info: '5 expenses imported from statement',
  warning: 'This takes you over today’s safe amount',
}

const meta = {
  title: 'Molecules/Toast',
  component: Toast,
  args: {
    message: sampleMessage.info,
    tone: 'info',
  },
  argTypes: {
    tone: { control: 'select', options: tones },
    icon: { control: false },
    action: { control: false },
    onDismiss: { control: false },
  },
} satisfies Meta<typeof Toast>

export default meta

type Story = StoryObj<typeof meta>

/** Change the message and tone in the controls panel. */
export const Playground: Story = {}

/** Info and warning: both inverted, the tone picks the icon. */
export const Tones: Story = {
  render: () => (
    <StoryScroll>
      {tones.map((tone) => (
        <StorySection
          key={tone}
          title={tone}
        >
          <Toast
            tone={tone}
            message={sampleMessage[tone]}
          />
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** A message over two lines, an icon of the caller's, and an action. */
export const Variants: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='long message'>
        <Toast message='12 expenses imported from HDFC-Aug-2026.xlsx. 3 were already in Rose and were skipped.' />
      </StorySection>
      <StorySection title='own icon'>
        <Toast
          icon={Inbox}
          message='3 messages read on this phone'
        />
      </StorySection>
      <StorySection title='with an action'>
        <Toast
          message='Expense deleted'
          action={{ label: 'Undo', onPress: () => {} }}
        />
      </StorySection>
    </StoryScroll>
  ),
}

function HostDemo() {
  return (
    <View style={storyStyles.screen}>
      <View style={storyStyles.buttons}>
        <Button
          kind='secondary'
          label='Show a toast (4 s)'
          onPress={() => showToast({ message: sampleMessage.info })}
        />
        <Button
          kind='secondary'
          label='Show one with Undo (8 s)'
          onPress={() => showToast({ message: 'Expense deleted', action: { label: 'Undo', onPress: () => {} } })}
        />
      </View>
      <FooterActionBar primary={{ label: 'Save expense', onPress: () => {} }} />
      <ToastHost />
    </View>
  )
}

/**
 * ToastHost: one toast at a time, 20 from the sides, 16 above the footer, or above the navigation bar without one.
 * Hold a finger on a toast to keep it. Try it with TalkBack on.
 */
export const Host: Story = {
  render: () => <HostDemo />,
}

const FRAME_HEIGHT = 320

// A toast that does not time out, where ToastHost puts it: 16 above the real footer's own height.
function ToastOverFooter({ message, children }: { message: string; children: ReactNode }) {
  const footerHeight = useFooterHeight()

  return (
    <View
      testID='toast-frame'
      style={storyStyles.frame}
    >
      {children}
      <View style={toastStyles.host(footerHeight, FRAME_HEIGHT)}>
        <Toast
          message={message}
          action={{ label: 'Undo', onPress: () => {} }}
        />
      </View>
    </View>
  )
}

/** A toast that stayed while the next screen opened: above that screen's buttons, so both can be tapped (#184). */
export const AboveFooter: Story = {
  render: () => (
    <ToastOverFooter message='Format ignored'>
      <FooterActionBar
        secondary={{ label: 'Stop using' }}
        primary={{ label: 'Done' }}
      />
    </ToastOverFooter>
  ),
}

/** A long message and a footer with a line of its own: the toast grows upwards. */
export const LongAboveFooter: Story = {
  render: () => (
    <ToastOverFooter message='12 expenses imported from HDFC-Aug-2026.xlsx. 3 were already in Rose and were skipped.'>
      <FooterActionBar
        secondary={{ label: 'Back' }}
        primary={{ label: 'Next', disabled: true }}
      >
        <Text
          variant='caption'
          tone='muted'
          align='center'
        >
          Pick the column with the amount to go on
        </Text>
      </FooterActionBar>
    </ToastOverFooter>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  screen: {
    flex: 1,
    justifyContent: 'space-between',
  },
  // The narrowest phone, and a fixed height: the room Storybook leaves can change.
  frame: {
    width: 360,
    height: FRAME_HEIGHT,
    margin: -16,
    justifyContent: 'flex-end',
    backgroundColor: theme.colors.bgScreen,
  },
  buttons: {
    gap: theme.spacing.xs,
    padding: theme.spacing.lg,
    alignItems: 'flex-start',
  },
}))
