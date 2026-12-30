# Receipts for the tests that take a file in

Made-up papers, copied to the device's Downloads before a screen flow with `# files: receipts` runs
(`pnpm test:screens receipt-files`). Every shop, number and amount is invented. Never put a real receipt here.

`src/dev/receipt-files.spec.ts` ties the size and the bytes of each to what the flow expects, so a changed file needs a
changed flow. The names start with `rose-receipt-`: the files of the other folders go to Downloads too.

Files that Rose keeps:

- `rose-receipt-front.jpg`, `rose-receipt-back.jpg`: photos of the two sides of a bill, 1200 x 1600.
- `rose-receipt-turned.jpg`: the front, stored on its side with a note (EXIF) to turn it, as a camera stores a photo.
- `rose-receipt-invoice.pdf`: an invoice of two pages.
- `rose-receipt-image.pdf`: a photo (JPEG) whose name ends in `.pdf`.
- `rose-receipt-large.pdf`: one page, and 1.1 MB of spaces that no page uses, for the flow that lowers the limit to 1 MB.

Files that are refused:

- `rose-receipt-password.pdf`: a PDF that opens only with the password `rose-test-password` (AES-256). It comes in as a
  PDF; the module that opens it says that it needs one.
- `rose-receipt-neither.pdf`: a text file, whose name has the picker offer it.
- `rose-receipt-cut-short.jpg`: the first half of the front's file, as a copy that stopped halfway leaves it.
- `rose-receipt-empty.jpg`: no bytes.
- `rose-receipt-goes-away.jpg`: a small photo that a flow deletes between choosing it and reading it.
