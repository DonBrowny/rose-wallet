import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { Plus } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Fab } from './fab'

const meta = {
  title: 'Atoms/FAB',
  component: Fab,
  args: {
    accessibilityLabel: 'Add an expense',
    icon: Plus,
    showPressed: false,
  },
  argTypes: {
    // A component cannot be picked in the controls panel.
    icon: { control: false },
  },
} satisfies Meta<typeof Fab>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Default and pressed side by side. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='default, pressed'>
        <StoryRow>
          <Fab accessibilityLabel='Add an expense' />
          <Fab
            accessibilityLabel='Add an expense, pressed'
            showPressed
          />
        </StoryRow>
      </StorySection>
    </StoryScroll>
  ),
}

/** Floating over a screen, 20 from the right and 24 from the bottom, as on Home. Tap to count. */
export const OnScreen: Story = {
  render: function OnScreenStory() {
    const [adds, setAdds] = useState(0)

    return (
      <View style={storyStyles.screen}>
        <Text
          variant='caption'
          tone='muted'
        >
          {`Added ${adds} expenses`}
        </Text>
        <Fab
          accessibilityLabel='Add an expense'
          onPress={() => setAdds((count) => count + 1)}
          style={storyStyles.float}
        />
      </View>
    )
  },
}

const storyStyles = StyleSheet.create((theme) => ({
  screen: {
    height: 240,
    padding: theme.spacing.md,
    backgroundColor: theme.colors.bgScreen,
    borderRadius: theme.radius.md,
  },
  float: {
    position: 'absolute',
    right: 20,
    bottom: 24,
  },
}))
