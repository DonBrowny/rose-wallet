import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { Button } from '@/ui/atoms/button/button'
import { FooterActionBar } from '@/ui/molecules/footer-action-bar/footer-action-bar'
import type { Meta, StoryObj } from '@storybook/react-native'
import { Inbox } from 'lucide-react-native'
import { useState } from 'react'
import { View, type LayoutChangeEvent } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Toast } from './toast'
import { showToast, ToastHost } from './toast-host'
import type { ToastTone } from './toast.styles'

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
  const [footerHeight, setFooterHeight] = useState(0)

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
        <Button
          kind='secondary'
          label='Show one above the footer'
          onPress={() => showToast({ message: sampleMessage.warning, tone: 'warning', bottomOffset: footerHeight })}
        />
      </View>
      <View onLayout={(event: LayoutChangeEvent) => setFooterHeight(event.nativeEvent.layout.height)}>
        <FooterActionBar primary={{ label: 'Save expense', onPress: () => {} }} />
      </View>
      <ToastHost />
    </View>
  )
}

/**
 * ToastHost: one toast at a time, 20 from the sides, 16 above the navigation bar or the footer.
 * Hold a finger on a toast to keep it. Try it with TalkBack on.
 */
export const Host: Story = {
  render: () => <HostDemo />,
}

const storyStyles = StyleSheet.create((theme) => ({
  screen: {
    flex: 1,
    justifyContent: 'space-between',
  },
  buttons: {
    gap: theme.spacing.xs,
    padding: theme.spacing.lg,
    alignItems: 'flex-start',
  },
}))
