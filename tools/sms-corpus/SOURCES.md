# Where the public messages come from

`public-messages.json` holds 263 test messages of two MIT libraries, with the values their tests expect. Both licence texts are in `licenses/`. Only the data file is committed: the scripts that read the libraries' tests are not (#267, "How the data was made").

| Library                                                                                                                                                      | Commit                                     | Fixtures                      | Ids               | Licence                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------ | ----------------------------- | ----------------- | -------------------------------------------------------- |
| [akhilnarang/bank-sms-parser](https://github.com/akhilnarang/bank-sms-parser/tree/f73380e4e8408a96bc671c00feca81b2f0dad2f9/tests/fixtures/sms)               | `f73380e4e8408a96bc671c00feca81b2f0dad2f9` | `tests/fixtures/sms/**/*.txt` | `A:<bank>/<name>` | MIT, `licenses/akhilnarang-bank-sms-parser.txt`          |
| [harshsingh-io/indian-bank-sms-parser](https://github.com/harshsingh-io/indian-bank-sms-parser/tree/e5363133cb41d8bf5f0ddf2c1ab1231dade89bb3/tests/fixtures) | `e5363133cb41d8bf5f0ddf2c1ab1231dade89bb3` | `tests/fixtures/*/*.json`     | `H:<bank>/<name>` | MIT, `licenses/harshsingh-io-indian-bank-sms-parser.txt` |

Each row's `source` and `fixture` name the file it comes from.

## How the values were read

- **akhilnarang**: the expected values are in the Python tests as tuples of fixture and dict. They were read with Python's `ast`, nothing executed. 186 of the 187 fixtures outside `negative/` have values: 180 from the tuples, 6 from the `assert` lines of `test_slice.py` and `test_equitas_cc_payment.py`. The 26 in `negative/` move no money.
- **harshsingh-io**: each fixture is a JSON file with its text, sender and `expect`.
- **The class**: `out` and `in` from the expected direction (a credit card bill that is paid is a credit of the card, so `in`); `second` from the roles completion, restatement and provisional; `none` for `negative/`, declined, ignored and unparsed. `settlement` is `in`: the library records the event from it when no earlier message did.
- **Left out**: the made-up bank `exbank` (15 messages), and two whose class is unclear: `idfc/cc_excess_refund` (a debit of the card account, but money that comes back to the user) and `icici/06-foreign-currency` (a real USD spend the library ignores on purpose).

## Filled in by hand

Each such row has a `filled` field that says what.

- Direction or amount that the test's dict leaves out, from the body: `au/account_credit`, `au/account_debit_fee`, `bob/cc_spend_upi`, `hsbc/cc_spend_foreign`, `idfc/cc_spend_foreign`, `idfc/cc_spend_google_pay`, `idfc/cc_spend_zero_forex`.
- The class from the parser's source, read as text: `hdfc/account_rtgs_deposited` and `icici/account_neft_completion` (completion), `hdfc/cc_payment_received_220` and `hdfc/cc_payment_received_uppercase` (provisional). `kotak/account_transaction_processed` is `second`: its test says it opens no ledger row.
- The values from the `assert` lines (above): `equitas/cc_payment_received`, `equitas/cc_payment_received_thank_you`, `slice/account_imps_debit`, `slice/account_upi_credit`, `slice/account_upi_debit`, `slice/cc_bill_paid`.

## Changed in the text

Every message was read before it was committed. Each changed row has a `changed` field that says what, without the old value. 84 rows are changed.

- **References of only zeros** (45) are invented 12-digit numbers, in the text and in `reference`: Rose rightly reads zeros as no reference.
- **Mobile-shaped numbers** (42 messages): the banks' own lines for "SMS BLOCK", the missed-call line and stand-ins like 9999999999 are the short code `5676700`. Slice's line is `080-0000-0000`, as in its other messages. A UPI ID made of a mobile number (IndusInd, 2) is `sample.payer@bank` or `sample.payee@bank`, in `merchant` too.
- **E-mail addresses**: Revolut's support address is `support@example.com`. ICICI's masked `yo************me@example.com` stays.
- **What looks left over from a real message**, in harshsingh-io: the card digits after "SMS BLOCK" are those of the card in the message, balances and limits with odd paise are invented, a masked account and the digits that stood for a person in PhonePe's request are invented.

Names in both libraries are stand-ins already (RAHUL SHARMA, SAMPLE MERCHANT, AAHARA CAFE). Amounts, dates, toll-free numbers (1800…) and the banks' links stay as the libraries have them.

## The counts on 1 January 2027

The same as #238 measured on these messages on 29 December 2026, before the text changes above: none of them moves a count.
