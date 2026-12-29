import { androidKeyboard, sessionEnd } from '@/test-utils/android-keyboard'
import { STORY_SEARCH_CATEGORIES } from '@/gallery/story-categories'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import type { ReactElement } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardSessionEnd } from './atoms/text-field/keyboard-session'
import * as chipStories from './molecules/category-chips/category-chips.stories'
import { MerchantCard } from './molecules/merchant-card/merchant-card'
import * as merchantStories from './molecules/merchant-card/merchant-card.stories'
import * as importStories from './organisms/import-statement-view/import-statement-view.stories'
import * as onboardingStories from './organisms/onboarding-categories-view/onboarding-categories-view.stories'
import * as recategoriseStories from './organisms/recategorise-sheet/recategorise-sheet.stories'
import * as renameStories from './organisms/rename-merchant-sheet/rename-merchant-sheet.stories'
import * as screenshotStories from './organisms/screenshot-sheet/screenshot-sheet.stories'
import * as reviewStories from './organisms/sms-review-view/sms-review-view.stories'
import * as builderStories from './organisms/template-builder-view/template-builder-view.stories'

jest.mock('./atoms/text-field/blur-now')

// Every place of the app that takes a field away while the user can be typing in it (#240). The keyboard closes there,
// also when the field is gone from the screen before React Native's blur arrives. A new place belongs here too.

const chips = composeStories(chipStories)
const cards = composeStories(merchantStories)
const statement = composeStories(importStories)
const onboarding = composeStories(onboardingStories)
const recategorise = composeStories(recategoriseStories)
const rename = composeStories(renameStories)
const screenshot = composeStories(screenshotStories)
const builder = composeStories(builderStories)
const review = composeStories(reviewStories)

const press = (testID: string) => () => fireEvent.press(screen.getByTestId(testID))
const goesOnTo = (next: ReactElement) => () => screen.rerender(<App>{next}</App>)

function App({ children }: { children: ReactElement }) {
  return (
    <GestureHandlerRootView>
      {children}
      <KeyboardSessionEnd />
    </GestureHandlerRootView>
  )
}

interface Place {
  shown: ReactElement
  /** Opens the field, where it is not there from the start. */
  open?: () => unknown
  field: string
  /** What takes the field away. */
  leave: () => unknown
}

const PLACES: Record<string, Place> = {
  'the share sheet, from "How much was it?" to "Already recorded?"': {
    shown: <screenshot.NoAmount />,
    field: 'screenshot-amount-input',
    leave: goesOnTo(<screenshot.AlreadyRecorded />),
  },
  'the share sheet, from the amount under "Check and add" to "Added"': {
    shown: <screenshot.CheckEditingAmount />,
    field: 'screenshot-amount-input',
    leave: goesOnTo(<screenshot.Added />),
  },
  'the share sheet, from the merchant under "Check and add" to "Added"': {
    shown: <screenshot.Check />,
    field: 'screenshot-merchant',
    leave: goesOnTo(<screenshot.Added />),
  },
  'the category chips, a chip tapped while a new one is named': {
    shown: <chips.WithNew />,
    open: press('category-new'),
    field: 'category-name-input',
    leave: press('category-1'),
  },
  'the category chips, a chip tapped while searching': {
    shown: <chips.Search />,
    open: press('category-search'),
    field: 'category-find-input',
    leave: press('category-2'),
  },
  'the SMS review, Skip while a new category is named on the card': {
    shown: <review.Playground />,
    open: press('review-category-new'),
    field: 'review-category-name-input',
    leave: press('review-skip'),
  },
  'the SMS review, Add while a category is searched on the card': {
    shown: <review.Playground categories={STORY_SEARCH_CATEGORIES} />,
    open: press('review-category-search'),
    field: 'review-category-find-input',
    leave: press('review-add'),
  },
  'the category sheet, a category tapped while a new one is named': {
    shown: <recategorise.Naming />,
    field: 'recategorise-name-input',
    leave: press('recategorise-option-1'),
  },
  'the category sheet with its search, closed': {
    shown: <recategorise.Search />,
    field: 'recategorise-search-input',
    leave: goesOnTo(<recategorise.Search visible={false} />),
  },
  'the sheet that renames a merchant, closed': {
    shown: <rename.Open />,
    field: 'merchant-rename-name',
    leave: goesOnTo(<rename.Open visible={false} />),
  },
  'onboarding, a category named that is there already': {
    shown: <onboarding.NamingCloseMatch />,
    field: 'onboarding-new-category-input',
    leave: () => fireEvent.press(screen.getByRole('button', { name: /^Use / })),
  },
  'a merchant of an import, its name saved': {
    shown: <MerchantCard {...(cards.Failing.args as React.ComponentProps<typeof MerchantCard>)} />,
    open: press('merchant-rename'),
    field: 'merchant-name-input',
    leave: press('merchant-save-name'),
  },
  'the import, from the password to the reading': {
    shown: <statement.Password />,
    field: 'import-password',
    leave: goesOnTo(<statement.Reading />),
  },
  'the template builder, a step back from the names': {
    shown: <builder.Preview />,
    field: 'builder-name',
    leave: goesOnTo(<builder.Columns />),
  },
}

afterEach(() => jest.restoreAllMocks())

it.each(Object.entries(PLACES))('%s: the keyboard closes', async (_, { shown, open, field, leave }) => {
  await render(<App>{shown}</App>)
  await open?.()
  const before = sessionEnd()
  const keyboard = androidKeyboard()
  await keyboard.focus(field)

  await leave()
  expect(screen.queryByTestId(field)).toBeNull()
  await keyboard.draw()
  await keyboard.blurArrives()

  expect(keyboard.isOpen()).toBe(false)
  expect(sessionEnd()).not.toBe(before)
})
