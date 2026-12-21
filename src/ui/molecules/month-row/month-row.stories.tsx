import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { MonthRow } from './month-row'

function noop() {}

const meta = {
  title: 'Molecules/MonthRow',
  component: MonthRow,
  args: {
    title: 'April 2026',
    change: '+₹7,640',
    changeLabel: '₹7,640 more than the month before',
    increased: true,
    detail: '104 expenses · over by ₹1,840',
    total: '₹61,840',
    budget: '₹60,000',
    onPress: noop,
  },
  argTypes: { onPress: { control: false } },
} satisfies Meta<typeof MonthRow>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** The first month, more and less than the month before, the month in progress, no budget, and pressed. */
export const States: Story = {
  render: (args) => (
    <StoryScroll>
      <StorySection title='First · more · less · in progress'>
        <View>
          <MonthRow
            title='March 2026'
            change='baseline'
            detail='96 expenses · under by ₹5,800'
            total='₹54,200'
            budget='₹60,000'
            onPress={noop}
          />
          <MonthRow {...args} />
          <MonthRow
            title='May 2026'
            change='−₹12,540'
            detail='81 expenses · under by ₹10,700'
            total='₹49,300'
            budget='₹60,000'
            onPress={noop}
          />
          <MonthRow
            title='August 2026'
            change='−₹24,700'
            detail='In progress · 14 days left'
            total='₹38,420'
            budget='₹60,000'
            onPress={noop}
          />
        </View>
      </StorySection>
      <StorySection title='No budget'>
        <MonthRow
          title='April 2026'
          detail='104 expenses'
          total='₹61,840'
          onPress={noop}
        />
      </StorySection>
      <StorySection title='Pressed'>
        <MonthRow
          {...args}
          showPressed
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** The longest month with large amounts in 320 dp: a 360 dp phone less the 20 at each side. */
export const LongText: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='At 360 dp wide'>
        <View style={storyStyles.narrow}>
          <MonthRow
            title='September 2026'
            change='+₹1,22,45,678'
            increased
            detail='1,234 expenses · over by ₹1,22,45,678'
            total='₹1,23,45,678'
            budget='₹1,00,000'
            onPress={noop}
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
