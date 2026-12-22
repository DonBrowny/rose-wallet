import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { EIGHT_COLUMN_STATEMENT, LONG_STATEMENT, UNION_STATEMENT } from '@/gallery/sample-statements'
import { headerColumnCount, headerStepModel } from '@/utils/statement-template-builder/template-builder-model'
import { initTemplateBuilder } from '@/utils/statement-template-builder/template-builder-state'
import type { StatementCell } from '@/utils/statement/types'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { HeaderRowGrid, type HeaderRowGridProps } from './header-row-grid'

function gridProps(rows: StatementCell[][], selectedRow: number | null = null): HeaderRowGridProps {
  const model = headerStepModel(initTemplateBuilder(rows, null))
  return {
    rows: model.rows,
    columnWidths: model.columnWidths,
    columnCount: headerColumnCount(model.rows),
    candidates: model.candidates,
    selectedRow,
    onSelectRow: () => {},
  }
}

function Interactive(props: HeaderRowGridProps) {
  const [selectedRow, setSelectedRow] = useState(props.selectedRow)
  return (
    <HeaderRowGrid
      {...props}
      selectedRow={selectedRow}
      onSelectRow={setSelectedRow}
    />
  )
}

const meta = {
  title: 'Molecules/HeaderRowGrid',
  component: HeaderRowGrid,
  args: gridProps(UNION_STATEMENT),
  argTypes: { rows: { control: false }, columnWidths: { control: false } },
} satisfies Meta<typeof HeaderRowGrid>

export default meta

type Story = StoryObj<typeof meta>

/** Tap a row. 40: the header-like row has a dashed outline. */
export const Playground: Story = { render: (args) => <Interactive {...args} /> }

/** Chosen (41), no row that looks like a header, eight columns, and long text. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Chosen'>
        <HeaderRowGrid {...gridProps(UNION_STATEMENT, 5)} />
      </StorySection>
      <StorySection title='Nothing looks like a header'>
        <HeaderRowGrid
          {...gridProps([
            ['Opening', '100'],
            ['Closing', '200'],
          ])}
        />
      </StorySection>
      <StorySection title='Eight columns, chosen'>
        <HeaderRowGrid {...gridProps(EIGHT_COLUMN_STATEMENT, 1)} />
      </StorySection>
      <StorySection title='Long text'>
        <HeaderRowGrid {...gridProps(LONG_STATEMENT)} />
      </StorySection>
    </StoryScroll>
  ),
}
