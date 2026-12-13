import { categories } from '@/db/schema'
import { eq } from 'drizzle-orm'
import type { AppDb } from './app-db'

export async function getOrCreateCategoryIdByName(db: AppDb, name: string): Promise<number> {
  const trimmed = name.trim()
  const [existing] = await db.select({ id: categories.id }).from(categories).where(eq(categories.name, trimmed))
  if (existing) return existing.id
  const [created] = await db.insert(categories).values({ name: trimmed }).returning({ id: categories.id })
  return created.id
}
