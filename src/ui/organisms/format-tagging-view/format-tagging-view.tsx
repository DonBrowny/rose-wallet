import type { ApprovalProblem } from '@/types/format-approval'
import type { MessageFormatDetail } from '@/types/message-format'
import { Icon } from '@/ui/atoms/icon/icon'
import { SkeletonBlock, SkeletonGroup } from '@/ui/atoms/skeleton-block/skeleton-block'
import { StatusPill } from '@/ui/atoms/status-pill/status-pill'
import { StepDots } from '@/ui/atoms/step-dots/step-dots'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import type { TextTone } from '@/ui/atoms/text/text.styles'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { Banner } from '@/ui/molecules/banner/banner'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { FooterActionBar } from '@/ui/molecules/footer-action-bar/footer-action-bar'
import { formatExpenseDay } from '@/utils/date/format-expense-day'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { approvalBanner } from '@/utils/message-format/approval-words'
import {
  canTag,
  isInRange,
  messageWords,
  tagValues,
  type ExampleTags,
  type MessageWord,
  type TagField,
} from '@/utils/message-format/example-tags'
import { FORMAT_STATUS } from '@/utils/message-format/format-filter'
import { formatHeading } from '@/utils/message-format/format-kind'
import { senderName } from '@/utils/message-format/sender-name'
import {
  CircleAlert,
  CircleCheck,
  CircleDashed,
  IndianRupee,
  Landmark,
  MessageSquareOff,
  RotateCw,
  Store,
  type LucideIcon,
} from 'lucide-react-native'
import { Pressable, ScrollView, View } from 'react-native'
import { ROW_ICON_SIZE, ROW_STATE_ICON_SIZE, SENDER_ICON_SIZE, styles, wordHitSlop } from './format-tagging-view.styles'

/** A message to tag. */
export interface TaggingMessage {
  body: string
  date: Date
  /** The address it came from: "AD-HDFCBK-S". */
  sender: string
}

export interface FormatTaggingViewProps {
  /** Undefined while it loads. */
  format?: MessageFormatDetail
  /** The format could not be loaded. */
  failed?: boolean
  /** The format no longer exists. */
  gone?: boolean
  onRetry: () => void
  /** Up to three messages of the format. */
  examples: TaggingMessage[]
  /** The example shown, from 0. */
  index: number
  /** The words tagged in it. */
  tags: ExampleTags
  /** The field the next tap goes to. None when both are tagged and no row is picked. */
  active?: TagField
  now: Date
  /** Approval is running. */
  saving?: boolean
  /**
   * Why the last approval failed: the taps stay, and the banner says so. A refusal names the example Rose would read
   * wrong, or can't read (#278); 'failed' is any other failure, such as a failed save.
   */
  approveProblem?: ApprovalProblem | 'failed'
  /** Back: the example before, or out of the screen from the first. Android Back does the same. */
  onBack: () => void
  /** A word of the message, by its place in `messageWords`. */
  onTapWord: (index: number) => void
  /** A row: its field takes the next taps. */
  onPick: (field: TagField) => void
  /** Next example, or Approve on the last. */
  onNext: () => void
  /** Ignores the format. Left out when it is in use: "Stop using" does that. */
  onNotExpense?: () => void
}

const PROMPTS: Record<TagField | 'done', { title: string; text: string }> = {
  amount: { title: 'Tap the amount', text: 'Tap the part of the message that is the money spent.' },
  merchant: {
    title: 'Tap the merchant',
    text: 'Tap the words of the shop or person you paid. Words next to each other join.',
  },
  done: { title: 'Check the amount and merchant', text: 'Tap a row to tag it again.' },
}

/**
 * Teaching Rose a format (17): the user taps the amount, then the merchant's words, in up to three of its
 * messages. What the app already read is tagged, so a correct example needs only Next.
 */
export function FormatTaggingView({
  format,
  failed = false,
  gone = false,
  onRetry,
  onBack,
  ...rest
}: FormatTaggingViewProps) {
  if (format) {
    return (
      <Tagging
        {...rest}
        format={format}
        onBack={onBack}
      />
    )
  }

  return (
    <View style={styles.container}>
      <AppBar
        title='Message format'
        onBack={onBack}
      />
      {gone ? (
        <EmptyState
          testID='tagging-gone'
          icon={MessageSquareOff}
          title='This format is gone'
          text='Rose no longer has this message format. Go back to the list.'
          style={styles.state}
        />
      ) : failed ? (
        <EmptyState
          testID='tagging-error'
          icon={CircleAlert}
          title='Something went wrong'
          text='Rose couldn’t open this message format. Try again, or go back to the list.'
          actionLabel='Try again'
          actionIcon={RotateCw}
          onAction={onRetry}
          style={styles.state}
        />
      ) : (
        <SkeletonGroup
          testID='tagging-loading'
          accessibilityLabel='Loading the message format'
          style={styles.loading}
        >
          {[42, 24, 120, 54, 54].map((height, index) => (
            <SkeletonBlock
              key={index}
              height={height}
              radius='md'
            />
          ))}
        </SkeletonGroup>
      )}
    </View>
  )
}

function Tagging({
  format,
  examples,
  index,
  tags,
  active,
  now,
  saving = false,
  approveProblem,
  onBack,
  onTapWord,
  onPick,
  onNext,
  onNotExpense,
}: Omit<FormatTaggingViewProps, 'failed' | 'gone' | 'onRetry'> & { format: MessageFormatDetail }) {
  const example = examples[index]
  const total = examples.length
  const isLast = index === total - 1
  const notExpense = onNotExpense
    ? { label: 'Not an expense', onPress: onNotExpense, disabled: saving, testID: 'tagging-not-expense' }
    : undefined

  return (
    <View style={styles.container}>
      <AppBar
        title={formatHeading(format).title}
        onBack={onBack}
        backLabel={index > 0 ? 'Previous example' : 'Back'}
        right={
          <View style={styles.status}>
            <StatusPill
              testID='tagging-status'
              status={FORMAT_STATUS[format.status]}
            />
          </View>
        }
      />
      {example ? (
        <Example
          example={example}
          index={index}
          total={total}
          tags={tags}
          active={active}
          now={now}
          sender={senderName(format.sender ?? example.sender)}
          onTapWord={onTapWord}
          onPick={onPick}
        />
      ) : (
        <EmptyState
          testID='tagging-empty'
          icon={MessageSquareOff}
          title='No messages to tag'
          text='None of this format’s messages are on this phone.'
          style={[styles.state, styles.scroll]}
        />
      )}
      {example ? (
        <FooterActionBar
          secondary={notExpense}
          primary={{
            label: saving ? 'Approving…' : isLast ? 'Approve' : 'Next example',
            onPress: onNext,
            disabled: saving || !isTagged(example.body, tags),
            testID: 'tagging-next',
          }}
        >
          {approveProblem ? (
            <View
              testID='tagging-approve-error-region'
              accessibilityLiveRegion='polite'
              style={styles.error}
            >
              <Banner
                testID='tagging-approve-error'
                tone='danger'
                icon={CircleAlert}
                {...approvalBanner(approveProblem)}
              />
            </View>
          ) : null}
        </FooterActionBar>
      ) : notExpense ? (
        <FooterActionBar primary={{ ...notExpense, kind: 'secondary' }} />
      ) : null}
    </View>
  )
}

function isTagged(body: string, tags: ExampleTags): boolean {
  const { amount, merchant } = tagValues(body, messageWords(body), tags)
  return amount !== undefined && merchant !== undefined
}

interface ExampleProps extends Pick<
  FormatTaggingViewProps,
  'index' | 'tags' | 'active' | 'now' | 'onTapWord' | 'onPick'
> {
  example: TaggingMessage
  total: number
  sender: string
}

function Example({ example, index, total, tags, active, now, sender, onTapWord, onPick }: ExampleProps) {
  const words = messageWords(example.body)
  const values = tagValues(example.body, words, tags)
  const prompt = PROMPTS[active ?? 'done']

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Surface style={styles.sender}>
        <Icon
          icon={Landmark}
          size={SENDER_ICON_SIZE}
          color='brandLink'
        />
        <Text
          variant='caption'
          tone='secondary'
          numberOfLines={1}
          style={styles.senderName}
        >
          {sender}
        </Text>
      </Surface>
      {/* The label is drawn 16 under the bars, not StepDots' 9; TalkBack reads it, not the bars. */}
      <View
        importantForAccessibility='no-hide-descendants'
        style={styles.steps}
      >
        <StepDots
          testID='tagging-steps'
          total={total}
          step={index + 1}
        />
      </View>
      <Text
        variant='label'
        tone='subtle'
        style={styles.exampleLabel}
      >
        {`Example ${index + 1} of ${total}`}
      </Text>
      <View
        testID='tagging-prompt-region'
        accessibilityLiveRegion='polite'
        style={styles.prompt}
      >
        <Text
          testID='tagging-prompt'
          variant='headingSm'
          accessibilityRole='header'
        >
          {prompt.title}
        </Text>
      </View>
      <Text
        variant='caption'
        tone='muted'
        paragraph
        style={styles.promptText}
      >
        {prompt.text}
      </Text>
      <View
        testID='tagging-message'
        style={styles.message}
      >
        {wordRuns(words).map((run) => (
          <View
            key={run[0]}
            testID={`tagging-run-${run[0]}`}
            style={styles.run(joinsMerchant(run[run.length - 1], tags))}
          >
            {run.map((at) => (
              <Word
                key={at}
                index={at}
                words={words}
                tags={tags}
                active={active}
                onPress={onTapWord}
              />
            ))}
          </View>
        ))}
      </View>
      <Text
        variant='meta'
        tone='subtle'
        style={styles.received}
      >
        {`${formatExpenseDay(example.date, now)} · from ${example.sender}`}
      </Text>
      <View style={styles.rows}>
        <TagRow
          field='amount'
          icon={IndianRupee}
          label='Amount'
          value={values.amount === undefined ? undefined : formatCurrency(values.amount, true)}
          hint='Tap it in the message above'
          active={active === 'amount'}
          onPick={onPick}
        />
        <TagRow
          field='merchant'
          icon={Store}
          label='Merchant'
          value={values.merchant}
          hint='Tap its words in the message above'
          active={active === 'merchant'}
          onPick={onPick}
        />
      </View>
    </ScrollView>
  )
}

/** Whether a word is a merchant word that is joined to the next one. */
function joinsMerchant(index: number, { merchant }: ExampleTags): boolean {
  return isInRange(index, merchant) && index < merchant!.to
}

/** The words by the runs of text between spaces they make up, as indexes. */
function wordRuns(words: readonly MessageWord[]): number[][] {
  const runs: number[][] = []
  words.forEach((word, index) => {
    if (index === 0 || !words[index - 1].joinsNext) runs.push([])
    runs[runs.length - 1].push(index)
  })
  return runs
}

interface WordProps extends Pick<FormatTaggingViewProps, 'tags' | 'active'> {
  index: number
  words: MessageWord[]
  onPress: (index: number) => void
}

function Word({ index, words, tags, active, onPress }: WordProps) {
  const word = words[index]
  const isAmount = index === tags.amount
  const isMerchant = isInRange(index, tags.merchant)
  const look = {
    tagged: isAmount || isMerchant,
    joinsBefore: isMerchant && index > tags.merchant!.from,
    joinsAfter: joinsMerchant(index, tags),
    startsRun: index === 0 || !words[index - 1].joinsNext,
    endsRun: !word.joinsNext,
  }
  const enabled = active !== undefined && canTag(words, tags, active, index)
  const tag = isAmount ? 'amount' : isMerchant ? 'merchant' : undefined

  return (
    <Pressable
      testID={`tagging-word-${index}`}
      accessibilityRole='button'
      accessibilityLabel={tag ? `${word.text}, ${tag}` : word.text}
      accessibilityState={{ selected: look.tagged, disabled: !enabled }}
      disabled={!enabled}
      hitSlop={wordHitSlop(look)}
      onPress={() => onPress(index)}
      style={({ pressed }) => styles.word(look, pressed)}
    >
      <Text
        variant='mono'
        style={styles.wordText(look.tagged)}
      >
        {word.text}
      </Text>
    </Pressable>
  )
}

interface TagRowProps {
  field: TagField
  icon: LucideIcon
  label: string
  value?: string
  /** What to do, in the active row before anything is tagged. */
  hint: string
  active: boolean
  onPick: (field: TagField) => void
}

function TagRow({ field, icon, label, value, hint, active, onPick }: TagRowProps) {
  const shown = value ?? (active ? hint : 'Not set')
  const tone: TextTone = value ? 'primary' : active ? 'brand' : 'subtle'

  return (
    <Pressable
      testID={`tagging-row-${field}`}
      accessibilityRole='button'
      accessibilityLabel={`${label}, ${shown}`}
      accessibilityHint={active ? undefined : value ? `Tag the ${field} again` : `Tag the ${field}`}
      accessibilityState={{ selected: active }}
      onPress={() => onPick(field)}
      style={({ pressed }) => styles.row(active, pressed)}
    >
      <Icon
        icon={icon}
        size={ROW_ICON_SIZE}
        color='iconSubtle'
      />
      <View style={styles.rowText}>
        <Text
          variant='label'
          tone='subtle'
        >
          {label}
        </Text>
        <Text
          testID={`tagging-row-${field}-value`}
          variant='body'
          tone={tone}
          numberOfLines={1}
          style={styles.rowValue}
        >
          {shown}
        </Text>
      </View>
      <Icon
        testID={`tagging-row-${field}-${value ? 'done' : 'to-do'}`}
        icon={value ? CircleCheck : CircleDashed}
        size={ROW_STATE_ICON_SIZE}
        color={value ? 'brandLink' : 'iconSubtle'}
      />
    </Pressable>
  )
}
