import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { Surface } from '@/ui/atoms/surface/surface'
import { SectionLabel } from '@/ui/molecules/section-label/section-label'
import type { Meta, StoryObj } from '@storybook/react-native'
import {
  FileUp,
  History,
  LayoutTemplate,
  MessageSquareText,
  RotateCcw,
  ShieldCheck,
  Tags,
  Wallet,
} from 'lucide-react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { SettingsRow } from './settings-row'

function noop() {}

const meta = {
  title: 'Molecules/SettingsRow',
  component: SettingsRow,
  args: {
    icon: Wallet,
    title: 'Monthly budget',
    subtitle: '₹60,000 · resets on the 1st',
    tone: 'default',
    framed: true,
    divider: false,
    showPressed: false,
    onPress: noop,
  },
  argTypes: {
    title: { control: 'text' },
    subtitle: { control: 'text' },
    tone: { control: 'select', options: ['default', 'danger'] },
    chevron: { control: 'boolean' },
    framed: { control: 'boolean' },
    divider: { control: 'boolean' },
    showPressed: { control: 'boolean' },
    icon: { control: false },
    badge: { control: 'object' },
    onPress: { control: false },
  },
} satisfies Meta<typeof SettingsRow>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Rows in group cards with hairlines between them, as on Settings (design-handoff/html/screens/12-Settings.html). */
export const InGroup: Story = {
  render: () => (
    <StoryScroll>
      <View style={storyStyles.group}>
        <SectionLabel title='Messages' />
        <Surface>
          <SettingsRow
            icon={MessageSquareText}
            title='Message formats'
            subtitle='How each bank’s SMS is read'
            badge={{ label: '3 to review', tone: 'selected' }}
            divider
            onPress={noop}
          />
          <SettingsRow
            icon={ShieldCheck}
            title='SMS access'
            subtitle='On · tap to manage in Android settings'
            badge={{ label: 'On', tone: 'positive' }}
            onPress={noop}
          />
        </Surface>
      </View>
      <View style={storyStyles.group}>
        <SectionLabel title='Statements' />
        <Surface>
          <SettingsRow
            icon={FileUp}
            title='Import a statement'
            subtitle='Add expenses from an Excel or CSV statement'
            divider
            onPress={noop}
          />
          <SettingsRow
            icon={LayoutTemplate}
            title='Statement templates'
            subtitle='Bank layouts Rose can read'
            divider
            onPress={noop}
          />
          <SettingsRow
            icon={History}
            title='Past imports'
            subtitle='4 files · undo any of them'
            onPress={noop}
          />
        </Surface>
      </View>
      <View style={storyStyles.group}>
        <SectionLabel title='Danger zone' />
        <Surface>
          <SettingsRow
            icon={RotateCcw}
            tone='danger'
            title='Reset app'
            subtitle='Delete every expense, format, category and setting'
            onPress={noop}
          />
        </Surface>
      </View>
    </StoryScroll>
  ),
}

/** A row on its own, with its own card edge, as on the Molecules board. */
export const Framed: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Framed'>
        <SettingsRow
          framed
          icon={Wallet}
          title='Monthly budget'
          subtitle='₹60,000 · resets on the 1st'
          onPress={noop}
        />
        <SettingsRow
          framed
          icon={MessageSquareText}
          title='Message formats'
          subtitle='How each bank’s SMS is read'
          badge={{ label: '3 to review', tone: 'selected' }}
          onPress={noop}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** The badge tones the Settings screens use (12, 22). */
export const Badges: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Badges'>
        <Surface>
          <SettingsRow
            icon={MessageSquareText}
            title='Message formats'
            subtitle='How each bank’s SMS is read'
            badge={{ label: '3 to review', tone: 'selected' }}
            divider
            onPress={noop}
          />
          <SettingsRow
            icon={ShieldCheck}
            title='SMS access'
            subtitle='On · tap to manage in Android settings'
            badge={{ label: 'On', tone: 'positive' }}
            divider
            onPress={noop}
          />
          <SettingsRow
            icon={ShieldCheck}
            title='SMS access'
            subtitle='Off · Rose can’t read new bank SMS'
            badge={{ label: 'Off', tone: 'warning' }}
            onPress={noop}
          />
        </Surface>
      </StorySection>
    </StoryScroll>
  ),
}

/** The danger tone (DangerRow): dangerText title, dangerIcon icon, no chevron. */
export const Danger: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='In a group'>
        <Surface>
          <SettingsRow
            icon={RotateCcw}
            tone='danger'
            title='Reset app'
            subtitle='Delete every expense, format, category and setting'
            onPress={noop}
          />
        </Surface>
      </StorySection>
      <StorySection title='Pressed'>
        <Surface>
          <SettingsRow
            icon={RotateCcw}
            tone='danger'
            title='Reset app'
            subtitle='Delete every expense, format, category and setting'
            showPressed
            onPress={noop}
          />
        </Surface>
      </StorySection>
    </StoryScroll>
  ),
}

/** At rest and pressed (statePressedBg), side by side. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Default'>
        <Surface>
          <SettingsRow
            icon={Tags}
            title='Categories'
            subtitle='4 on your home strip · add your own'
            onPress={noop}
          />
        </Surface>
      </StorySection>
      <StorySection title='Pressed'>
        <Surface>
          <SettingsRow
            icon={Tags}
            title='Categories'
            subtitle='4 on your home strip · add your own'
            showPressed
            onPress={noop}
          />
        </Surface>
      </StorySection>
      <StorySection title='Title only'>
        <Surface>
          <SettingsRow
            icon={Tags}
            title='Categories'
            onPress={noop}
          />
        </Surface>
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  // 12-Settings: 10 between the label and its card.
  group: {
    gap: 10,
    marginBottom: theme.spacing.xs,
  },
}))
