import type { StatementImport } from '@/db/schema'
import { Button } from '@/ui/atoms/button/button'
import { Icon } from '@/ui/atoms/icon/icon'
import { SkeletonBlock, SkeletonGroup } from '@/ui/atoms/skeleton-block/skeleton-block'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { ToastRoom } from '@/ui/molecules/toast/toast-room'
import { ConfirmDialog } from '@/ui/organisms/confirm-dialog/confirm-dialog'
import { formatPeriod } from '@/utils/date/format-date-range'
import { formatDayMonthYear } from '@/utils/date/format-day-month-year'
import { formatMaskedAccount } from '@/utils/formatter/format-masked-account'
import { receiptsDeletedToo } from '@/utils/receipt/receipt-words'
import { CircleAlert, FileSpreadsheet, FileUp, History, RotateCcw, RotateCw } from 'lucide-react-native'
import { FlatList, View } from 'react-native'
import { FILE_ICON_SIZE, styles } from './past-imports-view.styles'

export interface PastImportsViewProps {
  /** The latest first. Undefined while they load. */
  imports?: StatementImport[]
  /** They could not be loaded. */
  failed?: boolean
  /** The import whose Undo import was tapped: the dialog asks about it. */
  confirmingUndo?: StatementImport | null
  /** How many receipts the expenses it added have: the dialog says that they go too. */
  confirmingReceipts?: number
  /** The import being undone: its button waits. */
  undoingId?: number | null
  onBack: () => void
  /** Undo import on a card: asks first. */
  onUndo: (record: StatementImport) => void
  onCancelUndo: () => void
  onConfirmUndo: () => void
  /** No imports yet: opens the import flow. */
  onImport: () => void
  onRetry: () => void
}

/** What undoing an import removes. */
export function undoImportMessage({ insertedCount }: StatementImport, receiptCount = 0): string {
  const removes =
    insertedCount === 0
      ? 'It added no transactions, so only the record of the import goes.'
      : insertedCount === 1
        ? 'This removes the 1 transaction it added. Transactions Rose already had stay.'
        : `This removes the ${insertedCount} transactions it added. Transactions Rose already had stay.`
  // "It" would be the file, which the sentence before is about.
  const keptWith = insertedCount === 1 ? 'that transaction' : 'them'
  return `${removes} You can import the file again later.${receiptsDeletedToo(receiptCount, keptWith)}`
}

/** Past imports (52): a card for each statement imported, with Undo import; No imports yet (54) without any. */
export function PastImportsView(props: PastImportsViewProps) {
  const {
    imports,
    failed = false,
    confirmingUndo,
    confirmingReceipts,
    onBack,
    onCancelUndo,
    onConfirmUndo,
    onImport,
    onRetry,
  } = props

  return (
    <View style={styles.container}>
      <AppBar
        title='Past imports'
        onBack={onBack}
      />
      {imports?.length ? (
        <ImportList
          {...props}
          imports={imports}
        />
      ) : imports ? (
        <EmptyState
          testID='imports-empty'
          icon={History}
          title='No imports yet'
          text='Statements you import show up here, so you can undo one if something looks wrong.'
          actionLabel='Import a statement'
          actionIcon={FileUp}
          onAction={onImport}
          style={styles.state}
        />
      ) : failed ? (
        <EmptyState
          testID='imports-error'
          icon={CircleAlert}
          title='Something went wrong'
          text='Rose couldn’t get your past imports. Try again, and if it keeps happening, restart the app.'
          actionLabel='Try again'
          actionIcon={RotateCw}
          onAction={onRetry}
          style={styles.error}
        />
      ) : (
        <SkeletonGroup
          testID='imports-loading'
          accessibilityLabel='Loading your past imports'
          style={styles.loading}
        >
          <SkeletonBlock height={40} />
          {[0, 1, 2].map((key) => (
            <SkeletonBlock
              key={key}
              height={152}
              radius='md'
            />
          ))}
        </SkeletonGroup>
      )}
      <ConfirmDialog
        testID='imports-undo-dialog'
        visible={!!confirmingUndo}
        onClose={onCancelUndo}
        onConfirm={onConfirmUndo}
        title='Undo this import?'
        message={confirmingUndo ? undoImportMessage(confirmingUndo, confirmingReceipts) : ''}
        confirmLabel='Undo import'
        destructive
        icon={RotateCcw}
      />
    </View>
  )
}

function ImportList({ imports, undoingId, onUndo }: PastImportsViewProps & { imports: StatementImport[] }) {
  return (
    <FlatList
      testID='imports-list'
      data={imports}
      keyExtractor={({ id }) => String(id)}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={
        <Text
          variant='caption'
          tone='muted'
          paragraph
        >
          Each statement you imported. Undo removes only the transactions that import added.
        </Text>
      }
      renderItem={({ item }) => (
        <ImportCard
          record={item}
          undoing={undoingId === item.id}
          onUndo={() => onUndo(item)}
        />
      )}
      ListFooterComponent={ToastRoom}
    />
  )
}

interface ImportCardProps {
  record: StatementImport
  undoing: boolean
  onUndo: () => void
}

function ImportCard({ record, undoing, onUndo }: ImportCardProps) {
  const testID = `imports-card-${record.id}`
  const account = formatMaskedAccount(record.account)
  return (
    <Surface
      testID={testID}
      style={styles.card}
    >
      <View style={styles.title}>
        <Text
          weight='semibold'
          style={styles.name}
        >
          {record.templateName}
        </Text>
        {account ? (
          <Text
            variant='meta'
            tone='subtle'
            tabular
            accessibilityLabel={`account ending ${record.account?.trim()}`}
          >
            {account}
          </Text>
        ) : null}
      </View>
      <View style={styles.file}>
        <Icon
          icon={FileSpreadsheet}
          color='iconSubtle'
          size={FILE_ICON_SIZE}
        />
        <Text
          variant='meta'
          tone='muted'
          numberOfLines={1}
          ellipsizeMode='middle'
          style={styles.fileName}
        >
          {record.fileName}
        </Text>
      </View>
      {record.periodStart && record.periodEnd ? (
        <Text
          variant='meta'
          tone='muted'
          style={styles.line}
        >
          {formatPeriod(record.periodStart, record.periodEnd)}
        </Text>
      ) : null}
      <Text
        variant='meta'
        tone='subtle'
        style={styles.line}
      >
        {record.insertedCount} added, {record.duplicateCount} already in Rose · imported{' '}
        {formatDayMonthYear(record.importedAt)}
      </Text>
      <Button
        testID={`${testID}-undo`}
        label='Undo import'
        kind='secondary'
        size='sm'
        icon={RotateCcw}
        fullWidth
        disabled={undoing}
        accessibilityLabel={`Undo import of ${record.fileName}`}
        onPress={onUndo}
        style={styles.undo}
      />
    </Surface>
  )
}
