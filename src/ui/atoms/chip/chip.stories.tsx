import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import { CATEGORIES, type CategoryKey } from '@/theme/expense-tokens'
import type { CategoryLetterLook } from '@/utils/category/category-look'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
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
    stretch: false,
    disabled: false,
  },
  argTypes: {
    // A component cannot be picked in the controls panel.
    icon: { control: false },
    size: { control: 'select', options: ['l', 'm', 'preset', 'filter', 's'] },
    kind: { control: 'select', options: ['choice', 'add'] },
  },
} satisfies Meta<typeof Chip>

export default meta

type Story = StoryObj<typeof meta>

const sizes: ChipSize[] = ['l', 'm', 'preset', 'filter', 's']
const sizeNames: Record<ChipSize, string> = {
  l: 'l · 44 high',
  m: 'm · 38 high',
  preset: 'preset · 38 high, meta text',
  filter: 'filter · 34 high',
  s: 's · 30 high',
}
const amounts = ['₹40,000', '₹60,000', '₹85,000', '₹1,20,000']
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

const pets: CategoryLetterLook = { kind: 'letter', letter: 'P', slot: 6 }

/** A category with no icon shows its letter (68). A label too long for the row is cut. */
export const Letter: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='selected · not selected'>
        <StoryRow>
          <Chip
            label='Pets'
            letter={pets}
            selected
          />
          <Chip
            label='Pets'
            letter={pets}
          />
        </StoryRow>
      </StorySection>
      <StorySection title='a long name'>
        <Chip
          label='Weekend trips with the whole family and friends from college'
          letter={{ kind: 'letter', letter: 'W', slot: 5 }}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** The filters above a list, such as the message formats. */
export const Filter: Story = {
  render: () => (
    <StoryScroll>
      {(['filter', 's', 'm'] as const).map((size) => (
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
 * Budget presets (DESIGN-TODO item 9): preset is the size of onboarding (02) and the budget sheet
 * (06), with tabular digits. m and s are here to compare. stretch draws them at equal widths, as
 * BudgetInput does when the four do not fit in one row.
 */
export const AmountPreset: Story = {
  render: () => (
    <StoryScroll>
      {(['preset', 'm', 's'] as const).map((size) => (
        <StorySection
          key={size}
          title={sizeNames[size]}
        >
          <StoryRow>
            {amounts.map((amount) => (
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
      <StorySection title='preset · stretch, two columns'>
        <View style={storyStyles.grid}>
          {[amounts.slice(0, 2), amounts.slice(2)].map((row) => (
            <View
              key={row.join()}
              style={storyStyles.gridRow}
            >
              {row.map((amount) => (
                <View
                  key={amount}
                  style={storyStyles.gridCell}
                >
                  <Chip
                    size='preset'
                    label={amount}
                    selected={amount === '₹60,000'}
                    tabular
                    stretch
                  />
                </View>
              ))}
            </View>
          ))}
        </View>
      </StorySection>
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

/** The dashed "+ New" at the end of a category picker (66), in brandLink. It is never selected. */
export const New: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='rest · pressed'>
        <StoryRow>
          <Chip
            size='s'
            kind='new'
            label='New'
          />
          <Chip
            size='s'
            kind='new'
            label='New'
            testOnly_pressed
          />
        </StoryRow>
      </StorySection>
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

const storyStyles = StyleSheet.create((theme) => ({
  grid: {
    alignSelf: 'stretch',
    gap: theme.spacing.xs,
  },
  gridRow: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  gridCell: {
    flex: 1,
  },
}))
