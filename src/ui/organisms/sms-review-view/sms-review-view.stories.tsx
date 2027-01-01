import { MANY_MORE, MORE_SWIGGY } from '@/gallery/sample-more-spends'
import { APOLLO, LONG, NOW, PVR, SEVEN_LINES, SPENDS, SWIGGY, UNKNOWN } from '@/gallery/sample-spends'
import { STORY_PICKER_CATEGORIES, STORY_SEARCH_CATEGORIES } from '@/gallery/story-categories'
import type { MerchantAnswer, ReviewSpend } from '@/types/review-spend'
import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { SmsReviewView } from './sms-review-view'

const noop = () => {}

const [FOOD] = STORY_PICKER_CATEGORIES

const PETS: PickerCategory = { id: 12, name: 'Pets', look: { kind: 'letter', letter: 'P', slot: 6 } }

/** Makes the category at once, as the screen's database would. */
async function createCategory(name: string): Promise<PickerCategory> {
  return { ...PETS, id: 99, name, look: { kind: 'letter', letter: name[0].toUpperCase(), slot: 6 } }
}

const meta = {
  title: 'Organisms/SmsReviewView',
  component: SmsReviewView,
  args: {
    spends: SPENDS,
    now: NOW,
    mode: 'cards',
    formatsToReview: 3,
    categories: STORY_PICKER_CATEGORIES,
    onMode: noop,
    onSelectCategory: noop,
    onAnswerMerchant: noop,
    onCreateCategory: createCategory,
    onAdd: async () => false,
    onSkip: async () => false,
    onAddMore: noop,
    onOneByOne: noop,
    onUndo: noop,
    onAnswerQuestion: noop,
    onCloseQuestion: noop,
    onOpenFormats: noop,
    onRetry: noop,
    onAllowSms: noop,
    onOpenAdded: noop,
    onOpenSkipped: noop,
    scanned: true,
    onScan: noop,
    onBack: noop,
    onHome: noop,
  },
  parameters: {
    controls: { include: ['mode', 'canUndo', 'failed', 'inboxFailed', 'smsOff', 'scanned'] },
    hideFullScreenButton: true,
  },
  // A fixed size: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='sms-review-frame'
        style={{ height: 740 }}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof SmsReviewView>

export default meta

type Story = StoryObj<typeof meta>

const narrow: Story['decorators'] = [
  (Story) => (
    <View style={{ flex: 1, width: 360 }}>
      <Story />
    </View>
  ),
]

/** Swipe, add, skip, take back and change the view and the categories. */
export const Playground: Story = {
  render: function Reviewed(args) {
    const [spends, setSpends] = useState(SPENDS)
    const [last, setLast] = useState<ReviewSpend | null>(null)
    const [mode, setMode] = useState(args.mode)

    async function take(spend: ReviewSpend) {
      setLast(spend)
      setSpends((current) => current.filter(({ id }) => id !== spend.id))
      return true
    }

    return (
      <SmsReviewView
        {...args}
        spends={spends}
        mode={mode}
        onMode={setMode}
        onAdd={take}
        onSkip={take}
        canUndo={last !== null}
        onUndo={() => {
          if (last) setSpends([last, ...spends])
          setLast(null)
        }}
        onSelectCategory={({ id }, categoryId) => {
          const category = STORY_PICKER_CATEGORIES.find((option) => option.id === categoryId)
          if (category) setSpends(spends.map((spend) => (spend.id === id ? { ...spend, category } : spend)))
        }}
      />
    )
  },
}

/** The queue as cards (13). */
export const Cards: Story = {}

/** After an Add or a Skip: Undo is on. */
export const CanUndo: Story = { args: { canUndo: true, spends: SPENDS.slice(1) } }

/** Nothing known but the amount, and no card behind it. */
export const UnknownCard: Story = { args: { spends: [UNKNOWN] } }

/** The queue as a list (14). */
export const List: Story = { args: { mode: 'list' } }

/** A scan that found nothing, with nothing left from before. The formats that need review come last (#212). */
export const NothingNew: Story = { args: { spends: [] } }

/** The same when every format has been reviewed. */
export const NothingNewNoFormats: Story = { args: { spends: [], formatsToReview: 0 } }

/** Nothing new, and a format in use no longer reads its newest messages: the banner says so (#283). */
export const NothingNewToTeach: Story = { args: { spends: [], formatsToReview: 0, formatsToTeach: 1 } }

/** The same with formats to review too: it counts them together (#283). */
export const NothingNewToReviewAndTeach: Story = { args: { spends: [], formatsToReview: 2, formatsToTeach: 1 } }

/** Opened without a scan, and nothing waits. */
export const NotScanned: Story = { args: { spends: [], scanned: false } }

/** The last scan added spends without asking: the review leads back to them. */
export const Added: Story = { args: { added: { count: 9, total: 4210 } } }

/** It also found payments that were in Rose already. */
export const AddedAndAlreadyInRose: Story = { args: { added: { count: 9, total: 4210, alreadyInRose: 2 } } }

/** That is all it did. */
export const AlreadyInRose: Story = { args: { added: { count: 0, total: 0, alreadyInRose: 2 } } }

/** Nothing left (15), and the last one can be taken back. */
export const ClearCanUndo: Story = { args: { spends: [], canUndo: true } }

/** The messages are read. */
export const Loading: Story = { args: { spends: undefined } }

/** The messages are read, for the list. */
export const LoadingList: Story = { args: { spends: undefined, mode: 'list' } }

/** SMS access was taken away: what was read before can still be reviewed. */
export const SmsOff: Story = { args: { smsOff: true } }

/** The same in the list. */
export const SmsOffList: Story = { args: { smsOff: true, mode: 'list' } }

/** No SMS access, and nothing to review. */
export const SmsOffEmpty: Story = { args: { smsOff: true, spends: [] } }

/** The queue could not be read. */
export const Failed: Story = { args: { spends: undefined, failed: true } }

/** Nothing left, the last one can be taken back, and the new messages could not be read. */
export const InboxFailedCanUndo: Story = { args: { spends: [], canUndo: true, inboxFailed: true } }

/** 360 dp wide: a long merchant, message and category, and a large amount. The card is as high as its message. */
export const Narrow: Story = {
  args: { spends: [LONG, SWIGGY] },
  decorators: narrow,
}

/** The same in the list. */
export const NarrowList: Story = { args: { spends: [LONG, UNKNOWN], mode: 'list' }, decorators: narrow }

/** 67: "+ New" pressed on the top card and "Grocery" typed: four chips stay, and Groceries is offered first. */
export const NamingCategory: Story = { args: { startChips: { startNaming: 'Grocery' } } }

/** 68: Pets just made from "+ New", chosen for the top card, with its line. */
export const CategoryCreated: Story = {
  args: {
    categories: [...STORY_PICKER_CATEGORIES, PETS],
    spends: SPENDS.map((spend, index) => (index === 0 ? { ...spend, category: PETS } : spend)),
    startChips: { startCreated: PETS },
  },
}

/** Thirteen categories: under the card, the four used most lately and "Search" in place of "+ New". */
export const ManyCategories: Story = { args: { categories: STORY_SEARCH_CATEGORIES } }

/** Thirteen categories, "Search" pressed and "Pet care" typed: Create first, then the close matches. */
export const SearchingCategory: Story = {
  args: { categories: STORY_SEARCH_CATEGORIES, startChips: { startQuery: 'Pet care' } },
}

/** A merchant whose name is new but looks like one Rose knows: the card asks (#203). */
export const SameMerchant: Story = { args: { merchantLikeness: () => ({ name: 'Swiggy', confirmed: false }) } }

/** After Yes: the card has the merchant's own name and category. */
export const SameMerchantConfirmed: Story = {
  args: {
    spends: [{ ...SWIGGY, merchant: 'Swiggy', category: FOOD }, ...SPENDS.slice(1)],
    merchantLikeness: () => ({ name: 'Swiggy', confirmed: true }),
  },
}

/** The least room there is: a small phone, 360 by 640 dp, a message of seven lines and the question under it (#212). */
export const SameMerchantNarrow: Story = {
  args: {
    canUndo: true,
    spends: [SEVEN_LINES, ...SPENDS],
    merchantLikeness: () => ({ name: 'Swiggy', confirmed: false }),
  },
  decorators: [
    (Story) => (
      <View style={{ height: 640, width: 360 }}>
        <Story />
      </View>
    ),
  ],
}

/** The question in the list, 360 dp wide: a long name, one answered with Yes, and one that needs no question. */
export const SameMerchantList: Story = {
  args: {
    mode: 'list',
    spends: [SWIGGY, APOLLO, PVR],
    merchantLikeness: ({ id }) =>
      id === SWIGGY.id
        ? { name: 'Swiggy Instamart Quick Commerce Private Limited', confirmed: false }
        : id === APOLLO.id
          ? { name: 'Apollo Pharmacy', confirmed: true }
          : null,
  },
  decorators: narrow,
}

/** The second spend asks, so its No comes up where the first one's Skip was; after No, its own Skip is there (#211). */
export const ListAnswers: Story = {
  args: { mode: 'list' },
  render: function Answered(args) {
    const [spends, setSpends] = useState(SPENDS)
    const [answer, setAnswer] = useState<MerchantAnswer>('unsure')

    async function take(spend: ReviewSpend) {
      setSpends((current) => current.filter(({ id }) => id !== spend.id))
      return true
    }

    return (
      <SmsReviewView
        {...args}
        spends={spends}
        onAdd={take}
        onSkip={take}
        merchantLikeness={({ id }) =>
          id === APOLLO.id && answer !== 'different' ? { name: 'Apollo', confirmed: answer === 'same' } : null
        }
        onAnswerMerchant={(_, given) => setAnswer(given)}
      />
    )
  },
}

/** After the Add that made Rose sure: more of that merchant to add together, before the next spend (#207). */
export const MoreSpends: Story = { args: { canUndo: true, offers: [MORE_SWIGGY] } }

/** The same in the list, where the spend was. */
export const MoreSpendsList: Story = { args: { mode: 'list', offers: [{ ...MORE_SWIGGY, position: 1 }] } }

/** 360 dp wide: more than a hundred, a long merchant and category, and amounts in crores. */
export const NarrowMoreSpends: Story = { args: { canUndo: true, offers: [MANY_MORE] }, decorators: narrow }

/** The same in the list. */
export const NarrowMoreSpendsList: Story = {
  args: { mode: 'list', offers: [{ ...MANY_MORE, position: 0 }] },
  decorators: narrow,
}

/** The link to the skipped spends ends the content: under the cards (#207). */
export const Skipped: Story = { args: { spends: [SWIGGY], skipped: 4 } }

/** At the end of the list. */
export const SkippedList: Story = { args: { mode: 'list', spends: [SWIGGY], skipped: 4 } }

/** Nothing left: what was skipped stays in reach, under the one format to review. */
export const SkippedClear: Story = { args: { spends: [], canUndo: true, skipped: 1250, formatsToReview: 1 } }

/** All there can be once nothing is left, on a phone 360 dp wide: SMS access is off, and the last scan added some. */
export const NarrowClear: Story = {
  args: {
    spends: [],
    canUndo: true,
    smsOff: true,
    added: { count: 9, total: 4210 },
    skipped: 1250,
    formatsToReview: 1250,
  },
  decorators: narrow,
}

/** Opened without a scan, with nothing waiting. */
export const SkippedNotScanned: Story = { args: { spends: [], scanned: false, skipped: 4 } }
