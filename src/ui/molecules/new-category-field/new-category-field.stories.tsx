import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { NewCategoryField, type NewCategoryFieldProps } from './new-category-field'

function noop() {}

const NAMES = ['Food & dining', 'Groceries', 'Transport', 'Bills']

/** The field with its own text, so it can be typed into in the gallery. */
function Field(props: Omit<NewCategoryFieldProps, 'value' | 'onChangeText'> & { initial: string }) {
  const { initial, ...rest } = props
  const [value, setValue] = useState(initial)
  return (
    <NewCategoryField
      {...rest}
      value={value}
      onChangeText={setValue}
    />
  )
}

const meta = {
  title: 'Molecules/NewCategoryField',
  component: Field,
  args: { initial: 'Grocery', names: NAMES, onCreate: noop, onUse: noop, autoFocus: false },
  argTypes: {
    initial: { control: 'text' },
    names: { control: false },
    onCreate: { control: false },
    onUse: { control: false },
    preview: { control: false },
  },
} satisfies Meta<typeof Field>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Every state: empty, a close match (67), the same name in other capitals, a new name, the longest name. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='empty: ✓ is off'>
        <Field
          initial=''
          names={NAMES}
          onCreate={noop}
          onUse={noop}
          autoFocus={false}
        />
      </StorySection>
      <StorySection title='close match (67)'>
        <Field
          initial='Grocery'
          names={NAMES}
          onCreate={noop}
          onUse={noop}
          autoFocus={false}
        />
      </StorySection>
      <StorySection title='same name, other capitals'>
        <Field
          initial='groceries'
          names={NAMES}
          onCreate={noop}
          onUse={noop}
          autoFocus={false}
        />
      </StorySection>
      <StorySection title='new name'>
        <Field
          initial='Pets'
          names={NAMES}
          onCreate={noop}
          onUse={noop}
          autoFocus={false}
        />
      </StorySection>
      <StorySection title='20 characters, the limit'>
        <Field
          initial='Kids school uniforms'
          names={NAMES}
          onCreate={noop}
          onUse={noop}
          autoFocus={false}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** With the preview line, as Recategorise draws it (70). */
export const WithPreview: Story = {
  args: {
    initial: 'Dairy',
    preview: { kind: 'letter', letter: 'D', slot: 2 },
  },
}
