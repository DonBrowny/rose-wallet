import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { DuplicateSides, type ComparedSide } from './duplicate-sides'

const SMS: ComparedSide = { title: 'This SMS', merchant: 'SUNRISE DAIRY', amount: '₹200', date: '3 Mar, 5:42 PM' }
const TYPED: ComparedSide = {
  title: 'In Rose',
  merchant: 'Chai with Ravi',
  amount: '₹200',
  date: '3 Mar',
  source: 'manual',
}
const LONG = 'The Very Long Name Of A Cooperative Department Store And Sons Private Limited'

const meta = {
  title: 'Molecules/DuplicateSides',
  component: DuplicateSides,
  args: { sides: [SMS, TYPED] },
  parameters: { controls: { disable: true } },
} satisfies Meta<typeof DuplicateSides>

export default meta

type Story = StoryObj<typeof meta>

export const Playground: Story = {}

/** Both from an SMS, none with a merchant, and everything long at 320 dp, the room in a sheet on a 360 dp phone. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='typed in'>
        <DuplicateSides sides={[SMS, TYPED]} />
      </StorySection>
      <StorySection title='from another SMS'>
        <DuplicateSides sides={[SMS, { ...SMS, title: 'In Rose', date: '3 Mar, 9:05 AM', source: 'sms' }]} />
      </StorySection>
      <StorySection title='no merchant, deleted'>
        <DuplicateSides
          sides={[
            { ...SMS, merchant: null },
            { ...TYPED, title: 'Deleted in Rose', merchant: null },
          ]}
        />
      </StorySection>
      <StorySection title='long, 320 dp'>
        <View style={{ width: 320 }}>
          <DuplicateSides
            sides={[
              { ...SMS, merchant: LONG, amount: '₹1,23,45,678.90', date: '12 Aug, 11:45 PM' },
              { ...TYPED, merchant: LONG, amount: '₹1,23,45,678.90', date: '12 Aug', source: 'statement' },
            ]}
            merchantLines={2}
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}
