import {
  useCombineMerchants,
  useRemoveMerchantName,
  useRenameMerchant,
  useSetMerchantCategorySetting,
} from '@/hooks/use-merchant-edits'
import { useCreatePickerCategory } from '@/hooks/use-picker-categories'
import { useListedMerchants } from '@/screens/merchants-screen/merchants-screen'
import type { MerchantOverview } from '@/services/database/merchant-overviews-repository'
import { expenseCount } from '@/ui/molecules/category-manage-row/category-manage-row'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { ConfirmDialog } from '@/ui/organisms/confirm-dialog/confirm-dialog'
import { MerchantView, type MerchantDetails } from '@/ui/organisms/merchant-view/merchant-view'
import { combineQuestion } from '@/utils/merchant/combine-message'
import { learnedCategory, merchantCategoryLine, type CategoryLine } from '@/utils/merchant/describe-merchant'
import { merchantNamed } from '@/utils/merchant/find-merchants'
import { merchantNameFromKey } from '@/utils/merchant/merchant-name-from-key'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { GitMerge } from 'lucide-react-native'
import { useState } from 'react'

export function toMerchantDetails(
  merchant: MerchantOverview,
  categories: readonly CategoryLine[],
  now = new Date()
): MerchantDetails {
  const { name, count, total, setting, otherNames } = merchant
  return {
    name,
    count,
    total,
    setting,
    otherNames,
    look: merchantCategoryLine(merchant, categories).look,
    learned: learnedCategory(merchant, categories, now),
  }
}

/** What a toast says once two merchants are one. */
export function combinedMessage(name: string, count: number): string {
  return `Combined. ${name} now has ${expenseCount(count)}.`
}

/** A merchant, from Settings › Merchants: every change is saved at once. */
export function MerchantScreen() {
  const router = useRouter()
  const id = Number(useLocalSearchParams<{ id: string }>().id)
  const { overviews, categories, listed, failed, retry } = useListedMerchants()
  const createCategory = useCreatePickerCategory()
  const setSetting = useSetMerchantCategorySetting()
  const rename = useRenameMerchant()
  const removeName = useRemoveMerchantName()
  const combine = useCombineMerchants()
  // The merchant that already has the name typed in Rename: the dialog asks whether to combine the two.
  const [taken, setTaken] = useState<{ name: string; by: MerchantOverview } | null>(null)
  const [isAsking, setIsAsking] = useState(false)
  const merchant = listed && overviews?.find((row) => row.id === id)

  function failedToast(message: string) {
    showToast({ message, tone: 'warning' })
  }

  function renameTo(name: string) {
    const by = merchantNamed(name, overviews ?? [], id)
    if (by) {
      setTaken({ name, by })
      setIsAsking(true)
      return
    }
    rename.mutate({ id, name }, { onError: () => failedToast('Couldn’t rename the merchant. Try again.') })
  }

  function combineWithTaken() {
    setIsAsking(false)
    if (!taken || !merchant || combine.isPending) return
    const { name, by } = taken
    combine.mutate(
      { keptId: id, removedId: by.id, name },
      {
        onSuccess: () => showToast({ message: combinedMessage(name, merchant.count + by.count) }),
        onError: () => failedToast('Couldn’t combine them. Try again.'),
      }
    )
  }

  const question =
    taken &&
    merchant &&
    combineQuestion({
      kept: { name: taken.name, setting: merchant.setting },
      removed: taken.by,
      categoryName: (categoryId) => categories.find((category) => category.id === categoryId)?.name ?? '',
      isRename: true,
    })

  return (
    <>
      <MerchantView
        merchant={merchant && toMerchantDetails(merchant, categories)}
        categories={categories}
        failed={failed}
        missing={listed !== undefined && !merchant}
        onSetting={(setting) =>
          setSetting.mutate({ id, setting }, { onError: () => failedToast('Couldn’t save that. Try again.') })
        }
        onCreateCategory={createCategory}
        onRename={renameTo}
        onCombine={() =>
          router.push({ pathname: '/(shared)/settings/merchant/[id]/combine', params: { id: String(id) } })
        }
        onRemoveName={(key) =>
          removeName.mutate(
            { id, key },
            {
              onSuccess: () => showToast({ message: `${merchantNameFromKey(key)} removed` }),
              onError: () => failedToast('Couldn’t remove the name. Try again.'),
            }
          )
        }
        onBack={() => router.back()}
        onRetry={retry}
      />
      <ConfirmDialog
        testID='merchant-taken-dialog'
        visible={isAsking}
        onClose={() => setIsAsking(false)}
        onConfirm={combineWithTaken}
        destructive
        icon={GitMerge}
        title={question?.title ?? ''}
        message={question?.message ?? ''}
        confirmLabel='Combine'
      />
    </>
  )
}
