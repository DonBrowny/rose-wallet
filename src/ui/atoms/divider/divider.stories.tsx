import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Divider } from './divider'

const meta = {
  title: 'Atoms/Divider',
  component: Divider,
} satisfies Meta<typeof Divider>

export default meta

type Story = StoryObj<typeof meta>

/** Between rows of a card. */
export const Horizontal: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='horizontal'>
        <Surface>
          {['Blue Tokai Coffee', 'Swiggy', 'Uber'].map((merchant, index) => (
            <View key={merchant}>
              {index > 0 && <Divider />}
              <View style={storyStyles.row}>
                <Text variant='body'>{merchant}</Text>
              </View>
            </View>
          ))}
        </Surface>
      </StorySection>
    </StoryScroll>
  ),
}

/** Between the cells of a strip. */
export const Vertical: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='vertical'>
        <Surface style={storyStyles.strip}>
          {['Spent', 'Left', 'Days'].map((cell, index) => (
            <View
              key={cell}
              style={storyStyles.stripCell}
            >
              {index > 0 && <Divider orientation='vertical' />}
              <View style={storyStyles.cellContent}>
                <Text
                  variant='label'
                  tone='subtle'
                >
                  {cell}
                </Text>
              </View>
            </View>
          ))}
        </Surface>
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  row: {
    paddingHorizontal: 14,
    paddingVertical: theme.spacing.sm,
  },
  strip: {
    flexDirection: 'row',
  },
  stripCell: {
    flex: 1,
    flexDirection: 'row',
  },
  cellContent: {
    flex: 1,
    padding: theme.spacing.sm,
  },
}))
