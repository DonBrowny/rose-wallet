import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import { Chip } from '@/ui/atoms/chip/chip'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { ChipInput, type ChipInputProps } from './chip-input'

const noop = () => undefined

const meta = {
  title: 'Atoms/ChipInput',
  component: ChipInput,
  args: {
    value: '',
    placeholder: 'Category name',
    maxLength: 20,
    confirmLabel: 'Create category',
    onChangeText: noop,
    onConfirm: noop,
  },
  argTypes: {
    maxLength: { control: { type: 'number', min: 0, max: 40, step: 1 } },
  },
} satisfies Meta<typeof ChipInput>

export default meta

type Story = StoryObj<typeof meta>

// A ChipInput is controlled: the stories keep its value in state, starting from the given value.
function Controlled({ value: initial, onConfirm, ...props }: ChipInputProps) {
  const [value, setValue] = useState(initial)

  return (
    <ChipInput
      {...props}
      value={value}
      onChangeText={setValue}
      onConfirm={(name) => {
        onConfirm(name)
        setValue('')
      }}
    />
  )
}

/** Change the props in the controls panel, and type in the field. */
export const Playground: Story = {
  render: (args) => <Controlled {...args} />,
}

/** No name yet: the confirm button is disabled. */
export const Empty: Story = {
  render: (args) => (
    <StoryScroll>
      <StorySection title='empty · with a count · without'>
        <Controlled
          {...args}
          value=''
        />
        <Controlled
          {...args}
          value=''
          maxLength={undefined}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** A name typed: the confirm button turns primary. */
export const Typing: Story = {
  render: (args) => (
    <StoryScroll>
      <StorySection title='typing · at the limit'>
        <Controlled
          {...args}
          value='Grocery'
        />
        <Controlled
          {...args}
          value='Weekend trips abroad'
        />
      </StorySection>
    </StoryScroll>
  ),
}

function AddYourOwn() {
  const [names, setNames] = useState<string[]>(['Pets'])
  const [value, setValue] = useState('')

  return (
    <StoryScroll>
      <StorySection title={`confirm adds a chip · ${names.length} added`}>
        <StoryRow>
          {names.map((name) => (
            <Chip
              key={name}
              label={name}
              selected
            />
          ))}
        </StoryRow>
        <ChipInput
          value={value}
          onChangeText={setValue}
          onConfirm={(name) => {
            setNames((current) => [...current, name])
            setValue('')
          }}
          maxLength={20}
        />
      </StorySection>
    </StoryScroll>
  )
}

/** Type a name and confirm: it becomes a selected chip above the field. */
export const Confirm: Story = {
  render: () => <AddYourOwn />,
}
