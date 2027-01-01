// Message formats as a version before #270 stored them: every one as money out, also those of money in. The app's
// migration at start gives each the direction of its template, and Message formats then offers only the spends.
// Seeds hold no messages, so each format has 0 messages and an unknown sender.
//   pnpm test:screens message-formats-money-in
//   pnpm device:data check format-directions
import type { Seed } from '../seed-types'
import { empty } from './empty'

export const moneyInFormats: Seed = {
  ...empty,
  name: 'money-in-formats',
  description:
    'The empty seed with 5 message formats stored as money out, as before #270: 3 of money in (one in each status), 2 of spends. No messages.',
  data: (now) => ({
    ...(typeof empty.data === 'function' ? empty.data(now) : empty.data),
    formats: [
      {
        id: 1,
        status: 'needs-review',
        type: 'debit',
        template: 'Rs.<AMT> credited to a/c XX4412 on 18-08-26 by <MERCHANT>. Ref 55210934',
      },
      {
        id: 2,
        status: 'approved',
        type: 'debit',
        template: 'Your A/c XX8891 is credited with INR <AMT> on 17-08-26 from <MERCHANT>. Avl bal INR 41,220.10',
      },
      {
        id: 3,
        status: 'rejected',
        type: 'debit',
        template: 'Acct XX7781 credited with Rs <AMT> on 16-08-26. Avl Bal Rs 61,400.00',
      },
      {
        id: 4,
        status: 'needs-review',
        type: 'debit',
        template: 'Rs.<AMT> debited from a/c XX4412 on 18-08-26 to <MERCHANT>. Ref 55210934',
      },
      {
        id: 5,
        status: 'approved',
        type: 'debit',
        template: 'Rs <AMT> spent on Card XX8891 at <MERCHANT> on 17-08-26. Avl bal Rs 41,220.10',
      },
    ],
  }),
}
