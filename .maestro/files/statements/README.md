# Statements for the import flow tests

Made-up statements, pushed to the device's Downloads folder before a screen flow with `# files: statements`
runs (`pnpm test:screens import-statement`). Every name, account number and amount is invented.

- `rose-test-normal.csv`: the built-in SBI savings layout, 6 rows (5 spent, 1 received).
- `rose-test-two-templates.csv`: a header row that fits both the HDFC and the SBI savings layouts.
- `rose-test-protected.xlsx`: a copy of `src/utils/statement-file/fixtures/agile-encrypted.xlsx`, password
  `rose-test-password`. Its layout is no built-in template's, so it opens the template builder.
- `rose-test-broken.xlsx`: the first half of a small made-up spreadsheet, as a download that stopped halfway leaves it,
  so the spreadsheet reader rejects it.
- `rose-test-new-layout.csv`: a layout no built-in template reads, with eight columns (Txn Date, Value Date,
  Particulars, Chq / Ref, Branch, Withdrawals, Deposits, Balance) and days of 12 or less, so the template builder
  asks how the dates are written (`pnpm test:screens template-builder`). 4 rows: 3 spent, 1 received.
- `rose-test-known-headings.csv`: a layout no template reads, whose headings Payee, Paid out and Money in no fixed word
  knows. The `statements` seed's Union Bank savings template has them, so the template builder marks them (#286,
  `pnpm test:screens template-builder-known-headings`). Its Date is not the template's Txn Date, so the template
  does not read the file. 3 rows: 2 spent, 1 received, every day after the 12th.
