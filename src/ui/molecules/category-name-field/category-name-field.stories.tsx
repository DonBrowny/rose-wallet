import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { Search } from 'lucide-react-native'
import { useState } from 'react'
import { CategoryNameField, type CategoryNameFieldProps } from './category-name-field'

function noop() {}

const NAMES = ['Food & dining', 'Groceries', 'Transport', 'Bills']

function importHint(name: string) {
  return `Tap + to add “${name}” as a new category and use it here. A close match shows as you type.`
}

/** The field with its own text, so it can be typed into in the gallery. */
function Field(props: Omit<CategoryNameFieldProps, 'value' | 'onChangeText'> & { initial: string }) {
  const { initial, ...rest } = props
  const [value, setValue] = useState(initial)
  return (
    <CategoryNameField
      {...rest}
      value={value}
      onChangeText={setValue}
    />
  )
}

const meta = {
  title: 'Molecules/CategoryNameField',
  component: Field,
  args: { initial: '', names: NAMES, onCreate: noop, onUse: noop, label: 'Add your own' },
  argTypes: {
    initial: { control: 'text' },
    label: { control: 'text' },
    placeholder: { control: 'text' },
    disabled: { control: 'boolean' },
    names: { control: false },
    onCreate: { control: false },
    onUse: { control: false },
    hint: { control: false },
    leadingIcon: { control: false },
  },
} satisfies Meta<typeof Field>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Home strip categories (57): labelled "Add your own", empty and typed. */
export const HomeStrip: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='empty (57)'>
        <Field
          initial=''
          label='Add your own'
          names={NAMES}
          onCreate={noop}
          onUse={noop}
        />
      </StorySection>
      <StorySection title='a new name'>
        <Field
          initial='Pets'
          label='Add your own'
          names={NAMES}
          onCreate={noop}
          onUse={noop}
        />
      </StorySection>
      <StorySection title='a close match'>
        <Field
          initial='grocery'
          label='Add your own'
          names={NAMES}
          onCreate={noop}
          onUse={noop}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** New merchants in the import (37): "Another category", empty, a new name with its hint, a close match, disabled. */
export const Import: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='empty (37)'>
        <Field
          initial=''
          placeholder='Another category'
          leadingIcon={Search}
          hint={importHint}
          names={NAMES}
          onCreate={noop}
          onUse={noop}
        />
      </StorySection>
      <StorySection title='a new name (37)'>
        <Field
          initial='Stationery'
          placeholder='Another category'
          leadingIcon={Search}
          hint={importHint}
          names={NAMES}
          onCreate={noop}
          onUse={noop}
        />
      </StorySection>
      <StorySection title='a close match'>
        <Field
          initial='Bill'
          placeholder='Another category'
          leadingIcon={Search}
          hint={importHint}
          names={NAMES}
          onCreate={noop}
          onUse={noop}
        />
      </StorySection>
      <StorySection title='20 characters'>
        <Field
          initial='Kids school uniforms'
          placeholder='Another category'
          leadingIcon={Search}
          hint={importHint}
          names={NAMES}
          onCreate={noop}
          onUse={noop}
        />
      </StorySection>
      <StorySection title='disabled, while a change runs'>
        <Field
          initial='Stationery'
          placeholder='Another category'
          leadingIcon={Search}
          names={NAMES}
          onCreate={noop}
          onUse={noop}
          disabled
        />
      </StorySection>
    </StoryScroll>
  ),
}
