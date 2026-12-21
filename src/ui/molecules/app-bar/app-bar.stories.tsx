import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { IconButton } from '@/ui/atoms/icon-button/icon-button'
import { Segmented, type SegmentedOption } from '@/ui/atoms/segmented/segmented'
import { StatusPill } from '@/ui/atoms/status-pill/status-pill'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { GalleryVerticalEnd, List, RefreshCw, Trash2, X } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { AppBar, AppBarHeader, type SubScreenAppBarProps } from './app-bar'

type ReviewView = 'card' | 'list'

const viewOptions: SegmentedOption<ReviewView>[] = [
  { value: 'card', icon: GalleryVerticalEnd, accessibilityLabel: 'Card view' },
  { value: 'list', icon: List, accessibilityLabel: 'List view' },
]

function ViewSwitch() {
  const [value, setValue] = useState<ReviewView>('card')

  return (
    <Segmented
      options={viewOptions}
      value={value}
      onChange={setValue}
      accessibilityLabel='View'
    />
  )
}

// Shows which button was tapped last.
function useLastTap() {
  const [last, setLast] = useState('nothing yet')
  const tap = (name: string) => () => setLast(name)
  const note = (
    <Text
      variant='caption'
      tone='muted'
      style={storyStyles.note}
    >
      {`Last tapped: ${last}`}
    </Text>
  )
  return { tap, note }
}

// The controls panel edits the sub-screen form; the Home story shows the other.
const meta = {
  title: 'Molecules/AppBar',
  component: AppBar,
  args: {
    title: 'Review detected spends',
  },
} satisfies Meta<SubScreenAppBarProps>

export default meta

type Story = StoryObj<SubScreenAppBarProps>

/** Change the title in the controls panel. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const { tap, note } = useLastTap()

    return (
      <View style={storyStyles.screen}>
        <AppBar
          title={args.title}
          onBack={tap('Back')}
        />
        {note}
      </View>
    )
  },
}

/** A sub-screen: Back and a title, with each kind of right slot the screens use. */
export const SubScreen: Story = {
  render: function SubScreenStory() {
    const { tap, note } = useLastTap()

    return (
      <StoryScroll>
        <StorySection title='back · title (12)'>
          <View style={storyStyles.screen}>
            <AppBar
              title='Settings'
              onBack={tap('Back')}
            />
          </View>
        </StorySection>
        <StorySection title='an x for back (11)'>
          <View style={storyStyles.screen}>
            <AppBar
              title='New expense'
              backIcon={X}
              onBack={tap('Back')}
            />
          </View>
        </StorySection>
        <StorySection title='segmented control (13)'>
          <View style={storyStyles.screen}>
            <AppBar
              title='Review detected spends'
              onBack={tap('Back')}
              right={<ViewSwitch />}
            />
          </View>
        </StorySection>
        <StorySection title='status pill'>
          <View style={storyStyles.screen}>
            <AppBar
              title='HDFC UPI debit'
              onBack={tap('Back')}
              right={<StatusPill status='needsReview' />}
            />
          </View>
        </StorySection>
        <StorySection title='icon (10)'>
          <View style={storyStyles.screen}>
            <AppBar
              title='Expense'
              onBack={tap('Back')}
              right={
                <IconButton
                  icon={Trash2}
                  accessibilityLabel='Delete expense'
                  color='iconSubtle'
                  iconSize={18}
                  onPress={tap('Delete expense')}
                  style={storyStyles.endButton}
                />
              }
            />
          </View>
        </StorySection>
        <StorySection title='icon (16)'>
          <View style={storyStyles.screen}>
            <AppBar
              title='Message formats'
              onBack={tap('Back')}
              right={
                <IconButton
                  icon={RefreshCw}
                  accessibilityLabel='Rescan messages'
                  color='textSubtle'
                  iconSize={18}
                  onPress={tap('Rescan messages')}
                  style={storyStyles.endButton}
                />
              }
            />
          </View>
        </StorySection>
        <StorySection title='long title'>
          <View style={storyStyles.screen}>
            <AppBar
              title='Statement templates for every bank you have imported from'
              onBack={tap('Back')}
            />
          </View>
        </StorySection>
        {note}
      </StoryScroll>
    )
  },
}

/** Home: the month, History and Settings. */
export const Home: Story = {
  render: function HomeStory() {
    const { tap, note } = useLastTap()

    return (
      <View style={storyStyles.screen}>
        <AppBar
          form='home'
          month='August 2026'
          onHistory={tap('History')}
          onSettings={tap('Settings')}
        />
        {note}
      </View>
    )
  },
}

/** As an Expo Router header: the props a stack passes, mapped to the sub-screen bar. */
export const AsHeader: Story = {
  render: function AsHeaderStory() {
    const { tap, note } = useLastTap()

    return (
      <View style={storyStyles.screen}>
        <AppBarHeader
          navigation={{ goBack: tap('Back') }}
          route={{ name: 'patterns' }}
          options={{ title: 'Message formats' }}
          back={{ title: 'Home' }}
        />
        {note}
      </View>
    )
  },
}

const storyStyles = StyleSheet.create((theme) => ({
  screen: {
    backgroundColor: theme.colors.bgScreen,
    borderRadius: theme.radius.md,
    overflow: 'hidden',
    paddingBottom: theme.spacing.sm,
  },
  note: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.xs,
  },
  // An IconButton at the end of the bar gives back the room around its icon, as Back does.
  endButton: {
    marginRight: -12,
  },
}))
