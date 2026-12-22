import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import { BehindSheets } from '@/ui/organisms/bottom-sheet/sheet-host'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { ColumnRoleSheet } from './column-role-sheet'

const noop = () => {}

const meta = {
  title: 'Organisms/ColumnRoleSheet',
  component: ColumnRoleSheet,
  args: {
    visible: true,
    header: 'Cr Amount',
    samples: ['42,000.00'],
    role: 'none',
    owners: { date: 'Posting Date', narration: 'Particulars', debit: 'Dr Amount', ref: 'Reference' },
    onDone: noop,
    onClose: noop,
    testID: 'role-sheet',
  },
  argTypes: { visible: { control: false }, owners: { control: false } },
  decorators: [
    (Story) => (
      <BehindSheets>
        <Story />
      </BehindSheets>
    ),
  ],
} satisfies Meta<typeof ColumnRoleSheet>

export default meta

type Story = StoryObj<typeof meta>

/** Open it, choose a role and Done. */
export const Playground: Story = {
  args: { visible: false },
  render: function PlaygroundStory(args) {
    const [visible, setVisible] = useState(false)
    const [role, setRole] = useState(args.role)
    return (
      <>
        <Text>Cr Amount holds: {role}</Text>
        <Button
          label='Change'
          onPress={() => setVisible(true)}
        />
        <ColumnRoleSheet
          {...args}
          visible={visible}
          role={role}
          onClose={() => setVisible(false)}
          onDone={(next) => {
            setRole(next)
            setVisible(false)
          }}
        />
      </>
    )
  },
}

/** 43 as drawn: Cr Amount, Not used; four roles are on other columns. */
export const Open: Story = {}

/** One Amount column elsewhere: Debit and Credit would replace it. A column whose role is Date. */
export const AmountElsewhere: Story = {
  args: {
    header: 'Txn Date',
    samples: ['02/05/2026', '06/05/2026', '09/05/2026'],
    role: 'date',
    owners: { narration: 'Narration', amount: 'Amount', ref: 'Chq/Ref No' },
  },
}

/** A long column name and long values, nothing on other columns. */
export const LongName: Story = {
  args: {
    header: 'Transaction remarks and narration as given by the bank',
    samples: ['IMPS-P2A-500000000001-SAMPLE MERCHANT PRIVATE LIMITED BANGALORE', 'NEFT-SAMPLE EMPLOYER'],
    role: 'narration',
    owners: {},
  },
}
