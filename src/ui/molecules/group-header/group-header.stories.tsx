import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { CATEGORIES } from '@/theme/expense-tokens'
import { tokenLook } from '@/utils/category/category-look'
import { ExpenseRow } from '@/ui/molecules/expense-row/expense-row'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { GroupHeader } from './group-header'

function noop() {}

const meta = {
  title: 'Molecules/GroupHeader',
  component: GroupHeader,
  args: {
    title: 'Today',
    total: '₹745',
  },
  argTypes: {
    title: { control: 'text' },
    total: { control: 'text' },
  },
} satisfies Meta<typeof GroupHeader>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Day groups over compact expense rows, as on All expenses (design-handoff/html/screens/08-All-expenses.html). */
export const OverRows: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='All expenses'>
        <View>
          <GroupHeader
            title='Today'
            total='₹745'
          />
          <ExpenseRow
            look={tokenLook(CATEGORIES.food)}
            density='compact'
            merchant='Blue Tokai Coffee'
            amount='₹480'
            source='sms'
            detail={CATEGORIES.food.label}
            onPress={noop}
          />
          <ExpenseRow
            look={tokenLook(CATEGORIES.travel)}
            density='compact'
            merchant='Uber'
            amount='₹265'
            source='sms'
            detail={CATEGORIES.travel.label}
            onPress={noop}
          />
          <GroupHeader
            title='Yesterday'
            total='₹2,260'
            style={storyStyles.group}
          />
          <ExpenseRow
            look={tokenLook(CATEGORIES.grocery)}
            density='compact'
            merchant='BigBasket'
            amount='₹2,140'
            source='statement'
            detail={CATEGORIES.grocery.label}
            onPress={noop}
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

/** Nothing to count: the title alone. */
export const WithoutTotal: Story = { args: { title: 'Messages in this format', total: undefined } }

/** A long title and a large total share the line; the title ends in an ellipsis. */
export const LongText: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='At 360 dp wide'>
        <View style={storyStyles.narrow}>
          <GroupHeader
            title='Wednesday, 13 August 2026 · Independence Day eve'
            total='₹1,23,45,678'
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  // 08-All-expenses puts 16 above each group.
  group: {
    marginTop: theme.spacing.md,
  },
  narrow: {
    width: 320,
  },
}))
