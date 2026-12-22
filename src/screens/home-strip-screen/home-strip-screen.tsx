import { useGetAllCategories, useGetFavoriteCategories, useSetHomeStripCategories } from '@/hooks/use-categories'
import { toPickerCategory, useCreatePickerCategory } from '@/hooks/use-picker-categories'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { HOME_STRIP_SIZE, HomeStripView } from '@/ui/organisms/home-strip-view/home-strip-view'
import { useRouter } from 'expo-router'
import { useState } from 'react'

export function HomeStripScreen() {
  const router = useRouter()
  const all = useGetAllCategories()
  const strip = useGetFavoriteCategories()
  const save = useSetHomeStripCategories()
  const createCategory = useCreatePickerCategory()
  // The user's choice; until the first tap, the categories on the strip now.
  const [chosen, setChosen] = useState<number[]>()
  const selected = chosen ?? strip.data?.map((category) => category.id) ?? []
  const isLoaded = all.data !== undefined && strip.data !== undefined

  function toggle(id: number) {
    setChosen(selected.includes(id) ? selected.filter((other) => other !== id) : [...selected, id])
  }

  // A new category is chosen at once while there is room; it reaches the strip only on Save.
  async function create(name: string) {
    const { id } = await createCategory(name)
    if (!selected.includes(id) && selected.length < HOME_STRIP_SIZE) setChosen([...selected, id])
  }

  function retry() {
    if (all.isError) all.refetch()
    if (strip.isError) strip.refetch()
  }

  function saveStrip() {
    save.mutate(selected, {
      onSuccess: () => router.back(),
      onError: () => showToast({ message: 'Couldn’t save the home strip. Try again.', tone: 'warning' }),
    })
  }

  return (
    <HomeStripView
      categories={isLoaded ? all.data?.map(toPickerCategory) : undefined}
      selected={selected}
      failed={all.isLoadingError || strip.isLoadingError}
      saving={save.isPending}
      onToggle={toggle}
      onCreateCategory={create}
      onBack={() => router.back()}
      onCancel={() => router.back()}
      onSave={saveStrip}
      onRetry={retry}
    />
  )
}
