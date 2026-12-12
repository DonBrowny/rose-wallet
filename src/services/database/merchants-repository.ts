import { merchants, type Merchant } from '@/db/schema'
import { eq } from 'drizzle-orm'
import type { AppDb } from './app-db'

export async function getOrCreateMerchantIdByName(db: AppDb, name: string): Promise<number> {
  const trimmed = name.trim()
  const existing = await db.select().from(merchants).where(eq(merchants.name, trimmed))
  if (existing[0]?.id) return existing[0].id as number
  return createMerchant(db, trimmed)
}

export async function createMerchant(db: AppDb, name: string): Promise<number> {
  const [row] = await db.insert(merchants).values({ name }).returning({ id: merchants.id })
  return row.id
}

export async function getMerchants(db: AppDb): Promise<Merchant[]> {
  return db.select().from(merchants)
}
