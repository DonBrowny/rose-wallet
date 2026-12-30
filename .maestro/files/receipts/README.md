# Files for the tests of receipts

Copied to the device's Downloads before a screen flow with `# files: receipts` runs. Every shop, name, number and amount
is invented. Never put a real receipt here.

## PDFs

Made by `pnpm receipt-pdfs` (`tools/receipt-pdfs`), and opened by `pnpm test:screens draw-pdf`:

- `rose-test-one-page.pdf`: an invoice, A4.
- `rose-test-two-pages.pdf`: the same, with a second page.
- `rose-test-40-pages.pdf`: each page says its number.
- `rose-test-very-long.pdf`: a till's roll, 80 mm wide and over two metres long. It is drawn narrower than it is asked for.
- `rose-test-turned.pdf`: stored upright with a note to turn it, so it is wider than it is high.
- `rose-test-form.pdf`: form fields and notes, with the look they bring and without one.
- `rose-test-owner-password.pdf`: locked against changes only. It opens without a password.

Files that can't be opened:

- `rose-test-password.pdf`: needs the password `rose-test-password`.
- `rose-test-cut-short.pdf`: the first half of the invoice's file, as a copy that stopped halfway leaves it.
- `rose-test-damaged.pdf`: the right start and end, and noise between them.
- `rose-test-lost-page.pdf`: two pages by its list, and nothing where the second one is.
- `rose-test-no-pages.pdf`: a PDF of no pages.

What Android draws of each first page is in `tools/receipt-pdfs/drawn`, 480 pixels wide, and `pdfs.spec.ts` there ties
the marks in `.maestro/screens/draw-pdf.yaml` to those pictures. They are the Pixel_9's. After a change to a PDF, or to
how a page is drawn, record its picture again: choose the file on `rosewallet://dev/draw-pdf`, then

```bash
adb exec-out run-as com.rosewallet.app cat files/draw-pdf/page.jpg > tools/receipt-pdfs/drawn/<name>.jpg
```

Look at it, and put the mark that the spec asks for in the flow.
