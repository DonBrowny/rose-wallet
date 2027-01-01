// A message format in use, approved by the user, for .maestro/sms/stopped-format.json (#283): the bank has changed its
// words ("sent today from"), and the format can't read the three newest messages. Made-up data only.
import type { Seed } from '../seed-types'
import { empty } from './empty'

const MADE_UP = 'Made-up message, no money moved.'

export const STOPPED_FORMAT_TEMPLATE = `Rose Old Words: Rs.<AMT> sent from A/C *0000 to <MERCHANT> on 01/12/26. ${MADE_UP}`

export const stoppedFormat: Seed = {
  ...empty,
  name: 'stopped-format',
  description: 'The empty seed with one message format in use, whose bank has changed its words since (#283).',
  data: (now) => ({
    ...(typeof empty.data === 'function' ? empty.data(now) : empty.data),
    formats: [{ id: 1, status: 'approved', template: STOPPED_FORMAT_TEMPLATE }],
  }),
}
