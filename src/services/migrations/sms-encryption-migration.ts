import { smsMessages } from '@/db/schema'
import { getDrizzleDb } from '@/services/database/db'
import {
  encryptTextWithSecret,
  generateSecret,
  getEncryptionSecret,
  LEGACY_SECRET,
  setEncryptionSecret,
  tryDecryptTextWithSecret,
} from '@/utils/crypto/secure-text'
import { eq } from 'drizzle-orm'
import { Migration } from './migration-runner'

async function run(): Promise<void> {
  const db = getDrizzleDb()
  const smsCount = await db.select().from(smsMessages).limit(1)
  const hasSmsMessages = smsCount.length > 0

  const newSecret = generateSecret()

  if (!hasSmsMessages) {
    setEncryptionSecret(newSecret)
    return
  }

  const allSms = await db.select().from(smsMessages)
  let unreadable = 0

  await db.transaction(async (tx) => {
    for (const sms of allSms) {
      const decryptedSender = tryDecryptTextWithSecret(sms.sender, LEGACY_SECRET)
      const decryptedBody = tryDecryptTextWithSecret(sms.body, LEGACY_SECRET)
      // A row not written with LEGACY_SECRET is left exactly as it is, so start-up goes on.
      if (decryptedSender === null || decryptedBody === null) {
        unreadable += 1
        continue
      }

      const encryptedSender = encryptTextWithSecret(decryptedSender, newSecret)
      const encryptedBody = encryptTextWithSecret(decryptedBody, newSecret)

      await tx
        .update(smsMessages)
        .set({
          sender: encryptedSender,
          body: encryptedBody,
        })
        .where(eq(smsMessages.id, sms.id))
    }
  })
  if (unreadable > 0) {
    console.warn(`sms-encryption-migration: left ${unreadable} SMS as they were (could not decrypt them)`)
  }
  setEncryptionSecret(newSecret)
}

export const smsEncryptionMigration: Migration = {
  id: 'sms-encryption-v1',
  name: 'SMS Encryption Migration',
  shouldRun: () => !getEncryptionSecret(),
  run,
}
