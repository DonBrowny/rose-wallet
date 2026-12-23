import type {
  DefaultStatementTemplate,
  StatementTemplateList,
  UserStatementTemplate,
} from '@/services/statement-import/statement-templates'
import { Button } from '@/ui/atoms/button/button'
import { Icon } from '@/ui/atoms/icon/icon'
import { SkeletonBlock, SkeletonGroup } from '@/ui/atoms/skeleton-block/skeleton-block'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { SectionLabel } from '@/ui/molecules/section-label/section-label'
import { ToastRoom } from '@/ui/molecules/toast/toast-room'
import { ConfirmDialog } from '@/ui/organisms/confirm-dialog/confirm-dialog'
import { CircleAlert, Lock, Plus, RefreshCw, RotateCw } from 'lucide-react-native'
import { Pressable, ScrollView, View } from 'react-native'
import { COPY_ICON_SIZE, ROW_ICON_SIZE, styles } from './statement-templates-view.styles'

export interface StatementTemplatesViewProps {
  /** Undefined while they load. */
  templates?: StatementTemplateList
  /** They could not be loaded. */
  failed?: boolean
  /** The template whose Delete was tapped: the dialog asks about it. */
  confirmingDelete?: UserStatementTemplate | null
  /** The row id of the template being deleted: its buttons wait. */
  deletingRowId?: number | null
  onBack: () => void
  onNew: () => void
  /** Edit one of the user's templates, by its template id. */
  onEdit: (templateId: string) => void
  /** Edit a copy of a built-in template, by its id. */
  onEditCopy: (templateId: string) => void
  /** Delete on a card: asks first. */
  onDelete: (entry: UserStatementTemplate) => void
  onCancelDelete: () => void
  onConfirmDelete: () => void
  onRetry: () => void
}

/** The name of the built-in template a copy replaces, if it is one. */
function replacedName(list: StatementTemplateList, entry: UserStatementTemplate): string | null {
  const copyOf = entry.template.copyOf
  return list.defaults.find(({ template }) => template.id === copyOf)?.template.name ?? null
}

/** What deleting a template changes: the built-in one takes over again, unless another copy of it stays. */
export function deleteTemplateMessage(list: StatementTemplateList, entry: UserStatementTemplate): string {
  const builtIn = replacedName(list, entry)
  const otherCopy =
    !!builtIn &&
    list.user.some(({ rowId, template }) => rowId !== entry.rowId && template.copyOf === entry.template.copyOf)
  const what = !builtIn
    ? 'Rose stops recognising statements laid out like this one.'
    : otherCopy
      ? `Rose keeps using your other copy of the built-in ${builtIn}.`
      : `Rose goes back to the built-in ${builtIn} for statements from this bank.`
  return `${what} Expenses already imported stay.`
}

/** Statement templates (49): New template, the user's own with Edit and Delete, and the built-in ones. */
export function StatementTemplatesView(props: StatementTemplatesViewProps) {
  const { templates, failed = false, confirmingDelete, onBack, onCancelDelete, onConfirmDelete, onRetry } = props

  return (
    <View style={styles.container}>
      <AppBar
        title='Statement templates'
        onBack={onBack}
      />
      {templates ? (
        <TemplateList
          {...props}
          templates={templates}
        />
      ) : failed ? (
        <EmptyState
          testID='templates-error'
          icon={CircleAlert}
          title='Something went wrong'
          text='Rose couldn’t get your statement templates. Try again, and if it keeps happening, restart the app.'
          actionLabel='Try again'
          actionIcon={RotateCw}
          onAction={onRetry}
          style={styles.state}
        />
      ) : (
        <SkeletonGroup
          testID='templates-loading'
          accessibilityLabel='Loading your statement templates'
          style={styles.loading}
        >
          <SkeletonBlock height={40} />
          <SkeletonBlock
            height={48}
            radius='md'
          />
          <SkeletonBlock
            height={124}
            radius='md'
          />
          <SkeletonBlock
            height={168}
            radius='md'
          />
        </SkeletonGroup>
      )}
      <ConfirmDialog
        testID='templates-delete-dialog'
        visible={!!confirmingDelete && !!templates}
        onClose={onCancelDelete}
        onConfirm={onConfirmDelete}
        title='Delete this template?'
        message={confirmingDelete && templates ? deleteTemplateMessage(templates, confirmingDelete) : ''}
        confirmLabel='Delete'
        destructive
      />
    </View>
  )
}

function TemplateList({
  templates,
  deletingRowId,
  onNew,
  onEdit,
  onEditCopy,
  onDelete,
}: StatementTemplatesViewProps & { templates: StatementTemplateList }) {
  return (
    <ScrollView
      testID='templates-list'
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.intro}>
        <Text
          variant='caption'
          tone='muted'
          paragraph
        >
          A template tells Rose how a bank lays out its statement. Make one from any statement Rose doesn’t recognise.
        </Text>
        <Button
          testID='templates-new'
          label='New template'
          icon={Plus}
          fullWidth
          onPress={onNew}
        />
      </View>

      <SectionLabel
        title='Your templates'
        style={styles.label}
      />
      <View style={styles.cards}>
        {templates.user.length === 0 ? (
          <Text
            testID='templates-none'
            variant='caption'
            tone='muted'
            paragraph
            style={styles.none}
          >
            None yet. Make one with New template, or edit a copy of a built-in one.
          </Text>
        ) : (
          templates.user.map((entry) => (
            <TemplateCard
              key={entry.rowId}
              entry={entry}
              replaces={replacedName(templates, entry)}
              deleting={deletingRowId === entry.rowId}
              onEdit={() => onEdit(entry.template.id)}
              onDelete={() => onDelete(entry)}
            />
          ))
        )}
      </View>

      <SectionLabel
        title='Built in'
        style={styles.builtInLabel}
      />
      <Text
        variant='meta'
        tone='subtle'
        paragraph
        style={styles.builtInNote}
      >
        Editing a built-in template saves your own copy, which Rose uses instead.
      </Text>
      <Surface testID='templates-built-in'>
        {templates.defaults.map((entry, index) => (
          <BuiltInRow
            key={entry.template.id}
            entry={entry}
            divider={index > 0}
            onEditCopy={() => onEditCopy(entry.template.id)}
          />
        ))}
      </Surface>
      <ToastRoom />
    </ScrollView>
  )
}

interface TemplateCardProps {
  entry: UserStatementTemplate
  /** The built-in template this copy replaces. */
  replaces: string | null
  deleting: boolean
  onEdit: () => void
  onDelete: () => void
}

function TemplateCard({ entry, replaces, deleting, onEdit, onDelete }: TemplateCardProps) {
  const { name, bank } = entry.template
  const testID = `templates-user-${entry.rowId}`
  return (
    <Surface
      testID={testID}
      style={styles.card}
    >
      <Text weight='semibold'>{name}</Text>
      {bank ? (
        <Text
          variant='meta'
          tone='subtle'
          style={styles.subtitle}
        >
          {bank}
        </Text>
      ) : null}
      {replaces ? (
        <View style={styles.copyOf}>
          <Icon
            icon={RefreshCw}
            color='brandLink'
            size={COPY_ICON_SIZE}
          />
          <Text
            variant='meta'
            tone='brand'
            style={styles.copyOfText}
          >
            Replaces the built-in {replaces}
          </Text>
        </View>
      ) : null}
      <View style={styles.buttons}>
        <Button
          testID={`${testID}-edit`}
          label='Edit'
          kind='secondary'
          size='sm'
          accessibilityLabel={`Edit ${name}`}
          disabled={deleting}
          onPress={onEdit}
          style={styles.button}
        />
        <Button
          testID={`${testID}-delete`}
          label='Delete'
          kind='danger'
          size='sm'
          accessibilityLabel={`Delete ${name}`}
          disabled={deleting}
          onPress={onDelete}
          style={styles.button}
        />
      </View>
    </Surface>
  )
}

interface BuiltInRowProps {
  entry: DefaultStatementTemplate
  divider: boolean
  onEditCopy: () => void
}

/** A built-in template: read-only. "Edit a copy" until the user has one, then "Replaced by your copy". */
function BuiltInRow({ entry, divider, onEditCopy }: BuiltInRowProps) {
  const { id, name, bank } = entry.template
  const replaced = !!entry.replacedBy
  return (
    <Pressable
      testID={`templates-built-in-${id}`}
      disabled={replaced}
      onPress={onEditCopy}
      accessibilityRole={replaced ? undefined : 'button'}
      accessibilityLabel={replaced ? `${name}, ${bank}, replaced by your copy` : `Edit a copy of ${name}, ${bank}`}
      style={({ pressed }) => styles.row(pressed, divider)}
    >
      <Icon
        icon={Lock}
        color='iconSubtle'
        size={ROW_ICON_SIZE}
      />
      <View style={styles.rowText}>
        <Text
          weight='medium'
          tone={replaced ? 'muted' : 'primary'}
          numberOfLines={2}
        >
          {name}
        </Text>
        <Text
          variant='meta'
          tone='subtle'
          numberOfLines={1}
          style={styles.subtitle}
        >
          {bank}
        </Text>
      </View>
      {replaced ? (
        <Text
          variant='meta'
          tone='subtle'
          style={styles.rowEnd}
        >
          Replaced by your copy
        </Text>
      ) : (
        <Text
          variant='caption'
          weight='medium'
          tone='brand'
          style={styles.rowEnd}
        >
          Edit a copy
        </Text>
      )}
    </Pressable>
  )
}
