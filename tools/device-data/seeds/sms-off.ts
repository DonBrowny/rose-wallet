// The empty seed on a phone where the app has never had SMS access, so it has read none of the inbox.
import type { Seed } from '../seed-types'
import { empty } from './empty'

export const smsOff: Seed = {
  ...empty,
  name: 'sms-off',
  description: 'The empty seed with SMS access off since the start: no message has been read.',
  smsAccess: false,
}
