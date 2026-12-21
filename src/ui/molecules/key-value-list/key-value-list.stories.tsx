import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { KeyValueList } from './key-value-list'

const meta = {
  title: 'Molecules/KeyValueList',
  component: KeyValueList,
  args: {
    items: [
      { label: 'Category', value: 'Food & dining' },
      { label: 'Source', value: 'Read from SMS' },
      { label: 'Account', value: 'HDFC · XX4412' },
      { label: 'Share of August', value: '1.2%' },
    ],
  },
  argTypes: {
    items: { control: 'object' },
  },
} satisfies Meta<typeof KeyValueList>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. Expense detail (design-handoff/html/screens/10-Expense-detail.html). */
export const Playground: Story = {}

/** One row, and a long value that wraps on the right at 360 dp. */
export const Lengths: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='One row'>
        <KeyValueList items={[{ label: 'Account', value: 'HDFC · XX4412' }]} />
      </StorySection>
      <StorySection title='Long value at 360 dp wide'>
        <View style={storyStyles.narrow}>
          <KeyValueList
            items={[
              { label: 'Category', value: 'Rent & home' },
              { label: 'Account', value: 'State Bank of India savings · XX9876 · joint with Anjali' },
              { label: 'Source', value: 'Read from statement' },
            ]}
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
