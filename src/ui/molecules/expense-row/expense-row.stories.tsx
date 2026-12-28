import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { CATEGORIES, type SourceKey } from '@/theme/expense-tokens'
import { tokenLook } from '@/utils/category/category-look'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ExpenseRow } from './expense-row'

function noop() {}

const sources: SourceKey[] = ['sms', 'manual', 'statement', 'screenshot']

const meta = {
  title: 'Molecules/ExpenseRow',
  component: ExpenseRow,
  args: {
    merchant: 'Blue Tokai Coffee',
    amount: '₹480',
    look: tokenLook(CATEGORIES.food),
    source: 'sms',
    detail: 'Today · 9:12 AM',
    density: 'regular',
    divider: true,
    showPressed: false,
    onPress: noop,
  },
  argTypes: {
    merchant: { control: 'text' },
    amount: { control: 'text' },
    detail: { control: 'text' },
    source: { control: 'select', options: sources },
    density: { control: 'select', options: ['regular', 'compact'] },
    divider: { control: 'boolean' },
    showPressed: { control: 'boolean' },
    look: { control: false },
    onPress: { control: false },
  },
} satisfies Meta<typeof ExpenseRow>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** The Recent list on Home (design-handoff/html/screens/04-Home.html): the source with the date. */
export const Home: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Regular · source and date'>
        <View>
          <ExpenseRow
            look={tokenLook(CATEGORIES.food)}
            merchant='Blue Tokai Coffee'
            amount='₹480'
            source='sms'
            detail='Today · 9:12 AM'
            onPress={noop}
          />
          <ExpenseRow
            look={tokenLook(CATEGORIES.travel)}
            merchant='Uber'
            amount='₹265'
            source='sms'
            detail='Today · 8:40 AM'
            onPress={noop}
          />
          <ExpenseRow
            look={tokenLook(CATEGORIES.grocery)}
            merchant='BigBasket'
            amount='₹2,140'
            source='statement'
            detail='Yesterday'
            onPress={noop}
          />
          <ExpenseRow
            look={tokenLook(CATEGORIES.food)}
            merchant='Chai with Anjali'
            amount='₹120'
            source='manual'
            detail='Yesterday'
            onPress={noop}
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

/** A day group of All expenses (08-All-expenses.html): 36 dp tiles, the source with the category. */
export const Compact: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Compact · source and category'>
        <View>
          <ExpenseRow
            look={tokenLook(CATEGORIES.bills)}
            density='compact'
            merchant='Airtel broadband'
            amount='₹1,199'
            source='sms'
            detail={CATEGORIES.bills.label}
            onPress={noop}
          />
          <ExpenseRow
            look={tokenLook(CATEGORIES.health)}
            density='compact'
            merchant='Cult.fit'
            amount='₹1,799'
            source='statement'
            detail={CATEGORIES.health.label}
            onPress={noop}
          />
          <ExpenseRow
            look={tokenLook(CATEGORIES.shop)}
            density='compact'
            merchant='Nykaa'
            amount='₹1,640'
            source='statement'
            detail={CATEGORIES.shop.label}
            onPress={noop}
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

/** The sources: every row says where it came from. */
export const Sources: Story = {
  render: () => (
    <StoryScroll>
      {sources.map((source) => (
        <StorySection
          key={source}
          title={source}
        >
          <ExpenseRow
            look={tokenLook(CATEGORIES.fun)}
            merchant='BookMyShow'
            amount='₹750'
            source={source}
            detail='14 Aug'
            onPress={noop}
          />
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** At rest and pressed (statePressedBg), with and without the hairline, and not pressable. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Default'>
        <ExpenseRow
          look={tokenLook(CATEGORIES.food)}
          merchant='Blue Tokai Coffee'
          amount='₹480'
          source='sms'
          detail='Today · 9:12 AM'
          onPress={noop}
        />
      </StorySection>
      <StorySection title='Pressed'>
        <ExpenseRow
          look={tokenLook(CATEGORIES.food)}
          merchant='Blue Tokai Coffee'
          amount='₹480'
          source='sms'
          detail='Today · 9:12 AM'
          onPress={noop}
          showPressed
        />
      </StorySection>
      <StorySection title='No divider'>
        <ExpenseRow
          look={tokenLook(CATEGORIES.food)}
          merchant='Blue Tokai Coffee'
          amount='₹480'
          source='sms'
          detail='Today · 9:12 AM'
          divider={false}
          onPress={noop}
        />
      </StorySection>
      <StorySection title='Not pressable'>
        <ExpenseRow
          look={tokenLook(CATEGORIES.food)}
          merchant='Blue Tokai Coffee'
          amount='₹480'
          source='sms'
          detail='Today · 9:12 AM'
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** A long merchant and large amounts in a 320 dp column: a 360 dp phone less the screen's 20 at each side. */
export const LongText: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='At 360 dp wide'>
        <View style={storyStyles.narrow}>
          <ExpenseRow
            look={tokenLook(CATEGORIES.grocery)}
            merchant='Swiggy Instamart Koramangala 5th Block Dark Store'
            amount='₹12,34,567'
            source='sms'
            detail='Today · 11:58 PM'
            onPress={noop}
          />
          <ExpenseRow
            look={tokenLook(CATEGORIES.home)}
            density='compact'
            merchant='Prestige Shantiniketan Apartment Owners Association'
            amount='₹1,00,00,000'
            source='statement'
            detail='Rent & home · paid by standing instruction from savings'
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
