import { useGetAllCategories } from '@/hooks/use-categories'
import { useMerchants } from '@/hooks/use-merchants'
import { usePickerCategories } from '@/hooks/use-picker-categories'
import type { MerchantOverview } from '@/services/database/merchant-overviews-repository'
import { MerchantsView, type ListedMerchant } from '@/ui/organisms/merchants-view/merchants-view'
import { merchantCategoryLine, type CategoryLine } from '@/utils/merchant/describe-merchant'
import { useRouter } from 'expo-router'

export function toListedMerchant(merchant: MerchantOverview, categories: readonly CategoryLine[]): ListedMerchant {
  const { id, name, otherNames, count } = merchant
  const { label, look } = merchantCategoryLine(merchant, categories)
  return { id, name, otherNames, count, look, category: label }
}

/** The merchants with what a list of them needs, and how loading went: for this screen and the one that combines. */
export function useListedMerchants() {
  const merchants = useMerchants()
  const all = useGetAllCategories()
  const categories = usePickerCategories()

  return {
    overviews: merchants.data,
    categories,
    listed: merchants.data && all.data ? merchants.data.map((row) => toListedMerchant(row, categories)) : undefined,
    failed: merchants.isLoadingError || all.isLoadingError,
    retry: () => {
      if (merchants.isError) merchants.refetch()
      if (all.isError) all.refetch()
    },
  }
}

/** Settings › Merchants. */
export function MerchantsScreen() {
  const router = useRouter()
  const { listed, failed, retry } = useListedMerchants()

  return (
    <MerchantsView
      title='Merchants'
      merchants={listed}
      failed={failed}
      onBack={() => router.back()}
      onOpen={(id) => router.push({ pathname: '/(shared)/settings/merchant/[id]', params: { id: String(id) } })}
      onRetry={retry}
    />
  )
}
