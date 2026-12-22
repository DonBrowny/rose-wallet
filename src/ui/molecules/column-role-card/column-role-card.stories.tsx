import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { TextField } from '@/ui/atoms/text-field/text-field'
import type { Meta, StoryObj } from '@storybook/react-native'
import { ColumnRoleCard } from './column-role-card'

const meta = {
  title: 'Molecules/ColumnRoleCard',
  component: ColumnRoleCard,
  args: {
    header: 'Posting Date',
    samples: ['02-05-2026', '06-05-2026', '09-05-2026'],
    role: 'date',
    detected: true,
    onChangeRole: () => {},
  },
  argTypes: {
    role: { control: 'select', options: ['date', 'narration', 'debit', 'credit', 'amount', 'ref', 'none'] },
  },
} satisfies Meta<typeof ColumnRoleCard>

export default meta

type Story = StoryObj<typeof meta>

export const Playground: Story = {}

/** Every role: marked and detected, marked by the user, Not used, pressed, and long text 360 dp wide. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Detected'>
        <ColumnRoleCard
          header='Particulars'
          samples={['UPI/SAMPLE BAKERY/500000000001', 'NEFT SAMPLE EMPLOYER SALARY']}
          role='narration'
          detected
          onChangeRole={() => {}}
        />
      </StorySection>
      <StorySection title='Marked by the user'>
        <ColumnRoleCard
          header='Dr Amount'
          samples={['180.00', '640.00', '312.00']}
          role='debit'
          onChangeRole={() => {}}
        />
        <ColumnRoleCard
          header='Cr Amount'
          samples={['42,000.00']}
          role='credit'
          onChangeRole={() => {}}
        />
        <ColumnRoleCard
          header='Chq/Ref No'
          samples={['500000000001', '500000000002']}
          role='ref'
          onChangeRole={() => {}}
        />
      </StorySection>
      <StorySection title='Not used, and pressed'>
        <ColumnRoleCard
          header='Running Balance'
          samples={['9,820.00', '51,820.00', '51,180.00']}
          role='none'
          detected
          onChangeRole={() => {}}
        />
        <ColumnRoleCard
          header='Value Date'
          samples={[]}
          role='none'
          showPressed
          onChangeRole={() => {}}
        />
      </StorySection>
      <StorySection title='One amount column, with its markers'>
        <ColumnRoleCard
          header='Amount'
          samples={['180.00 Dr.', '42,000.00 Cr.', '640.00 Dr.']}
          role='amount'
          onChangeRole={() => {}}
        >
          <TextField
            label='Credits end with'
            value='Cr.'
          />
        </ColumnRoleCard>
      </StorySection>
      <StorySection title='Long name and values'>
        <ColumnRoleCard
          header='Transaction remarks and narration as given by the bank'
          samples={['IMPS-P2A-500000000001-SAMPLE MERCHANT PRIVATE LIMITED BANGALORE']}
          role='narration'
          detected
          onChangeRole={() => {}}
        />
      </StorySection>
    </StoryScroll>
  ),
}
