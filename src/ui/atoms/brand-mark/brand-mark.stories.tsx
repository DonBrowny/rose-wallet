import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { BrandMark } from './brand-mark'

const meta = {
  title: 'Atoms/BrandMark',
  component: BrandMark,
} satisfies Meta<typeof BrandMark>

export default meta

type Story = StoryObj<typeof meta>

/** The mark on its own. */
export const Playground: Story = {}

/** Beside the month, as the home bar draws it (screens 04, 05). */
export const InHomeBar: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='home bar'>
        <StoryRow>
          <BrandMark />
          <Text
            variant='body'
            weight='medium'
          >
            August 2026
          </Text>
        </StoryRow>
      </StorySection>
    </StoryScroll>
  ),
}
