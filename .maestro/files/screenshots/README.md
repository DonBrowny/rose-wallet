# Images for the tests that read text

Made by `pnpm receipt-images` (`tools/receipt-images`), and copied to the device's Downloads before a screen flow with
`# files: screenshots` runs (`pnpm test:screens read-image`). Every name, bank account, number and ID is invented, and a
logo is plain text. Never put a real receipt here.

A flow with a `# share: <file>` line shares one of these with Rose, as another app would (`pnpm test:screens share`).

- `plain-image.png`: grey blocks and no text, for the flows that only open and close the share sheet.

Receipts, in the layouts of the images that Google Pay and BHIM share, in the apps' dark theme:

- `rose-test-gpay-person.png`: Google Pay, ₹1,375 to a person, with a masked phone number.
- `rose-test-gpay-business.png`: Google Pay, ₹45 to a business, with "Payment of ₹45 completed" and its sentence.
- `rose-test-bhim-person.png`: BHIM, ₹315.00 to a person. The date and the UPI ID break over two lines.
- `rose-test-bhim-shop.png`: BHIM, ₹1,248.50 to a shop with a long name. The UPI ID breaks inside its number, and "pm"
  is on a line of its own.

The large amounts of Google Pay's two are drawn with digits as wide as the app's (`src/utils/screenshot/amount-shape.ts`),
so that Rose can be sure of them, as of a real one. BHIM's are in the font of the rest, and Rose is never sure of those.

What is read in each is in `tools/read-image/readings`, and `readings.spec.ts` compares it with what is drawn.

Files that are hard to read:

- `rose-test-turned.jpg`: the first receipt, stored on its side with a note (EXIF) to turn it, as a camera stores a photo.
- `rose-test-50-megapixels.png`: 8660 x 5774, two lines of text.
- `rose-test-no-text.png`: shapes only.
- `rose-test-tiny.png`: 20 pixels high, less than ML Kit takes.
- `rose-test-cut-short.png`: the first half of the first receipt's file, as a copy that stopped halfway leaves it.
- `rose-test-not-an-image.png`: a text file.
- `rose-test-empty.png`: no bytes.
