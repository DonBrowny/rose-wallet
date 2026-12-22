import { Category } from '@/db/schema'
import {
  getAllCategories,
  getFavoriteCategories,
  setHomeStripCategories,
} from '@/services/database/categories-repository'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

export const FAVORITE_CATEGORIES_QUERY_KEY = ['favorite-categories'] as const
export const ALL_CATEGORIES_QUERY_KEY = ['all-categories'] as const

/** Every category, in the order they were made. */
export function useGetAllCategories() {
  return useQuery<Category[]>({
    queryKey: ALL_CATEGORIES_QUERY_KEY,
    queryFn: getAllCategories,
  })
}

export function useGetFavoriteCategories() {
  return useQuery<Category[]>({
    queryKey: FAVORITE_CATEGORIES_QUERY_KEY,
    queryFn: getFavoriteCategories,
  })
}

/** Saves the four categories of the Home strip (57), by id. */
export function useSetHomeStripCategories() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: setHomeStripCategories,
    onSuccess: (data) => {
      queryClient.setQueryData(FAVORITE_CATEGORIES_QUERY_KEY, data)
      queryClient.invalidateQueries({ queryKey: ALL_CATEGORIES_QUERY_KEY })
    },
  })
}
