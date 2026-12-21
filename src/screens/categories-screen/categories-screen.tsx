import { useGetCategoryTotals } from '@/hooks/use-get-category-totals'
import { useToday } from '@/hooks/use-today'
import { CategoriesView } from '@/ui/organisms/categories-view/categories-view'
import { useRouter } from 'expo-router'

export function CategoriesScreen() {
  const router = useRouter()
  const now = useToday()
  const totals = useGetCategoryTotals(now)

  return (
    <CategoriesView
      month={now.toLocaleDateString('en-US', { month: 'long' })}
      totals={totals.data}
      failed={totals.isLoadingError}
      onBack={() => router.back()}
      onRetry={() => totals.refetch()}
    />
  )
}
