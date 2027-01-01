// The empty seed with a message format in each status (#116). Seeds hold no messages, so each has 0 messages and
// an unknown sender; what depends on messages is covered by Jest and the stories.
import type { Seed } from '../seed-types'
import { empty } from './empty'

export const messageFormats: Seed = {
  ...empty,
  name: 'message-formats',
  description: 'The empty seed with 3 message formats: 1 needs review, 1 in use, 1 ignored. No messages.',
  data: (now) => ({
    ...(typeof empty.data === 'function' ? empty.data(now) : empty.data),
    formats: [
      {
        id: 1,
        status: 'needs-review',
        template: 'Rs.<AMT> debited from a/c XX4412 on 18-08-26 to <MERCHANT>. Ref 55210934',
      },
      {
        id: 2,
        status: 'approved',
        template: 'Rs <AMT> spent on Card XX8891 at <MERCHANT> on 17-08-26. Avl bal Rs 41,220.10',
      },
      // A spend format: a format of money in is not offered (#270).
      { id: 3, status: 'rejected', template: 'Acct XX7781 debited with Rs <AMT> on 16-08-26. Avl Bal Rs 61,400.00' },
    ],
  }),
}
