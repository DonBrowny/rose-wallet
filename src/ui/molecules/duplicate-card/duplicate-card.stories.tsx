import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { DuplicateCard, type DuplicateSide } from './duplicate-card'

const STATEMENT: DuplicateSide = {
  merchant: 'Riverside Eatery',
  amount: 450.5,
  occurredAt: new Date(2026, 11, 6),
  source: 'statement',
}
const EXISTING: DuplicateSide = {
  merchant: 'Café Riverside',
  amount: 450.5,
  occurredAt: new Date(2026, 11, 5),
  source: 'sms',
}

function Interactive() {
  const [different, setDifferent] = useState(false)
  return (
    <DuplicateCard
      statement={STATEMENT}
      existing={EXISTING}
      different={different}
      onChange={setDifferent}
    />
  )
}

const meta = {
  title: 'Molecules/DuplicateCard',
  component: DuplicateCard,
  args: { statement: STATEMENT, existing: EXISTING, different: false, onChange: () => {} },
} satisfies Meta<typeof DuplicateCard>

export default meta

type Story = StoryObj<typeof meta>

/** Tap Same transaction or Different. Already in Rose? (35). */
export const Playground: Story = { render: () => <Interactive /> }

/** Same, different (36), a typed expense, no merchant or date, and long names at 360 dp wide. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Marked different'>
        <DuplicateCard
          statement={{ ...STATEMENT, merchant: 'City Medicals', amount: 180 }}
          existing={{ merchant: 'Sample Pharmacy', amount: 180, occurredAt: new Date(2026, 11, 11), source: 'manual' }}
          different
          onChange={() => {}}
        />
      </StorySection>
      <StorySection title='No merchant, no date'>
        <DuplicateCard
          statement={{ ...STATEMENT, merchant: null, occurredAt: null }}
          existing={{ ...EXISTING, merchant: null }}
          different={false}
          onChange={() => {}}
        />
      </StorySection>
      <StorySection title='Long names and a large amount at 360 dp wide'>
        <View style={storyStyles.narrow}>
          <DuplicateCard
            statement={{ ...STATEMENT, merchant: 'SUNRISE DAIRY AND MILK PRODUCTS PVT LTD', amount: 1234567.89 }}
            existing={{ ...EXISTING, merchant: 'Sunrise Dairy and Milk Products', amount: 1234567.89 }}
            different={false}
            onChange={() => {}}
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
