import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { SkeletonBlock, SkeletonGroup } from './skeleton-block'
import type { SkeletonRadius } from './skeleton-block.styles'

const radii: SkeletonRadius[] = ['sm', 'md', 'tile', 'chip']

const meta = {
  title: 'Atoms/SkeletonBlock',
  component: SkeletonBlock,
  args: {
    width: 150,
    height: 40,
    radius: 'sm',
  },
  argTypes: {
    radius: { control: 'select', options: radii },
  },
} satisfies Meta<typeof SkeletonBlock>

export default meta

type Story = StoryObj<typeof meta>

/** Change the size and the corner in the controls panel. */
export const Playground: Story = {}

/** Each corner, as screen 26 uses it. */
export const Radii: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='sm · a line of text'>
        <SkeletonBlock
          width='55%'
          height={11}
        />
      </StorySection>
      <StorySection title='md · a card'>
        <SkeletonBlock
          height={64}
          radius='md'
        />
      </StorySection>
      <StorySection title='tile · an icon tile'>
        <SkeletonBlock
          width={36}
          height={36}
          radius='tile'
        />
      </StorySection>
      <StorySection title='chip · a pill'>
        <SkeletonBlock
          width={130}
          height={24}
          radius='chip'
        />
      </StorySection>
    </StoryScroll>
  ),
}

function RowSkeleton() {
  return (
    <View style={storyStyles.row}>
      <SkeletonBlock
        width={36}
        height={36}
        radius='tile'
      />
      <View style={storyStyles.rowText}>
        <SkeletonBlock
          width='55%'
          height={11}
        />
        <SkeletonBlock
          width='35%'
          height={9}
        />
      </View>
      <SkeletonBlock
        width={48}
        height={12}
      />
    </View>
  )
}

/** Blocks laid out as screen 26 (Home, loading), in a SkeletonGroup that TalkBack reads once. */
export const HomeLoading: Story = {
  render: () => (
    <StoryScroll>
      <SkeletonGroup
        accessibilityLabel='Loading your month'
        style={storyStyles.screen}
      >
        <View style={storyStyles.hero}>
          <SkeletonBlock
            width={70}
            height={9}
          />
          <SkeletonBlock
            width={150}
            height={40}
          />
          <SkeletonBlock
            width={110}
            height={10}
          />
          <SkeletonBlock
            width={130}
            height={24}
            radius='chip'
          />
        </View>
        <SkeletonBlock
          height={64}
          radius='md'
        />
        <SkeletonBlock
          width={110}
          height={9}
        />
        <View style={storyStyles.tiles}>
          {[0, 1, 2, 3].map((tile) => (
            <SkeletonBlock
              key={tile}
              height={84}
              radius='md'
              style={storyStyles.tile}
            />
          ))}
        </View>
        <SkeletonBlock
          width={70}
          height={9}
        />
        <RowSkeleton />
        <RowSkeleton />
        <RowSkeleton />
      </SkeletonGroup>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  screen: {
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.bgScreen,
    borderRadius: theme.radius.md,
  },
  hero: {
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  tiles: {
    flexDirection: 'row',
    gap: 9,
  },
  tile: {
    flex: 1,
    width: undefined,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  rowText: {
    flex: 1,
    gap: 6,
  },
}))
