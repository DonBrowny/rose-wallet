import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import { CATEGORIES, type CategoryKey } from '@/theme/expense-tokens'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { Chip } from './chip'
import type { ChipSize } from './chip.styles'

const meta = {
  title: 'Atoms/Chip',
  component: Chip,
  args: {
    label: 'Food & dining',
    icon: CATEGORIES.food.icon,
    selected: true,
    size: 'm',
    kind: 'choice',
    tabular: false,
    disabled: false,
  },
  argTypes: {
    // A component cannot be picked in the controls panel.
    icon: { control: false },
    size: { control: 'select', options: ['l', 'm', 'sm', 's'] },
    kind: { control: 'select', options: ['choice', 'add'] },
  },
} satisfies Meta<typeof Chip>

export default meta

type Story = StoryObj<typeof meta>

const sizes: ChipSize[] = ['l', 'm', 'sm', 's']
const sizeNames: Record<ChipSize, string> = {
  l: 'l · 44 high',
  m: 'm · 38 high',
  sm: 'sm · 31 high',
  s: 's · 30 high',
}
const categoryKeys = Object.keys(CATEGORIES) as CategoryKey[]

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** A category with its icon, selected and not, in every size. */
export const Category: Story = {
  render: () => (
    <StoryScroll>
      {sizes.map((size) => (
        <StorySection
          key={size}
          title={sizeNames[size]}
        >
          <StoryRow>
            <Chip
              size={size}
              label={CATEGORIES.food.label}
              icon={CATEGORIES.food.icon}
              selected
            />
            <Chip
              size={size}
              label={CATEGORIES.travel.label}
              icon={CATEGORIES.travel.icon}
            />
            <Chip
              size={size}
              label={CATEGORIES.grocery.label}
              icon={CATEGORIES.grocery.icon}
            />
          </StoryRow>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** The filters above a list, such as the message formats. */
export const Filter: Story = {
  render: () => (
    <StoryScroll>
      {(['s', 'm'] as const).map((size) => (
        <StorySection
          key={size}
          title={sizeNames[size]}
        >
          <StoryRow>
            <Chip
              size={size}
              label='All'
              selected
            />
            <Chip
              size={size}
              label='Needs review'
            />
            <Chip
              size={size}
              label='In use'
            />
            <Chip
              size={size}
              label='Ignored'
            />
          </StoryRow>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/**
 * Budget presets. The digits are tabular. m is the budget sheet's (06-Home-budget-sheet), sm
 * onboarding's (02-Onboarding-budget).
 */
export const AmountPreset: Story = {
  render: () => (
    <StoryScroll>
      {(['m', 'sm', 's'] as const).map((size) => (
        <StorySection
          key={size}
          title={sizeNames[size]}
        >
          <StoryRow>
            {['₹40,000', '₹60,000', '₹85,000', '₹1,20,000'].map((amount) => (
              <Chip
                key={amount}
                size={size}
                label={amount}
                selected={amount === '₹60,000'}
                tabular
              />
            ))}
          </StoryRow>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** The dashed "Add your own" chip, in every size. It is never selected. */
export const AddYourOwn: Story = {
  render: () => (
    <StoryScroll>
      {sizes.map((size) => (
        <StorySection
          key={size}
          title={sizeNames[size]}
        >
          <StoryRow>
            <Chip
              size={size}
              kind='add'
              label='Add your own'
            />
          </StoryRow>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** Held down: an unselected chip fills with statePressedBg. A selected chip keeps its fill. */
export const Pressed: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='rest · pressed'>
        <StoryRow>
          <Chip
            label={CATEGORIES.travel.label}
            icon={CATEGORIES.travel.icon}
          />
          <Chip
            label={CATEGORIES.travel.label}
            icon={CATEGORIES.travel.icon}
            testOnly_pressed
          />
        </StoryRow>
      </StorySection>
      <StorySection title='selected · selected and pressed'>
        <StoryRow>
          <Chip
            label={CATEGORIES.food.label}
            icon={CATEGORIES.food.icon}
            selected
          />
          <Chip
            label={CATEGORIES.food.label}
            icon={CATEGORIES.food.icon}
            selected
            testOnly_pressed
          />
        </StoryRow>
      </StorySection>
      <StorySection title='add · add pressed'>
        <StoryRow>
          <Chip
            kind='add'
            label='Add your own'
          />
          <Chip
            kind='add'
            label='Add your own'
            testOnly_pressed
          />
        </StoryRow>
      </StorySection>
    </StoryScroll>
  ),
}

/** A chip that cannot be picked now, as when four categories are already chosen. */
export const Disabled: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='disabled'>
        <StoryRow>
          <Chip
            size='l'
            label={CATEGORIES.shop.label}
            icon={CATEGORIES.shop.icon}
            disabled
          />
          <Chip
            size='l'
            label={CATEGORIES.health.label}
            icon={CATEGORIES.health.icon}
            disabled
          />
        </StoryRow>
      </StorySection>
    </StoryScroll>
  ),
}

const MAX_PICKED = 4

function CategoryPicker() {
  const [picked, setPicked] = useState<CategoryKey[]>(['food', 'grocery'])
  const isFull = picked.length >= MAX_PICKED

  function toggle(key: CategoryKey) {
    setPicked((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]))
  }

  return (
    <StoryScroll>
      <StorySection title={`pick up to four · ${picked.length} of ${MAX_PICKED}`}>
        <StoryRow>
          {categoryKeys.map((key) => {
            const isPicked = picked.includes(key)
            return (
              <Chip
                key={key}
                size='l'
                label={CATEGORIES[key].label}
                icon={CATEGORIES[key].icon}
                selected={isPicked}
                disabled={isFull && !isPicked}
                onPress={() => toggle(key)}
              />
            )
          })}
          <Chip
            size='l'
            kind='add'
            label='Add your own'
          />
        </StoryRow>
      </StorySection>
    </StoryScroll>
  )
}

/** Tap to select, as on the onboarding screen. Once four are picked the rest are disabled. */
export const Selection: Story = {
  render: () => <CategoryPicker />,
}
