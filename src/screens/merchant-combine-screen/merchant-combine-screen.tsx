import { useCombineMerchants } from '@/hooks/use-merchant-edits'
import { combinedMessage } from '@/screens/merchant-screen/merchant-screen'
import { useListedMerchants } from '@/screens/merchants-screen/merchants-screen'
import type { MerchantOverview } from '@/services/database/merchant-overviews-repository'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { ConfirmDialog } from '@/ui/organisms/confirm-dialog/confirm-dialog'
import { MerchantsView } from '@/ui/organisms/merchants-view/merchants-view'
import { combineQuestion } from '@/utils/merchant/combine-message'
import { similarMerchants } from '@/utils/merchant/find-merchants'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { GitMerge } from 'lucide-react-native'
import { useMemo, useState } from 'react'
import { Keyboard } from 'react-native'

/**
 * Picks the merchant to combine this one with, those with a similar name first, and asks before it does it. This one
 * stays. A combine cut short leaves the other in this list, and choosing it again finishes the job.
 */
export function MerchantCombineScreen() {
  const router = useRouter()
  const id = Number(useLocalSearchParams<{ id: string }>().id)
  const { overviews, categories, listed, failed, retry } = useListedMerchants()
  const combine = useCombineMerchants()
  const [picked, setPicked] = useState<MerchantOverview | null>(null)
  const [isAsking, setIsAsking] = useState(false)
  const merchant = overviews?.find((row) => row.id === id)
  const others = listed?.filter((row) => row.id !== id)
  // Compares every name with every other: slow with hundreds of merchants, so not on each render.
  const similarIds = useMemo(
    () => (merchant && overviews ? similarMerchants(merchant, overviews).map((row) => row.id) : []),
    [merchant, overviews]
  )

  function ask(otherId: number) {
    // Otherwise Android brings the keyboard back over the list when the dialog closes.
    Keyboard.dismiss()
    setPicked(overviews?.find((row) => row.id === otherId) ?? null)
    setIsAsking(true)
  }

  function confirm() {
    setIsAsking(false)
    if (!picked || !merchant || combine.isPending) return
    combine.mutate(
      { keptId: id, removedId: picked.id },
      {
        onSuccess: () => {
          router.back()
          showToast({ message: combinedMessage(merchant.name, merchant.count + picked.count) })
        },
        onError: () => showToast({ message: 'Couldn’t combine them. Try again.', tone: 'warning' }),
      }
    )
  }

  const question =
    picked &&
    merchant &&
    combineQuestion({
      kept: merchant,
      removed: picked,
      categoryName: (categoryId) => categories.find((category) => category.id === categoryId)?.name ?? '',
    })

  return (
    <>
      <MerchantsView
        title={merchant ? `Combine ${merchant.name} with` : 'Combine with'}
        merchants={others}
        similar={similarIds.flatMap((similarId) => others?.find((row) => row.id === similarId) ?? [])}
        failed={failed}
        onBack={() => router.back()}
        onOpen={ask}
        onRetry={retry}
      />
      <ConfirmDialog
        testID='merchant-combine-dialog'
        visible={isAsking}
        onClose={() => setIsAsking(false)}
        onConfirm={confirm}
        destructive
        icon={GitMerge}
        title={question?.title ?? ''}
        message={question?.message ?? ''}
        confirmLabel='Combine'
      />
    </>
  )
}
