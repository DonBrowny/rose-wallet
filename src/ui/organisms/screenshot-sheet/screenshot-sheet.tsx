import { useScreenReaderEnabled } from '@/hooks/use-screen-reader-enabled'
import { useTapPause } from '@/hooks/use-tap-pause'
import type { ReadScreenshot } from '@/types/screenshot'
import type { SharePlace } from '@/types/share-place'
import { Button } from '@/ui/atoms/button/button'
import { IconButton } from '@/ui/atoms/icon-button/icon-button'
import { SkeletonBlock } from '@/ui/atoms/skeleton-block/skeleton-block'
import { Surface } from '@/ui/atoms/surface/surface'
import { TextField } from '@/ui/atoms/text-field/text-field'
import { Text } from '@/ui/atoms/text/text'
import type { ActionPairButton } from '@/ui/molecules/action-pair/action-pair'
import { AmountField } from '@/ui/molecules/amount-field/amount-field'
import { CategoryChips } from '@/ui/molecules/category-chips/category-chips'
import { CategoryChoiceRow } from '@/ui/molecules/category-choice-row/category-choice-row'
import { DuplicateSides } from '@/ui/molecules/duplicate-sides/duplicate-sides'
import { ExpenseRow } from '@/ui/molecules/expense-row/expense-row'
import { ScreenshotCard } from '@/ui/molecules/screenshot-card/screenshot-card'
import { BottomSheet, type BottomSheetProps } from '@/ui/organisms/bottom-sheet/bottom-sheet'
import { UNCATEGORIZED_LOOK } from '@/utils/category/category-look'
import { formatExpenseDay } from '@/utils/date/format-expense-day'
import { formatExpenseMoment } from '@/utils/date/format-expense-moment'
import { comparedSides } from '@/utils/expense/compared-sides'
import { sameExpenseWithScreenshotLine } from '@/utils/expense/same-expense-line'
import { formatAmount } from '@/utils/formatter/format-amount'
import { leftOutNote, sharePlaceLabel } from '@/utils/screenshot/share-place-words'
import { Ban, CircleCheck, Image as ImageIcon, Pencil, type LucideIcon } from 'lucide-react-native'
import { View } from 'react-native'
import type {
  AlreadyInRoseState,
  NothingToAddState,
  ScreenshotNameOffer,
  ScreenshotSheetCategory,
  ScreenshotSheetState,
} from './screenshot-sheet-state'
import { EDIT_ICON_SIZE, SKELETON_BLOCKS, styles } from './screenshot-sheet.styles'

export interface ScreenshotSheetProps {
  visible: boolean
  /** What the sheet says now. Keep it while the sheet slides away. */
  state: ScreenshotSheetState
  /** Which image of several shared at once: "Screenshot 2 of 4" above the title. None, or one of one, for one image. */
  place?: SharePlace
  /** A save is under way: the button that saves is off, so that nothing is saved twice. */
  isSaving?: boolean
  /** The last answer could not be saved: said under the title, where it is in view. The buttons can be tapped again. */
  problem?: string
  /** A swipe down, a tap outside, Android's Back, and Close under Nothing to add. */
  onClose: () => void
  /** Cancel, while Rose reads and before anything is added. */
  onCancel: () => void
  /** Takes back what was added, or takes the screenshot off the expense it joined. */
  onUndo: () => void
  onDone: () => void
  onAdd: () => void
  /** The pencil: isEditingAmount comes next. */
  onEditAmount: () => void
  onChangeAmount: (amount: string) => void
  onChangeMerchant: (merchant: string) => void
  onSelectCategory: (id: number) => void
  /** Change, and All categories. */
  onOpenCategories: () => void
  /** The recorded expense stays the one there is, deleted or not. */
  onSameExpense: () => void
  onAddAsNew: () => void
  onAddAnyway: () => void
  /** Yes to the name offer under Added. */
  onRememberName: () => void
  /** For stories: the amount does not take the focus, so no keyboard opens and no cursor blinks. */
  testOnly_noKeyboard?: boolean
}

const TITLES: Record<ScreenshotSheetState['kind'], { title: string; icon?: LucideIcon }> = {
  reading: { title: 'Reading the screenshot', icon: ImageIcon },
  added: { title: 'Added', icon: CircleCheck },
  check: { title: 'Check and add', icon: ImageIcon },
  'already-in-rose': { title: 'Already in Rose', icon: CircleCheck },
  'already-recorded': { title: 'Already recorded?' },
  'no-amount': { title: 'How much was it?', icon: ImageIcon },
  'nothing-to-add': { title: 'Nothing to add', icon: Ban },
}

const BROUGHT_BY: Record<AlreadyInRoseState['expense']['source'], string> = {
  sms: 'The bank’s SMS brought this payment. The screenshot is now with it, and it still counts once.',
  statement: 'Your statement brought this payment. The screenshot is now with it, and it still counts once.',
  manual: 'You typed this payment in. The screenshot is now with it, and it still counts once.',
  screenshot: 'An earlier screenshot brought this payment. This one is now with it, and it still counts once.',
}

const HAD_SCREENSHOT = 'This payment has a screenshot already, so nothing changed. It still counts once.'

const NOT_COUNTED: Record<NothingToAddState['reason'], string> = {
  failed: 'This payment failed, so Rose didn’t count it. The screenshot wasn’t kept.',
  pending: 'This payment is still pending, so Rose didn’t count it. The screenshot wasn’t kept.',
  received: 'This is money you received, so it isn’t an expense. The screenshot wasn’t kept.',
  'no-payment': 'Rose found no payment in this image. The image wasn’t kept.',
  unreadable: 'Rose couldn’t read this image, so it wasn’t kept. Try sharing the payment again.',
}

const KEPT = 'Kept encrypted on this phone'

/** What the buttons answer now: one answer about another expense is another one. */
function roleOf(state: ScreenshotSheetState): string {
  return state.kind === 'already-recorded' ? `${state.kind}-${state.recorded.id}` : state.kind
}

/**
 * What Rose makes of a payment screenshot that was shared to it (75 to 81), over the app it came from. One sheet that
 * goes from "Reading" to the result, and stays until the user closes it. Each result shows the part of the screenshot
 * Rose read. The buttons stay at the foot; the rest scrolls.
 */
export function ScreenshotSheet({ visible, state, place, onClose, ...rest }: ScreenshotSheetProps) {
  const { title, icon } = TITLES[state.kind]
  const note = leftOutNote(place)
  // Each state has its buttons where the last one had its own: the second tap of a double tap is no answer.
  const isSettled = useTapPause(visible ? roleOf(state) : 'closed')
  const isScreenReaderEnabled = useScreenReaderEnabled()
  const canFocus = !rest.testOnly_noKeyboard

  return (
    <BottomSheet
      testID='screenshot-sheet'
      visible={visible}
      onClose={onClose}
      // Before the title, so TalkBack reads it first.
      label={sharePlaceLabel(place)}
      title={title}
      titleIcon={icon}
      scrollable
      pinActions
      actions={actionsFor(state, { onClose, ...rest }, isSettled)}
    >
      {note ? (
        <Text
          testID='screenshot-left-out'
          variant='caption'
          tone='muted'
          paragraph
          style={styles.problem}
        >
          {note}
        </Text>
      ) : null}
      {rest.problem ? (
        <Text
          testID='screenshot-problem'
          variant='caption'
          tone='danger'
          paragraph
          accessibilityLiveRegion='polite'
          style={styles.problem}
        >
          {rest.problem}
        </Text>
      ) : null}
      <SheetBody
        state={state}
        canFocus={canFocus}
        // The keyboard would take TalkBack to the field before it has read the question.
        canFocusUnasked={canFocus && !isScreenReaderEnabled}
        {...rest}
        // It comes where the finger may still be from Add, once the keyboard has closed.
        onRememberName={() => {
          if (isSettled()) rest.onRememberName()
        }}
      />
    </BottomSheet>
  )
}

type SheetHandlers = Omit<ScreenshotSheetProps, 'visible' | 'state' | 'place' | 'testOnly_noKeyboard'>

function actionsFor(
  state: ScreenshotSheetState,
  handlers: SheetHandlers,
  isSettled: () => boolean
): BottomSheetProps['actions'] {
  const button = (name: string, label: string, onPress: () => void, disabled = false): ActionPairButton => ({
    testID: `screenshot-${name}`,
    label,
    disabled,
    onPress: () => {
      if (isSettled()) onPress()
    },
  })
  const { isSaving = false } = handlers
  const cancel = button('cancel', 'Cancel', handlers.onCancel)
  const undo = button('undo', 'Undo', handlers.onUndo, isSaving)
  const done = button('done', 'Done', handlers.onDone)
  const same = (label: string) => button('same', label, handlers.onSameExpense, isSaving)
  const asNew = button('new', 'Add as new', handlers.onAddAsNew, isSaving)

  switch (state.kind) {
    case 'reading':
      return { primary: { ...cancel, kind: 'secondary' } }
    case 'added':
      return { secondary: undo, primary: done }
    case 'already-in-rose':
      return state.expense.hadScreenshot ? { primary: done } : { secondary: undo, primary: done }
    case 'check':
    case 'no-amount':
      return {
        secondary: cancel,
        primary: button('add', 'Add', handlers.onAdd, isSaving || !(Number(state.amount) > 0)),
      }
    case 'already-recorded':
      return state.recorded.isDeleted
        ? { secondary: same('Leave it deleted'), primary: asNew }
        : { secondary: asNew, primary: same('Same expense') }
    case 'nothing-to-add':
      return {
        ...(state.screenshot && { secondary: button('add-anyway', 'Add anyway', handlers.onAddAnyway) }),
        primary: button('close', 'Close', handlers.onClose),
      }
  }
}

interface SheetBodyProps extends Omit<SheetHandlers, 'onClose'> {
  state: ScreenshotSheetState
  /** A field the user asked for takes the focus, with TalkBack too: what they tapped is gone. */
  canFocus: boolean
  /** A field that is there from the start may take it as well. */
  canFocusUnasked: boolean
}

function SheetBody({ state, canFocus, canFocusUnasked, ...on }: SheetBodyProps) {
  switch (state.kind) {
    case 'reading':
      return (
        <>
          <View style={styles.skeleton}>
            {SKELETON_BLOCKS.map((block) => (
              <SkeletonBlock
                key={block.height}
                {...block}
              />
            ))}
          </View>
          <Text
            variant='caption'
            tone='muted'
            paragraph
          >
            On this phone. Nothing is sent anywhere.
          </Text>
        </>
      )
    case 'added':
      return (
        <>
          <Amount amount={state.amount} />
          <Merchant name={state.merchant} />
          <Moment date={state.date} />
          <Category
            category={state.category}
            onPress={on.onOpenCategories}
          />
          {state.nameOffer ? (
            <NameOffer
              {...state.nameOffer}
              disabled={on.isSaving}
              onYes={on.onRememberName}
            />
          ) : null}
          <ReadPart
            {...state.screenshot}
            footnote={KEPT}
          />
        </>
      )
    case 'check':
      return (
        <>
          {state.isEditingAmount ? (
            <AmountField
              testID='screenshot-amount-input'
              value={state.amount}
              onChangeText={on.onChangeAmount}
              autoFocus={canFocus}
              style={styles.amountField}
            />
          ) : (
            <Amount
              amount={Number(state.amount)}
              merchant={state.merchant}
              onEdit={on.onEditAmount}
            />
          )}
          <Moment
            date={state.date}
            isUnderField={state.isEditingAmount}
          />
          <TextField
            testID='screenshot-merchant'
            label={state.isNewMerchant ? 'Merchant · new to Rose' : 'Merchant'}
            value={state.merchant}
            // A long name takes the lines it needs, and is one line of text.
            multiline
            submitBehavior='blurAndSubmit'
            onChangeText={(name) => on.onChangeMerchant(name.replace(/\s*\n\s*/g, ' '))}
            autoCapitalize='words'
            style={styles.field}
          />
          <View style={styles.categories}>
            <CategoryChips
              testID='screenshot-category'
              size='l'
              categories={state.categories}
              selectedId={state.categoryId}
              onSelect={on.onSelectCategory}
              onShowAll={on.onOpenCategories}
            />
          </View>
          <Text
            variant='meta'
            tone='subtle'
            style={styles.hint}
          >
            Pick one, and Rose remembers it for this merchant.
          </Text>
          <ReadPart {...state.screenshot} />
        </>
      )
    case 'already-in-rose': {
      const { merchant, amount, date, look, source, hadScreenshot = false } = state.expense
      return (
        <>
          <Explanation>{hadScreenshot ? HAD_SCREENSHOT : BROUGHT_BY[source]}</Explanation>
          <Surface style={styles.expense}>
            <ExpenseRow
              testID='screenshot-expense'
              merchant={merchant}
              merchantLines={0}
              amount={`₹${formatAmount(amount)}`}
              look={look}
              source={source}
              // A statement and a typed expense tell the day only.
              detail={formatExpenseDay(date, state.now, source === 'sms' || source === 'screenshot')}
              divider={false}
            />
          </Surface>
          <ReadPart
            {...state.screenshot}
            {...(!hadScreenshot && { heading: 'Added to this expense', footnote: KEPT })}
          />
        </>
      )
    }
    case 'already-recorded':
      return (
        <>
          <DuplicateSides
            sides={comparedSides('This screenshot', state)}
            merchantLines={0}
          />
          {state.recorded.isDeleted ? null : (
            <Text
              testID='screenshot-same-line'
              variant='caption'
              tone='muted'
              paragraph
              style={styles.line}
            >
              {sameExpenseWithScreenshotLine(state)}
            </Text>
          )}
        </>
      )
    case 'no-amount':
      return (
        <>
          <Explanation>
            {`Rose couldn’t read the amount.${state.merchant === null || !state.date ? '' : ' The rest is filled in.'}`}
          </Explanation>
          <AmountField
            testID='screenshot-amount-input'
            value={state.amount}
            onChangeText={on.onChangeAmount}
            autoFocus={canFocusUnasked}
            style={styles.amountField}
          />
          {state.merchant === null ? null : <Merchant name={state.merchant} />}
          <Moment
            date={state.date}
            isUnderField={state.merchant === null}
          />
          <Category
            category={state.category}
            onPress={on.onOpenCategories}
          />
          <ReadPart
            {...state.screenshot}
            heading='Your screenshot'
          />
        </>
      )
    case 'nothing-to-add':
      return (
        <>
          <Explanation>{NOT_COUNTED[state.reason]}</Explanation>
          {state.screenshot ? <ReadPart {...state.screenshot} /> : null}
        </>
      )
  }
}

interface AmountProps {
  amount: number
  /** Read with the amount where the merchant comes only later, in a field. */
  merchant?: string
  onEdit?: () => void
}

function Amount({ amount, merchant, onEdit }: AmountProps) {
  const text = formatAmount(amount)
  return (
    <View style={styles.amount}>
      {/* Read as one amount, not as "₹" and a number. */}
      <View
        testID='screenshot-amount'
        accessible
        accessibilityLabel={merchant ? `₹${text}, ${merchant}` : `₹${text}`}
        style={styles.figure}
      >
        <Text
          variant='headingSm'
          tone='subtle'
        >
          ₹
        </Text>
        <View style={styles.number}>
          <Text
            variant='amountLg'
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {text}
          </Text>
        </View>
      </View>
      {onEdit ? (
        <IconButton
          testID='screenshot-edit-amount'
          icon={Pencil}
          iconSize={EDIT_ICON_SIZE}
          color='brandLink'
          accessibilityLabel='Edit amount'
          onPress={onEdit}
        />
      ) : null}
    </View>
  )
}

function Merchant({ name }: { name: string }) {
  return (
    <Text
      testID='screenshot-merchant-name'
      variant='titleLg'
      style={styles.merchant}
    >
      {name}
    </Text>
  )
}

// A date that was not read is never shown as if it had been.
function Moment({ date, isUnderField = false }: { date: Date | null; isUnderField?: boolean }) {
  return (
    <Text
      variant='caption'
      tone='muted'
      paragraph
      style={isUnderField ? styles.merchant : undefined}
    >
      {date ? formatExpenseMoment(date, true) : 'Rose couldn’t read the date, so it will be today’s.'}
    </Text>
  )
}

function Explanation({ children }: { children: string }) {
  return (
    <Text
      testID='screenshot-why'
      tone='muted'
      paragraph
    >
      {children}
    </Text>
  )
}

function Category({ category, onPress }: { category: ScreenshotSheetCategory | null; onPress: () => void }) {
  return (
    <CategoryChoiceRow
      testID='screenshot-change-category'
      {...(category ?? { name: 'Uncategorized', look: UNCATEGORIZED_LOOK })}
      onPress={onPress}
      style={styles.category}
    />
  )
}

const NAME_OFFER: Record<ScreenshotNameOffer['status'], (merchant: string, readName: string) => string> = {
  open: (merchant, readName) => `Always use ${merchant} for ${readName}?`,
  remembered: (merchant, readName) => `Rose now uses ${merchant} for ${readName}.`,
  changed: (_, readName) => `Rose didn’t remember ${readName}. Your merchants have changed meanwhile.`,
}

/** One quiet line, which can be left alone. TalkBack says the answer to Yes, whose button is gone then. */
function NameOffer({
  merchant,
  readName,
  status,
  disabled,
  onYes,
}: ScreenshotNameOffer & { disabled?: boolean; onYes: () => void }) {
  return (
    <View style={styles.offer}>
      <Text
        testID='screenshot-name-offer'
        variant='caption'
        tone='muted'
        paragraph
        accessibilityLiveRegion='polite'
        style={styles.offerText}
      >
        {NAME_OFFER[status](merchant, readName)}
      </Text>
      {status === 'open' ? (
        <Button
          testID='screenshot-remember-name'
          kind='secondary'
          size='sm'
          label='Yes'
          accessibilityLabel={`Yes, always use ${merchant}`}
          disabled={disabled}
          onPress={onYes}
        />
      ) : null}
    </View>
  )
}

function ReadPart(props: ReadScreenshot & { heading?: string; footnote?: string }) {
  return (
    <ScreenshotCard
      testID='screenshot-read-part'
      {...props}
      style={styles.screenshot}
    />
  )
}
