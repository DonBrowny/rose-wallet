import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { FileChip } from './file-chip'

const meta = {
  title: 'Molecules/FileChip',
  component: FileChip,
  args: { name: 'Union-Bank-May-2026.xlsx', detail: 'Excel · 38 rows' },
} satisfies Meta<typeof FileChip>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. Import working (29). */
export const Playground: Story = {}

/** A long name is cut with an ellipsis, also at 360 dp wide. */
export const Lengths: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Protected'>
        <FileChip
          name='example-protected.xls'
          detail='Excel · protected'
        />
      </StorySection>
      <StorySection title='Long name at 360 dp wide'>
        <View style={storyStyles.narrow}>
          <FileChip
            name='State-Bank-of-India-savings-account-statement-Apr-2026-to-Dec-2026.xlsx'
            detail='Excel · 1,204 rows · State Bank of India savings mine'
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create(() => ({
  narrow: {
    width: 320,
  },
}))
