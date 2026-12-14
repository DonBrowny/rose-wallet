import { DuplicateReviewList } from '@/components/duplicate-review-list/duplicate-review-list'
import { Loading } from '@/components/loading/loading'
import { MerchantReviewCard } from '@/components/merchant-review-card/merchant-review-card'
import { StatementImportDone } from '@/components/statement-import-done/statement-import-done'
import { StatementImportSummary } from '@/components/statement-import-summary/statement-import-summary'
import { StatementPasswordForm } from '@/components/statement-password-form/statement-password-form'
import { StatementTemplateChoice } from '@/components/statement-template-choice/statement-template-choice'
import { TemplateBuilder } from '@/components/template-builder/template-builder'
import { Button } from '@/components/ui/button/button'
import { Text } from '@/components/ui/text/text'
import { DEFAULT_CATEGORIES } from '@/constants/categories'
import { invalidateExpenseQueries } from '@/hooks/invalidate-expense-queries'
import { useGetFavoriteCategories } from '@/hooks/use-categories'
import { STATEMENT_IMPORTS_QUERY_KEY } from '@/hooks/use-statement-imports'
import { useStatementImportStore } from '@/hooks/use-statement-import-store'
import { STATEMENT_TEMPLATES_QUERY_KEY } from '@/hooks/use-statement-templates'
import type { StatementImportPlan } from '@/services/statement-import/import-statement'
import { localDateFromCalendarDate } from '@/utils/date/local-date-from-calendar-date'
import type { StatementTemplate } from '@/utils/statement/types'
import { useQueryClient } from '@tanstack/react-query'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'
import { FlatList, Pressable, View } from 'react-native'
import { styles } from './import-statement-screen.styles'

interface StatementPeriod {
  start: Date | null
  end: Date | null
}

function statementPeriod(plan: StatementImportPlan): StatementPeriod {
  const dates = plan.input.rows.map((row) => row.date).sort()
  if (dates.length === 0) return { start: null, end: null }
  return { start: localDateFromCalendarDate(dates[0]), end: localDateFromCalendarDate(dates[dates.length - 1]) }
}

function Message({ title, body, onPickAnother }: { title: string; body: string; onPickAnother: () => void }) {
  return (
    <View style={styles.panel}>
      <Text variant='h4'>{title}</Text>
      <Text
        variant='pMd'
        color='muted'
      >
        {body}
      </Text>
      <Button
        title='Choose another file'
        onPress={onPickAnother}
      />
    </View>
  )
}

/**
 * Route param `template`: "new" to build a template from a file, or a template id to edit
 * it. Without it, the screen imports a statement.
 */
export function ImportStatementScreen() {
  const { template: templateParam } = useLocalSearchParams<{ template?: string }>()
  const templateMode = templateParam ? { templateId: templateParam === 'new' ? null : templateParam } : undefined
  const queryClient = useQueryClient()
  const { data: favoriteCategories = [] } = useGetFavoriteCategories()
  const step = useStatementImportStore((state) => state.step)
  const file = useStatementImportStore((state) => state.file)
  const plan = useStatementImportStore((state) => state.plan)
  const reviewPairs = useStatementImportStore((state) => state.reviewPairs)
  const separate = useStatementImportStore((state) => state.separate)
  const report = useStatementImportStore((state) => state.report)
  const merchants = useStatementImportStore((state) => state.merchants)
  const sheetRows = useStatementImportStore((state) => state.sheetRows)
  const templateTarget = useStatementImportStore((state) => state.templateTarget)
  const actions = useStatementImportStore.getState()

  // Nothing of an unfinished import outlives the screen: no bytes, no password, no plan
  useEffect(() => () => useStatementImportStore.getState().reset(), [])

  const categories = favoriteCategories.length > 0 ? favoriteCategories.map((c) => c.name) : DEFAULT_CATEGORIES

  async function afterCommit(result: string) {
    if (result !== 'committed') return
    invalidateExpenseQueries(queryClient)
    queryClient.invalidateQueries({ queryKey: STATEMENT_IMPORTS_QUERY_KEY })
  }

  async function changeMerchant(action: Promise<void>) {
    await action
    invalidateExpenseQueries(queryClient)
  }

  function pickAnother() {
    actions.reset()
    actions.pickFile({ template: templateMode })
  }

  async function saveTemplate(template: StatementTemplate) {
    const result = await actions.saveTemplate(template)
    if (result === 'failed') return
    queryClient.invalidateQueries({ queryKey: STATEMENT_TEMPLATES_QUERY_KEY })
    if (result === 'saved') router.back()
  }

  function renderStep() {
    switch (step.kind) {
      case 'pick':
        return (
          <View style={styles.panel}>
            <Text variant='h4'>{templateMode ? 'Pick a statement' : 'Import a bank statement'}</Text>
            <Text
              variant='pMd'
              color='muted'
            >
              {templateMode
                ? 'Pick an Excel or CSV statement from the bank this template is for. Rose learns the layout from it on this phone; nothing is imported.'
                : 'Pick an Excel or CSV statement downloaded from your bank. Rose reads it on this phone and keeps only the transactions, never the file.'}
            </Text>
            {step.notice && (
              <Text
                variant='pSm'
                color='error'
              >
                {step.notice}
              </Text>
            )}
            <Button
              title='Choose file'
              onPress={() => actions.pickFile({ template: templateMode })}
            />
            <Pressable
              accessibilityRole='button'
              onPress={() => actions.pickFile({ anyType: true, template: templateMode })}
            >
              <Text
                variant='pSm'
                color='primary'
                style={styles.link}
              >
                Can&apos;t select your file? Browse all files
              </Text>
            </Pressable>
            {!templateMode && (
              <>
                <Pressable
                  accessibilityRole='button'
                  onPress={() => router.push('/(shared)/statement-imports')}
                >
                  <Text
                    variant='pSm'
                    color='primary'
                    style={styles.link}
                  >
                    Past imports
                  </Text>
                </Pressable>
                {/* Replace, not push: the templates screen opens this screen again to build a template */}
                <Pressable
                  accessibilityRole='button'
                  onPress={() => router.replace('/(shared)/statement-templates')}
                >
                  <Text
                    variant='pSm'
                    color='primary'
                    style={styles.link}
                  >
                    Statement templates
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        )

      case 'reading':
        return (
          <Loading
            title='Reading statement'
            description={file ? `Opening ${file.name}...` : 'Opening the file...'}
          />
        )

      case 'planning':
        return (
          <Loading
            title='Checking for duplicates'
            description='Comparing the statement with the transactions Rose already has...'
          />
        )

      case 'importing':
        return (
          <Loading
            title='Importing'
            description='Adding the new transactions...'
          />
        )

      case 'password':
        return (
          <StatementPasswordForm
            fileName={file?.name ?? 'This file'}
            wrongPassword={step.wrongPassword}
            onSubmit={(password) => actions.submitPassword(password)}
            onCancel={() => actions.reset()}
          />
        )

      case 'unsupported-encryption':
        return (
          <Message
            title="Can't open this file"
            body='Its password protection is of a kind Rose cannot open. Open the file in Excel or your bank app, save a copy without the password, and import that copy.'
            onPickAnother={pickAnother}
          />
        )

      case 'choose-template':
        return (
          <StatementTemplateChoice
            templates={step.templates}
            onChoose={(templateId) => actions.chooseTemplate(templateId)}
          />
        )

      case 'build-template': {
        if (!sheetRows || !templateTarget) return null
        const base = templateTarget.base
        return (
          <TemplateBuilder
            rows={sheetRows}
            base={base}
            intro={
              !templateMode
                ? "Rose doesn't know this statement's layout yet. Set it up once from this file, and Rose recognises the next statement from this bank."
                : base
                  ? 'Check the layout against this file and change what differs.'
                  : 'Rose learns the layout from this file, and recognises statements like it from then on.'
            }
            saveLabel={templateMode ? 'Save template' : 'Save and import'}
            cancelLabel={templateMode ? 'Cancel' : 'Choose another file'}
            onSave={saveTemplate}
            onCancel={templateMode ? () => router.back() : pickAnother}
          />
        )
      }

      case 'error':
        return (
          <Message
            title='Import failed'
            body={step.message}
            onPickAnother={pickAnother}
          />
        )

      case 'summary': {
        if (!plan) return null
        const { summary } = plan
        const duplicates = Object.values(summary.duplicates).reduce((sum, count) => sum + count, 0)
        const period = statementPeriod(plan)
        return (
          <StatementImportSummary
            fileName={plan.input.fileName}
            templateName={plan.input.template.name}
            bank={plan.bank}
            account={plan.account}
            periodStart={period.start}
            periodEnd={period.end}
            counts={{ new: summary.inserts, alreadyInRose: duplicates - summary.toReview, toReview: summary.toReview }}
            changed={step.changed}
            onContinue={async () => afterCommit(await actions.continueFromSummary())}
            onCancel={() => router.back()}
          />
        )
      }

      case 'review':
        return (
          <DuplicateReviewList
            pairs={reviewPairs}
            separate={separate}
            changed={step.changed}
            onChange={(position, isSeparate) => actions.setSeparate(position, isSeparate)}
            onConfirm={async () => afterCommit(await actions.commit())}
          />
        )

      case 'merchants':
        return (
          <FlatList
            data={merchants}
            keyExtractor={(_item, index) => String(index)}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps='handled'
            ListHeaderComponent={
              <View style={styles.listHeader}>
                <Text variant='h4'>New merchants</Text>
                <Text
                  variant='pMd'
                  color='muted'
                >
                  Give each a category once: all its transactions get it, and so do its next imports.
                </Text>
              </View>
            }
            renderItem={({ item, index }) => (
              <MerchantReviewCard
                item={item}
                categories={categories}
                onCategorize={(name) => changeMerchant(actions.categorize(index, name))}
                onMerge={(into) => changeMerchant(actions.merge(index, into))}
                onRename={(name) => changeMerchant(actions.rename(index, name))}
              />
            )}
            ListFooterComponent={
              <Button
                title='Done'
                onPress={() => actions.finishMerchantReview()}
              />
            }
          />
        )

      case 'done': {
        if (!report || !plan) return null
        const end = statementPeriod(plan).end
        return (
          <StatementImportDone
            added={report.inserted}
            alreadyInRose={report.rowCount - report.inserted}
            separated={report.separated}
            monthLabel={end ? end.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : null}
            onOpenMonth={() => {
              if (!end) return
              router.replace({
                pathname: '/(shared)/expense-history',
                params: { year: String(end.getFullYear()), month: String(end.getMonth()) },
              })
            }}
            onClose={() => router.back()}
          />
        )
      }
    }
  }

  const title = templateMode ? (templateMode.templateId ? 'Edit Template' : 'New Template') : null
  return (
    <>
      {title && <Stack.Screen options={{ headerTitle: title }} />}
      {renderStep()}
    </>
  )
}
