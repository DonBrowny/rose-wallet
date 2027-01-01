# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Picking up a ticket?** Read `AGENTS.md` first: how a ticket is worked, tested, reported and turned into a pull request.

## Project Overview

Rose Wallet is a privacy-first personal finance app for Android that adds up what the user spends from bank SMS, bank statements (Excel or CSV), payment screenshots shared with it and typed expenses, against a monthly budget. Everything is read and stored on the phone (SQLite); a store build has no internet permission.

## Development Commands

### Package Manager

This project uses `pnpm` (version 9) as the package manager.

```bash
# Install dependencies
pnpm install

# Start Metro bundler
pnpm start

# Run on Android (development build)
pnpm android

# Database migrations (Drizzle)
pnpm db:generate
```

### Testing

```bash
# Run all tests
pnpm test

# Run tests with coverage
pnpm test:coverage

# Run type checking
pnpm type-check

# On a device, locally only (see "Three test jobs" under Testing)
pnpm test:screens --changed --list   # which flows this branch touches, and why
pnpm test:screens --changed
pnpm test:visual --changed
pnpm test:visual category-tile,toast
pnpm test:visual:update category-tile
```

### Code Quality

```bash
# Lint code
pnpm lint

# Lint and auto-fix issues
pnpm lint:fix

# Format code with Prettier
pnpm format

# Check formatting
pnpm format:check
```

### Release Process

```bash
# Bump version and create git tag (uses np)
pnpm run app-release
```

After creating a release:

1. Publish GitHub Release (triggers QA build to Play Beta automatically)
2. Monitor build at EAS dashboard or via `eas build:list`
3. Test on device from Play Beta
4. Promote to Production via GitHub Actions workflow

## Architecture

### Database Layer (Drizzle + SQLite)

The app uses Drizzle ORM with expo-sqlite for local-first data storage. Database schema is defined in `src/db/schema.ts` with the following core entities:

- **smsMessages**: SMS that may be a transaction; sender and body are stored encrypted. `match_status` says what became of it: `skipped` is one the user skipped, `ignored` is noise that Rose set aside itself (and what the user skipped before #207). `taken_back` marks one whose expense the user took back, or that they brought back from the skipped ones: a scan never adds it by itself again, and no triage sets it aside as noise
- **transactions**: One table for every source (SMS, statement, typed), with amount, type, merchant, category. `added_by_scan_at` names the scan that added it without asking
- **patterns**: Message formats (grouping + extraction templates) with a status, and who decided about it (`decided_by`: the user, Rose, or nobody yet; #282). The app says "message format"; the code and the database say pattern
- **patternSmsGroup**: Links patterns to SMS messages with confidence scores
- **merchants**, **merchantAliases**, **merchantAliasRejections**: Merchants, the other names they appear under, and the names the user said are not theirs. SMS and statements look a name up with `loadKnownMerchants()` and save it with `resolveMerchants()` (`src/services/transaction-ingest`), and a typed expense and an edit with `findMerchantByAnyName()`, so one shop is one merchant. A UPI handle, a phone number or a masked account is a key of its own, digits and all (`merchantLookupKey()`), so two of those are never joined. A long number beside a name is dropped: "Savings account 12345678" and "Savings account 87654321" are one merchant, so a scan never files such a spend by itself (`isPartialKey()`). A spend with no merchant has none in the database: "Unknown" is only what the screens show
- **scanLinks**: The messages a scan linked to a payment Rose already had, with the fields each filled there (`filled`), so that Undo empties those and no other
- **categories**: Spending categories, each with an icon and a colour slot
- **merchantCategoryGroups**: Associates merchants with categories. It is only a suggestion, written by earlier Adds. What the user chose for a merchant's new spends in Settings › Merchants is on the merchant: `always_ask`, or `chosen_category_id`, or neither, which is Automatic (`merchantCategorySetting()`)
- **screenshots**: The payment screenshot kept with a transaction, one at most, whatever brought the transaction (see "Payment screenshots")
- **receipts**: The receipts kept with a transaction, five at most, each a photo or a PDF (see "Receipts on an expense")
- **statementImports**, **statementTemplates**: Imported statements (so one can be undone), and the bank layouts the user made

**Database access**: Use `getDrizzleDb()` from `src/services/database/db.ts` to get the Drizzle instance. Each entity has a repository in `src/services/database/*-repository.ts` for CRUD operations.

### SMS Parsing Pipeline

The SMS parsing system is the core of the app, consisting of several services:

1. **SMSReaderService** (`src/services/sms-parsing/sms-reader-service.ts`):
   - Reads SMS via native module `rose-sms-reader`
   - Handles timestamp filtering and message retrieval. The filter is on Android's `date` (when the phone got the message, not when it was sent), which can be a little earlier than when the message is stored
   - A reader that keeps its own "last read" time starts at `nextReadStart()` (`next-read-start.ts`), some days before it; `SmsSyncService.syncWithQueue()` leaves out what is stored already
   - The native reader gives every message in the range or rejects (`READ_FAILED`; `READ_BLOCKED` when Android blocks it with the permission still granted; `PERMISSION_DENIED`), never a part of them; an empty inbox is a good read. A failed read reaches the callers as an `SmsReadError`, and they leave their last-read time alone

2. **Triage** (`src/utils/pattern/triage-sms.ts`, run by `SmsSyncService`):
   - Matches each SMS against the known message formats: the most alike format in use whose template reads an amount in it reads it (`matchPatterns()`, from a likeness of 0.8; an identical one first, and of two equally alike the approved one). A reading that takes a stray changing word into the merchant ("10:30; ASHA") comes after one that takes none. One that no alike format reads goes on to the rules. A message whose direction the rules know meets only formats of that direction (`findFormat()`, which `linkKnownPatterns()` shares: a message is linked to the format that reads it, or else to the most alike), so a format of money in never reads or holds back a spend
   - An ignored format holds a message back (`format-ignored`) only when the message is the same, or its template reads it; one with no place for the merchant also what is alike, unless a format in use reads it. Of an ignored one and one in use that reads the message, the more alike wins, and the ignored one when equally alike (#279). Held-back messages return in one place, `releaseHeldBack()` (`src/services/database/held-back-repository.ts`), at each scan, when a format leaves Ignored, turns or merges: one that no ignored format is alike to any more returns as it was (its format was brought back); one that a format still ignored is alike to returns only when an approved format reads it, or it is money in (`heldBackFate()`), and a spend then waits for the user, marked `taken_back`: a scan never adds it itself, as it can be months old. What is only alike stays held back. Never set `format-ignored` messages back by hand
   - Rules (`is-transaction-candidate.ts`) decide whether any other SMS looks like a transaction. There is no ML
   - A message that plainly says money came in to the user (`saysMoneyCameIn()` in `says-money-came-in.ts`: "credited back to A/c", "transferred to your A/c") is money in, also when it says "debited" too, unless the user's own account was debited in it. One that tells only that the payee got it ("credited to the beneficiary account", `saysOnlyPayeeGotIt()`) is neither. Money in never shows in the review; its messages stay stored (#271)

3. **SMSDataExtractor** (`src/services/sms-parsing/sms-data-extractor-service.ts`):
   - Extracts transaction details (amount, merchant, bank) from SMS body
   - Rule-based (in-house regex heuristics) — used as the bootstrap path for messages with no approved pattern
   - The merchant is the name after "at", "to" or "from", else a UPI ID. Only when those find none, it looks where some banks put it (#272): after the "on" that follows a date, in "; NAME credited" (money out), between slashes after a payment rail ("UPI/P2M/<ref>/NAME"), after "Info:", and after "by" (money in only). `raw.merchantPlace` says which. A wrong name is worse than none, so each place refuses what is plainly no name; `NOT_A_PAYEE_WORDS` (`says-money-left.ts`) is one list for it and `saysMoneyLeft()`

4. **SMSService** (`src/services/sms-parsing/sms-service.ts`):
   - Orchestrates the full pipeline: permission → read → classify → extract. It only checks the permission; the screens ask for it
   - Main entry point: `getTransactionalSMS()`. A scan calls `SmsSyncService.syncWithQueue()`, which also keeps the messages that still wait

5. **The scan** (`scanMessages()` in `src/services/sms-parsing/scan-messages.ts`, started with `useScanMessages()`):
   - The phone's messages are read only when the user taps **Scan SMS** (and Scan SMS or Rescan on Message formats, for the formats: that screen reads nothing when it opens). Opening the app, coming back to it, or a link to `add-expense` reads none: those screens show the stored queue (`fetchReviewQueue()`). The one exception is a tap on Rose's own scan reminder, which scans as Scan SMS does (see "Scan reminders")
   - After the read it drafts message formats from the stored messages (`draftFormats()` in `draft-formats.ts`, #281), as the scan on Message formats does, and before the spends are read: the cards of this scan are read with the new formats, and an Add ties its message to its format. It drafts from every stored message without a format, added or waiting, and from none the user skipped; a new format needs review, so nothing is added because of it. Both scans call `draftFormats()`, one after the other and never at the same time. When drafting fails the scan goes on, and the next one drafts again. Scan SMS sets `PATTERNS.LAST_SCANNED_AT` to the time of its read once drafting has worked; a Rescan sets only its own. A first Scan SMS reads one month, a first scan on Message formats 60 days
   - It adds the spends Rose is sure about, and the rest waits for review. Sure means: the format is approved (by the user, or by Rose after three Adds, #282); the message says the money is spent (`isCompletedSpend()`: not reversed, refunded, on hold…); the merchant is found by its whole name (`findSureSpends()`); the rules of `sureCategory()` (`src/utils/expense/sure-category.ts`) give a category; and nothing may be the same payment (`withoutPossibleDuplicates()`), in the ledger, in this scan or among the spends the user took back or skipped. When in doubt, it waits
   - The rules of `sureCategory()`, the first that applies: the merchant's setting, then all its past expenses of this amount in one category (two at least), then all its past expenses in one category (three at least), then its recent ones (#284): three of its last five expenses of the last 180 days (by the expense's date) in one category, the newest among them, when no past expense of this amount is in another. Other and no category are never learned. The merchant's page says the category a new amount gets (`learnedCategory()`)
   - The rules look at past expenses from before this scan, so its own additions never count. The setting of Settings › Merchants goes before them: a chosen category is followed, Always ask is never added. A statement import follows both too
   - A message of a payment that Rose has already is linked to it, without a question and without a new row (`findKnownSpends()`, `findKnownPayments()`): one transaction in the whole ledger has its reference, with the same amount and direction, at most three days away, and not deleted. Its format need not be approved, but the message has to say plainly that the money left (`saysMoneyLeft()`, stricter than `isCompletedSpend()`): one that says it came back, or came in, waits. The expense keeps its merchant and category, and only a blank bank, account and message are filled. Anything less certain waits. Undoing the statement import that brought the payment has the message wait again (`returnLinkedSms()`): whatever else deletes a transaction for good has to do the same, as Undo of an Add does
   - Those checks are in `addableSpends()` (`addable-spends.ts`). The review shares them: after an Add that makes Rose sure about two or more waiting spends of that merchant, it offers them together (`more-spends.ts`, "9 more from Swiggy"), once per merchant while the screen is open. The user adds those, so `added_by_scan_at` stays empty
   - An addition is one new row and nothing else, so taking it back (`takeBackScanned()`: Undo, Move to review) is deleting it. A link is taken back by its `scan_links` row. A scan is known by when it started: `added_by_scan_at` on its rows, `scan_at` on its links, `LAST_ADDING_SCAN_AT` for the last one that added or linked something. Never look for "the last scan" in the rows: with all of them undone, that finds an earlier scan
   - What a scan adds and links, and several spends that the user adds together, are saved and taken back all or none, also when the app is killed: `insertSmsTransactions()` and `takeBackSpends()` make every write before the first await, because Expo's driver commits a transaction when its callback returns (`tools/device-data/spends-cut-short.spec.ts`)
   - A scan cut short goes on as the same scan the next time (`UNFINISHED_SCAN_AT`), so its result tells of everything it added
   - The result is `ScanResultView`, a step of the review screen: "Added 9 · 3 need you", with "2 already in Rose" beside the total, or in its place when nothing was added. For a day the review leads back to it

6. **A spend that may be recorded already**: `saveExpense()` writes nothing and gives the match back as the question, until it is called again with the user's answer (`SameExpenseAnswer`); an answer about another match counts for nothing. The cards ask before the card leaves (`findExpenseToAskAbout()`), in `SameExpenseSheet`. Closing it cancels the Add. A certain match is linked without asking. An expense the user deleted matches only when no other one does (`deletedLast`), and is always asked about: a statement import, which never brings one back, matches both alike. `sameExpenseLine()` says what "Same expense" keeps, and its spec compares that with what is saved

7. **Skipped spends** (`src/screens/skipped-spends-screen`, route `skipped-spends`): what the user skipped, from "Skipped · 4" at the end of the review. `fetchSkippedSpends()` reads them as the queue is read, so each one there can wait for review again: Bring back is `returnSmsToReview()`

### Settings › Merchants

`merchants-screen`, `merchant-screen` and `merchant-combine-screen` (routes `settings/merchants`, `settings/merchant/[id]` and its `combine`), on one query (`useMerchants()`); every change is saved at once (`use-merchant-edits.ts`).

- **Names**: a merchant is found by its own name and by its aliases. `renameMerchant()` keeps the old name as an alias, because messages still have it. `removeMerchantAlias()` also remembers the name as rejected, so that nothing asks about it again. A name another merchant has leads to Combine, never to a second merchant with it.
- **Combine** (`mergeMerchants()`): the merchant whose page is open stays, with its name. Its setting stays too, unless it is Automatic: then it takes the other's. `combineQuestion()` says all of it first, because it can't be undone. The names move first and the other merchant goes last, so a combine cut short leaves the other in the list, and combining them again finishes (`tools/device-data/combine-cut-short.spec.ts`)
- **"Also use for all expenses from …"** changes a chosen category, and leaves Automatic and Always ask as they are. `pastExpensesLine()` says what happens to new spends for each setting; `find-sure-spends.spec.ts` checks it against what a scan then does
- A deleted category that a merchant had as its chosen one makes it Automatic again, not Other. The old shared "Unknown" and names with nothing in them are in no list (`merchantLookupKey()` is null)

### Payment screenshots (#215 to #222)

In a UPI app the user opens a payment, taps Share and picks Rose Wallet. Rose reads the image on the phone, and answers in a sheet over that app: added, already in Rose, or to be checked. The image is kept, encrypted, with its expense. Google Pay and BHIM are the two apps Rose knows. The way of one share, in order:

| Step | What                                                     | Where                                                                        |
| ---- | -------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 1    | The window over the other app, and the copy of the image | native module `rose-share`, `src/screens/share-screen`                       |
| 2    | The text of the image, with boxes                        | native module `rose-text-reader`, `src/services/image-reader`                |
| 3    | The payment in that text                                 | `src/utils/screenshot`                                                       |
| 4    | Added, joined, or asked about                            | `src/services/shared-payment`, `useSharedPayment()`                          |
| 5    | The sheet, and the screenshot in the expense             | `src/ui/organisms/screenshot-sheet`, `src/screens/expense-screenshot-screen` |
| 6    | The image kept with the expense                          | `src/services/screenshots`                                                   |

The decisions, with their alternatives, are on #223. Every build is in the share drawer, and the add sheet tells of it in a tip that is not a button.

**Never commit a real receipt, or a value from one**: no image, no text that was read in it, and nothing that describes a value.

#### 1. The window (rose-share)

- **The window** is `ShareActivity` in `modules/rose-share`: see-through, in a task of its own (`singleTask`, no affinity, not in Recents), so Rose's main screen stays where it is. It draws the scrim itself, in the chosen theme's colour (`rememberShareTheme()`), before React is there. It ends when the user goes elsewhere (Home, another app) and when another share comes. Cancel, Back, a tap outside and every other answer end it too, unless the share has several images: then they bring the next sheet, and the window closes after the last one
- **The image** is copied into `no_backup/shared-images` in Rose's own files as soon as it arrives (not the cache, which Android empties when the phone is full, also under an open sheet): `content://` only, up to 20 MB, and it must be an image. Rose is offered for one `image/*` and for one `application/octet-stream`, a file of no known type, as BHIM most likely sends its PNG (#242): `app.plugin.js` and `SharedImage.kt` name the same two. So Rose is also in the drawer for such a file that is no image, and then says it couldn't open it. Only the image is taken: a text beside it (`EXTRA_TEXT`), as BHIM's promotion, is never read. An address that Rose could read without a right from the sender is refused (`isReadByRight()` in `SharedImage.kt`), or an app could have Rose open what it may not open itself: one of a provider of Rose's own, and one of a provider that asks for a permission Rose holds, as the pictures in the phone's messages do (`READ_SMS`, `content://mms/part/…`). It goes when the window closes or another share takes its place, once nothing in JavaScript needs it (`keepSharedImage()`, #246): the open sheet does, and so does each save the user asked for. The native side cannot know whether a tap was an Add, so the sheet's own hold lasts until the root has unmounted, which is after every tap. After Home that is when Android destroys the window: half a second, 10 at most. Before the sheet is up nothing holds it, and it goes at once. Each start of the process deletes what a killed one left
- **Several at once** (#285): `ACTION_SEND_MULTIPLE` of the same two types. `ShareActivity` takes the first ten (`chooseShared()` in `ShareChoice.kt`, in the other app's order), copies each at once with every check of one image, and shows one sheet after another in the same window: every answer of a sheet calls `nextShare()`, and the window closes after the last. `getSharedImage()` gives `position`, `count` and `shared`; the sheets say "Screenshot 2 of 4" above the title, and the first of more than ten "Only the first 10 of 14 are read." Home, a new share and the next start delete every copy, those not reached too. Set up Rose first and Something went wrong end all of it. Shared text is not built: it waits for a design (`design-request/REQUEST-shared-text.md`)
- **The React root** is `ShareRoot` (`src/screens/share-screen`), registered in `index.ts` as `RoseShare`, in the same JavaScript as Rose's own (`src/app/_layout.tsx`). Either can start first, so both go through `AppStart` (`src/app-start`), which opens the database and runs both sets of migrations, and both use its `queryClient`
- **Two windows, one JavaScript**: `BackHandler` calls the listeners of both roots, so the share window sends its own `onBack` event. What paints "the window" (the ground, both bars) paints the one in front: `ThemeRoot` waits while the share sheet is there, and nothing in `index.ts` may paint. `SheetHost isOverOtherApp` keeps sheets from drawing a second scrim
- **The config plugin** (`modules/rose-share/app.plugin.js`, in `app.config.ts`) adds the activity and the scrim's colours to the manifest. Leave it out and Rose is not in the share drawer
- **In a development build** a share works once the build has been opened on Metro. Before that, or without Metro, the dev launcher shows its error screen

#### 2. Reading the text of an image (rose-text-reader)

`src/services/image-reader/image-reader.ts`, on the native module `modules/rose-text-reader` (Kotlin, Android only): `readText(path)`, `shrinkImage(path, { maxWidth, maxPixels, maxSide })` and `isAvailable()`. The types are in `src/types/read-image.ts`; a spec mocks it with `jest.mock('@/services/image-reader/image-reader')`, which uses its `__mocks__`.

- **On the phone only.** The model for Latin script is inside the app (`com.google.mlkit:text-recognition`; never `play-services-mlkit-text-recognition`, which gets its model over the network). ML Kit's usage reporting (`com.google.android.datatransport`) is taken out of the manifest of every build by the module's `app.plugin.js`
- **Release builds** run R8, which removes what ML Kit makes by name unless `modules/rose-text-reader/android/consumer-rules.pro` keeps it. Then every read fails, and only there: after an update of ML Kit, try a read in a release build
- **Everything or an `ImageReadError`**: `NOT_AN_IMAGE`, or `READ_FAILED` (also a file that ends too early: Android 9 and later say so, and `hasItsEnd()` in `FileChecks.kt` before that). An image without text is a good read with no lines. A build without the module rejects each read
- **Boxes are in pixels of the image as it is shown**: a photo stored on its side is read upright. Above 8 megapixels it is read at a smaller size, and the boxes are scaled back
- **Down to the character**: each line, word and character has its box and the model's `confidence`, which is absent (not 0) when the model does not say. The rupee sign is never read as one. Read as a digit, that digit has a very low confidence; left out, the box of the first digit is far too wide, because the sign is in it
- **A box is not exact**: the first letter of a word can be outside it, and the places of characters inside a word are an estimate. `readings.spec.ts` compares the boxes with where the words are drawn (`tools/receipt-images/drawn`) and names each such place
- **Order**: from top to bottom, and lines side by side from left to right (`orderLines()`). ML Kit itself gives them by block
- **Copies**: `shrinkImage()` writes to `no_backup/image-copies`, which each start of the app empties. Not to the cache: when the phone is short of space Android empties that at any moment, so an image that is still needed never waits there
- **Unit tests in Kotlin** (`FileChecksTest.kt`) run with `./gradlew :rose-text-reader:testDebugUnitTest` in `android/`, after a prebuild, and not on CI
- **`pnpm device:read-image <file>`** has the dev build read an image and prints the lines and boxes as JSON. It deletes the image from the device afterwards. A real receipt, and what was read in it, never enters the repository
- **Made-up receipts** are in `.maestro/files/screenshots`, made by `pnpm receipt-images`, and their readings in `tools/read-image/readings`. After a change to either, or of ML Kit's version, read them again; `readings.spec.ts` says what no longer fits, also the marks in `.maestro/screens/_read-receipts.yaml`

#### 3. Finding the payment in it

`readPayment(image, now)` (`src/utils/screenshot/read-payment.ts`, its result in `src/types/read-payment.ts`) finds the payment in what `readText()` gives: a pure function, with no screen and no database. `null` is an image with no payment in it. With the image, the result goes to `ScreenshotCard` and to `keepScreenshot()` as it is: `{ image, ...payment }`.

- **By label, not by layout**: `find-amount.ts`, `find-party.ts`, `find-date.ts`, `find-status.ts`, `find-reference.ts` and `find-account.ts` each look for one thing, with `valuesAt()` of `receipt-text.ts`. So the receipt of another app is read too, and is never sure
- **`isSure`** needs all of it: an image that Google Pay or BHIM shares itself, every value read, completed, paid. `doubts` names what is missing. A missing value is null, a guess is given with its doubt
- **The amount** (`read-digits.ts`): the rupee sign is always there, so it has to be found, in the first digit's box (far too wide: the sign was left out, the amount is right) or as the first digit (a very low confidence, or no comma where one belongs: that digit is taken off, and the amount is never sure). Then the box of the whole amount has to be as wide as the sign and the digits that were read, in the digits of that app (`amount-shape.ts`): with more room a digit or the point was left out, with less the sign was read as a digit. And it has to be in the middle of the image, with its commas as both apps write them, without a doubtful character, and the same wherever the receipt repeats it. Any other case is not sure
- **A BHIM amount of three digits before the point** without a comma is never sure: a fourth digit may be missing with its comma
- **The attack** (`find-amount.spec.ts`) reads some 900 amounts of each app wrong in every way it can think of (one or two characters left out, one read twice, the sign as a digit, no point, a comma as a point, digits of other widths), and none may be sure: add a new way there first. What no width can show is named there as a known limit: a digit read as another one of about the same width. An amount drawn for a device test needs the app's widths to be sure (`amountShapeOf()`), as `pnpm receipt-images` draws Google Pay's
- **The status**: a sentence with a "not" is never completed, and any word of failing, waiting or refunding outside the remarks makes a completed one unsure. So does a line around the status that no sample has (`has-unknown-line.ts`; a single letter is an icon): add one there only with a sample that shows it on a completed payment
- **The reference** goes through `normalizeReferenceNumber()`, as that of an SMS and a statement row
- **Fixtures**: `tools/read-image/readings/masked` has four real readings with their values replaced and the boxes and confidences of those laid out again, made by `pnpm mask-reading` from a reading and a list that both stay outside the repository. Only the app's own words are as they were read: a row of character widths can give a name away. The tool refuses a line that is not in the list, one that is to stay with a word that no label of the apps has (`APP_WORDS`), a part of a value that stays, and a value that keeps its boxes, also at another size. What no real sample shows (failed, pending, received, paise in Google Pay, the phone's own screenshot) is written by hand with `src/test-utils/written-reading.ts`, and is never sure
- **What the masked fixtures do not prove**: the widths in `amount-shape.ts`. Their large amounts are drawn from that same table, so they agree with it whatever it says, and so does the attack. After a change to a width, or of ML Kit's version, run `readPayment()` on real readings, which stay outside the repository (`pnpm device:read-image`), and see that it is sure of the same ones as before. The attack's answers should not change either

#### 4. What becomes of it

`SharedPaymentSheet` (`src/screens/share-screen`) draws `ScreenshotSheet` with what `useSharedPayment()` does: the image is read (`readText()`, `readPayment()`), and then added, joined to the expense it already is, or shown to the user to decide.

- **Which state** is one pure function, `sharedPaymentStep()` (`src/utils/screenshot`): the first row of its table that applies. `judgeSharedPayment()` (`src/services/shared-payment`) looks up what it needs and writes nothing
- **Rose adds by itself** by the rules of a scan, with `isSure` of the receipt in place of an approved format: `findSureSpends()` gives the merchant and the category, and `hasPossibleDuplicate()` compares it with the ledger and with the messages that wait, were skipped or were taken back
- **The expense it is** (`findRecorded()`): only the same reference, amount and direction is certain, on any day. A reference with another amount, a match without one and a deleted expense are asked about. An answer about another match counts for nothing
- **The writes** (`save-shared-payment.ts`) make everything in one transaction, before its first await: the merchant, its name, the picked category, the expense and its screenshot. So what has to be looked up is looked up before, and a merchant made in it is found by its alias in the later writes. Undo is one transaction too, and a message that a scan linked to the expense meanwhile waits again (`freeLinkedSms()`). `tools/device-data/shared-payment-cut-short.spec.ts` stops at each write
- **A name the user corrected** (#248): after an Add with another name than the receipt's, "Added" offers to make the receipt's name another name of the merchant (`findNameOffer()`, `rememberName()` in `remember-name.ts`). Never without the user's Yes, and not when that name is a merchant's already, was rejected for this one, or is only a part of what identifies the payee. Yes asks all of it again. Undo deletes just the name this Yes added (`rememberedName`), not with `removeMerchantAlias()`: that would remember it as rejected
- **When the user leaves**, what Rose does by itself stops, or is taken back when it was too late to stop. What the user asked for (Add, Same expense, Add as new) goes on, also after the window has closed or shows another share: JavaScript runs on, because the process has one for both windows. Cancel stops it. Leaving for the home screen sends JavaScript no event of its own; the root unmounts later. So before and after a write it asks `isSheetInFront()`
- **When it isn't saved and the user has gone** (it failed, or another expense may be it, which only the sheet could ask), Rose says so the next time it opens, in a banner on Home with the merchant and the amount: "A payment wasn’t saved", or "A screenshot wasn’t added" when the expense is in Rose and only that is missing (`isRecorded`), so that nobody types it in twice (`unsaved-payments.ts`, `useUnsavedPayments()`). Until then the note is in MMKV, encrypted; once Home shows it, it is only in memory, until the user closes the banner. The same receipt saved after all takes it away. When Android ends the process in that moment, nobody is told
- **An image from any app**: a receipt can be made up, and an app can share again and again or cover the window. So Rose adds or changes something by itself only while the sheet is in front (`isSheetInFront()`, which asks the window by the share's id: `AppState` is active again as soon as another window of Rose is in front, and the root stays until Android has destroyed its window), and not after a sheet that nobody answered (`untouched-sheet.ts`): one that is still open, or one where Rose did something by itself and whose window went without Done, Undo, Change or a close, for ten minutes, also in a new process. Then it shows "Check and add"
- **What another app can still do**, while it is in front: have Rose add a made-up expense to a merchant the user already has and whose name it guessed, or put an image with a real expense whose reference and amount it knows, and fill its blanks, and then close the sheet by opening a window of its own. After that Rose does nothing by itself for ten minutes, or until the user answers a share sheet. Any answer counts, also Cancel on a second sheet that took the place of an "Added" the user never saw: then the app can do it once more at once. Each time needs a tap of the user. The expense keeps its image, and can be deleted. The app gets nothing back. One share can bring up to ten sheets, one after the other (#285). That gives no more adds by itself: each sheet is read only once the one before it was answered, so each add needs a tap of the user on the sheet before. An app that may draw over others can cover the sheet without pausing it, and then nothing here notices
- **The categories** open in place of the sheet, not over it: `@gorhom/bottom-sheet` 5.2.14 closes a sheet for good when another one opens over it. It also slides a sheet that was dismissed away to the end when it is wanted again meanwhile: `BottomSheet` presents it again then, and takes no tap on the scrim of a sheet that is leaving. So a double tap or a quick Back closes no more than the categories (`shared-double-tap`)

#### 5. The screens

`ScreenshotSheet` (`src/ui/organisms/screenshot-sheet`) is one sheet with a `state` (`screenshot-sheet-state.ts`). What stands in the way before there is an image to read (Rose is not set up, the image can't be opened, Rose can't start) is `ShareEntrySheet`.

- **What was read** is a `ReadScreenshot` (`src/types/screenshot.ts`): the image, the crop and the marks in pixels of the image, and the values as text, because TalkBack cannot read an image. `ScreenshotCard` draws it: every place is a percentage of the crop (`src/utils/screenshot/place-in-crop.ts`), so nothing is measured.
- **The screenshot in the expense** (#221): Expense detail shows the part Rose read, after the message when there is one, and opens all of it (`src/screens/expense-screenshot-screen`, route `expense/[id]/screenshot`), where the bin is. Both screens use `useExpenseScreenshot()`, whose query is not kept once they close, so the decrypted image leaves with them. Expense detail waits for it, so that its buttons don't move. Both Backs of the whole screenshot lead to the expense, also from a link, and with no screenshot to show it goes there by itself. `invalidateExpenseQueries()` covers it: a share that gives an open expense its screenshot has nothing more to do
- **"UPI reference"** is `upiReference()` (`src/utils/transaction-identity`): `ref_number` has other numbers too, and no leading zeros
- **The receipts of the stories** are drawn, with made-up payments, in `src/gallery/receipts`: Metro cannot see that folder in a release build.

#### 6. Keeping the screenshot

`src/services/screenshots`. `keepScreenshot()` stores one with a transaction, `fetchScreenshot()` gives it back as a `ReadScreenshot`, `removeScreenshot()` takes it off.

- **A row and a file**: the image is a JPEG of at most 1080 px wide, encrypted as message text is (`src/utils/crypto/secure-bytes.ts`), in `no_backup/screenshots` under a random name. The row has the crop and the marks in pixels of the stored image, and what was read as encrypted JSON, so TalkBack says what is in the image also after the expense was edited
- **Out of Android's backup** (`noBackupDirectory()`): an app may back up 25 MB, and with more than that nothing is backed up, the database included. After a restore the expenses are there without their screenshots. Expo makes nothing new there by its address (`new File(…).create()` is refused): only with `createFile()` and `createDirectory()` of the folder that is there
- **The file first, then the row; and the row goes first, then the file.** So what is cut short leaves a file without a row, which the next start deletes. Expo's `write()` resolves also when only a part of the bytes was written, so the file's size is compared before the row is made. To save a screenshot in one transaction with other writes, use `withStoredScreenshot()` with `insertScreenshot()`; `tools/device-data/screenshots-cut-short.spec.ts` shows it with a new expense
- **In memory only**: it is read back as a `data:` address. What can't be read (gone, changed, another secret) is "no screenshot", never an error. A new one takes its place only when it can never be read again: its file is gone, or was read and can't be decrypted (`findUnreadableFile()`)
- **When it goes**: `deleteTransaction()` leaves it, because Undo brings the expense back. It goes when the toast with Undo has gone (`onGone` of `showToast()`), or at the next start. **After deleting transactions for good, call `removeFilesOfGone()`** (`src/services/kept-files`), which takes the screenshots and the receipts: the app's connection does not enforce foreign keys, so nothing goes by itself. Reset deletes the three folders that can hold an image (`removeAllScreenshots()`)
- **The clean-up at a start** (`screenshotCleanUp`, one of the last of the app migrations) runs once for as long as the app runs, and never keeps the user out
- **A spec of code that keeps files** uses `src/test-utils/phone-files.ts`, a phone's folders in a temp folder, with Android's rules

#### On a device

- **A share**: the flows `share-*` (the window) and `shared-*` (the payment), these on the seed `shared-payments`, and the check `shared-added`. `rosewallet://dev/receipt` draws receipts of today
- **Keeping**: `rosewallet://dev/keep-screenshot?expense=2` keeps a picked image and reads it back, with the phone's own cipher and files. `screenshot-kept`, `screenshot-damaged`, `screenshot-gone` and `screenshot-reset` drive it, and the checks `screenshot-kept` and `screenshots-gone` read the files. `screenshot-in-expense`, `screenshot-expense-undone` and `screenshot-with-message` start from it too. A seed can't hold a screenshot: the secret is made on the phone
- **A release build**: `.maestro/release/smoke.yaml` shares a receipt from Android's Files app through the share drawer, and `.maestro/release/share.yaml` one that starts Rose. Run both after a change to a native module, to ML Kit's version or to R8's rules

### Receipts on an expense

The paper that says what was bought: a shop's bill, an invoice, a warranty card, as a photo or a PDF, up to five for an expense. The decisions are on #258. "Receipt" in `src/dev/receipt*` and in the share flows is something else: a payment app's receipt, which Rose keeps as a payment screenshot.

**Plain copies** of receipts are only in `no_backup/receipt-copies` (`src/services/receipts/receipt-copies.ts`), each until it is stored or closed again, or until its new expense is saved or left, and in `cache/shared-receipts` once one is shared (`makeShareCopy()`). Each start of the process empties the folder, before JavaScript runs, in one place: `RoseCameraPackage.kt`. It spares one file, the photo the camera was asked for when Android ended Rose: `takeWaitingPhoto()` gives that one, once, and is called each time the main window starts, never from the share sheet: Rose can start for a shared image while the camera is still open; after a week it goes with the rest (`Leftovers.kt`). A second place that empties the folder would lose that photo

#### Taking a file in (rose-camera)

`src/services/receipts`, on the native module `modules/rose-camera` (Kotlin, Android only). The types are in `src/types/receipt-file.ts`.

- **No build has the camera permission.** `takePhoto()` asks the phone's camera app (`ACTION_IMAGE_CAPTURE`), which writes into one file of Rose's through a file provider. Android allows that to an app that does not declare the permission; the module's `app.plugin.js` removes it from every build, whichever library brings it. `hasCamera()` says beforehand whether a camera app is there
- **`chooseFiles(room)`** opens Android's file picker for images and PDFs. The first ones that fit are taken, `leftOut` counts the others, and nothing is copied yet
- **`checkFile()`** makes the plain copy of a chosen file and checks that copy: the kind by its first bytes (never by its name or the type another app tells), at most `MAX_RECEIPT_BYTES` by counting, and an image must open. A refusal is a `ReceiptFileError` with a code, and leaves no copy. Rose never reads an address it has a right to of its own (`isReadByRight()` of rose-share). Whether a PDF opens is for the module that draws it
- **When Android destroys only the window** behind the camera, the `takePhoto()` that was called still resolves to the photo, but its screen is gone
- **Unit tests in Kotlin**: `./gradlew :rose-camera:testDebugUnitTest` in `android/`, after a prebuild, and not on CI
- **On a device**: `rosewallet://dev/receipt-files` (`?limit=1` sets the limit to 1 MB, `?room=2` has room for two) and the flows `.maestro/screens/receipt-*.yaml`, with the made-up files of `.maestro/files/receipts`

#### Keeping them (rose-sealed-files)

`src/services/receipts/receipts.ts`: `keepReceipts()` (several files, a result for each) or `keepCheckedFile()` (what `checkFile()` gave), `fetchReceipts()` (with the small pictures), `fetchReceiptPhoto()`, `openReceiptPdf()`, `removeReceipt()`. How many there are: `countReceipts()` in the repository, and the list of them all in `fetchExpensesWithReceipts()`. The results and the errors are in `src/types/receipt-store.ts`.

- **A row and two files**: all of it, and a small picture, in `no_backup/receipts` under random names. An image is a JPEG of at most 4 megapixels and 4,096 px on its longer side, upright; a long one that would be under 720 px wide then may have 8,192. A PDF is kept byte for byte
- **Encrypted in pieces of 1 MB** by the native module `modules/rose-sealed-files` (AES-256-GCM, the key of message text), so that 50 MB passes neither through JavaScript nor through memory as a whole. Each piece is bound to its file, its place and the number of pieces. **The format is written down in `SealedFormat.kt`**, and written a second time for the specs in `src/test-utils/sealed-files.ts`; both make and open `format/example.properties`. Files that are out there are the only copy of a paper: a change needs a new name in the head, and the old format stays readable
- **Five at most** is part of the insert itself (`insertReceipt()`), so two at once can't both take the last place. It writes before its first await, for one transaction with the expense: name a new expense by `LAST_TRANSACTION`, not `last_insert_rowid()`. `tools/device-data/receipts-cut-short.spec.ts` shows it
- **The files first, then the row; and the row goes first, then the files**, as for a screenshot. `sealCopy()` makes the files only and leaves the plain copy, `storeReceipt()` deletes it too. The clean-up leaves them alone until `insertReceipt()` and `finishReceiptFiles()`, or `discardStoredReceipt()`
- **LOST is not FAILED**: gone or impossible to decrypt, against a failure that passes (`ReceiptReadError`). Neither deletes anything. The clean-up (`clean-up-receipts.ts`) goes by which files are there, never by what can be read, and takes a row only when Android says that its file does not exist: Expo lists a folder it can't read as an empty one, and `File.exists` is false for every failure
- **A small picture** that is lost is made again from the receipt (`fetchReceipts()`)
- **On a device**: `rosewallet://dev/keep-receipt?expense=2`, the flows `receipt-kept`, `receipt-damaged`, `receipt-gone`, `receipt-reset`, `receipt-import-undone` and `receipt-scan-undone`, and the checks `receipts-kept`, `receipts-gone` and `receipts-update`. Unit tests in Kotlin: `./gradlew :rose-sealed-files:testDebugUnitTest`

#### On an expense

Expense detail (`expense-detail-screen`) adds them, and `receipt-screen` (route `expense/[id]/receipt/[receiptId]`) shows one, as the payment screenshot's screen does.

- **Adding goes on without the screen** (`useAddReceipts()`, `addReceipts()`): the files of all expenses have one queue, so one is copied at a time. After 10 s the next file starts, and a file that has not arrived after 2 minutes can't be read (`FILE_ARRIVES_WITHIN`): a cloud app may never give it. How many are under way is in a store by expense, and Expense detail shows a place for each. **Before you delete the files of an expense, wait for `whenReceiptsAreStored()`**
- **A stored file and its place change in one render** (`showAddedReceipt()`): the receipt goes into the query, and the small pictures of the others are not decrypted again. A read that runs for the first time is waited for (`firstReadsEnd()` in `refresh-queries.ts`): it can have started before the change, and `invalidateQueries()` does not start it again. Where nothing has to be shown at once, `refreshQueries()` reads such a query once more after it: use it for a query that a change can meet in its first read, as the result of a scan does
- **When Android ends Rose behind the camera**, the expense is noted in MMKV (`RECEIPTS.PHOTO_FOR`), and `useWaitingPhoto()` in the root layout keeps the photo at the next start of the main window, with a toast. When only the window went ("Don't keep activities"), `takePhoto()` still gives the photo, and the same toast says so
- **Toasts wait for each other** (`queueToast()`): each reason why a file can't be kept is one toast, told at most 3 s after the first result (`TOLD_WITHIN`), so that it never waits for a slow file of the same choice, and none takes the Undo of a deleted expense away
- **The opened paper** (`useReceiptPaper()`): a photo is decrypted in memory. A PDF is a plain copy as long as it is open; the pages in view and the next one are drawn, one at a time, and the others are dropped
- **Share** (`useShareReceipt()`) ignores a second tap until Android's share sheet has taken the copy, because the next copy deletes it
- **Before a scan or an import is undone, or a spend is moved to review**, the question names the receipts that go (`receiptsDeletedToo()`), and one spend is asked about only when it has any. Receipts that are still being stored count too (`useReceiptsToLose()`, `countReceiptsToLose()`): they go with the expense, and nothing else would say so
- **On a device**: the flows `receipts-*` and `receipt-photo-*`, `rosewallet://dev/receipt-limit?mb=1` for a lower limit, and `.maestro/release/receipts.yaml` on a release build. Run that one after a change to `rose-camera`, `rose-pdf`, `rose-sealed-files` or R8's rules

#### On a new expense

New expense (`manual-entry-screen`) takes receipts before the expense is saved. `createDraftReceipts()` (`src/services/receipts/receipt-drafts.ts`) holds them for the form, `useReceiptDrafts()` has the camera, the picker and the toasts, and `useSaveTypedExpense()` the save.

- **Nothing is encrypted before Save** (the user's decision, 30 December 2026: they can still leave). A file that comes in is a checked plain copy in `no_backup/receipt-copies`, outside the backup, and its small picture is in memory only (`takeInFile()`). What Rose can't keep is refused here already. The copies are the form's: each way out deletes them (`receipt-drafts.ts`), and the next start does when Rose ends
- **A PDF is drawn without losing its copy** (`withOpenPdf()`): `closePdf()` deletes the file it was given, so the copy has another name while it is open
- **Save encrypts and then writes all or nothing** (`saveTypedWithReceipts()`): first the question, then the encrypting, then `insertTypedExpense()`, which looks everything up and makes every write before the first await: the merchant, its category, the expense and the receipts. An encrypted file without a row is deleted again, and the plain copies stay until the save is done, so a failed one can be tried again. A receipt that can't be encrypted is left out and said (`refused`); the expense is saved all the same. `tools/device-data/receipts-cut-short.spec.ts` stops it at each step
- **Save waits for a file that is still on its way**, 10 seconds at most (`SAVE_WAITS_FOR`). Then the expense is saved with the others, and that file goes to it when it comes (`handOver()`, `addRestOfReceipts()`), as one that was added on its page. So a cloud file that never arrives loses no expense
- **While it is saved** a layer lies over the form (`SavingOverlay`, `useSavingOverlay()`): at once when Rose waits for a file or encrypts, else after 500 ms, and at least 800 ms. It is gone before the toast, the question or Home comes. Android's Back does nothing under it, as the cross
- **"Already recorded?"** is asked about a typed expense only when it has receipts (`saveTypedWithReceipts()`, with the `findRecorded()` of the share sheet): the paper is often of a payment that the bank's message brought. Without a receipt it is saved as it is, and nothing is asked. "Same expense" gives the receipts to the recorded one, up to five in all, and the question says before that when they don't all fit. The answer counts also when the last receipt was refused while the question was open. When the user has left after Save, nobody can answer, and it is added as new
- **A photo for a new expense clears `RECEIPTS.PHOTO_FOR`**: after a restart it has no form to go to, so it is deleted, and never kept with the expense of an earlier photo
- **Five at most is the form's to keep** (`room()`): each way in asks it at the moment it adds one, and what does not fit is said (`no-room`), never dropped. A toast lies over an open sheet, so Undo can be tapped there
- **Undo of the cross** ends with its toast, at Save, when the user leaves, and when the sheet opens for the last place
- **On a device**: the flows `receipts-new-expense*` and `receipt-new-expense-*`; `rosewallet://dev/receipt-limit?mb=50&wait=8` has each file on New expense arrive 8 seconds late

#### Finding them later

Settings › Receipts (`receipts-screen`, route `settings/receipts`) lists every expense that has one and is not deleted. **It is the only way to an expense older than six months**, so nothing between it and an expense's page, Edit, Recategorise, Delete, Undo or the receipts may look at how old the expense is (`receipts-screen.spec.tsx` goes through all of them for one of two years ago).

- **One query** (`use-receipts-list.ts`) for the list and for the count in Settings, so the two always agree. No file is read for it. It is read again after each change to an expense (`invalidateExpenseQueries()`) or to its receipts (`changeReceipts()`)
- **A link opens it over Settings** (`useSettingsBelow()`), so Back leads to Settings and then Home. Every other link has Home right under it
- **What Rose says it keeps** names receipts wherever something is "stored encrypted" or out of the backup, and no line says that Rose reads one: she keeps it and shows it (`src/wording.spec.ts`). Rose "sends nothing off the phone unless you share it", with Share or the CSV export. Never say that nothing leaves it: Android's own backup takes the database
- **On a device**: the flows `receipts-list` and `receipts-many` on the seeds `receipts` and `many-receipts`. A seed can't hold a receipt: `rosewallet://dev/make-receipts?of=2:3,5,101-400` keeps a made-up bill three times with expense 2, once with 5 and once with each from 101 to 400

#### The screens of receipts

- **Words**: "receipt", never "bill" (a category) and never "upload". Everything Rose says of a receipt is in `src/utils/receipt/receipt-words.ts` or in its view, also why one can't be kept (`receiptProblemToast()`). The limits are in `receipt-limits.ts`. Only files whose name starts with "receipt" may say "PDF" (`src/wording.spec.ts`): a statement never is one
- **The views**: `ReceiptsCard` on an expense and `ReceiptDrafts` on a new one (both are the dashed row while there is none), `ReceiptAddSheet`, `ReceiptView` (one, opened), `ReceiptsView` (the list), and the row in Settings. In Expense detail a prop that is left out hides them: its receipts could not be read
- **The opened paper** (`ReceiptTable`) moves by its own gestures, not in a ScrollView: a drag with a fling, a pinch, a double tap. Where it may lie is `src/utils/receipt/paper-place.ts`, in worklets with a spec. A photo is a PDF of one page to it. It draws only the pages in view and the ones beside them, and tells which those are (`onPagesInView`)
- **An image that can be zoomed needs `resizeMethod='none'`**: with any other value React Native has Fresco halve a JPEG until its longer side is at most 2,048 px, and a long receipt can't be read. The story `FinePrint` shows it
- **The papers of the stories** are drawn, and made up: `pnpm receipt-papers` (`tools/receipt-papers`) writes them to `src/gallery/papers`

#### Drawing a PDF (rose-pdf)

`src/services/pdf/pdf-pages.ts`, on the native module `modules/rose-pdf` (Kotlin, Android's own `PdfRenderer`, no library): `openPdf(path)`, `drawPage(id, page, width)`, `closePdf(id)` and `isAvailable()`. The types are in `src/types/pdf.ts`; a spec mocks it with `jest.mock('@/services/pdf/pdf-pages')`, which uses its `__mocks__`.

- **The file belongs to the module** once it is given to `openPdf()`: `closePdf()` deletes it, and so does an open that fails. So only a file in the folder of plain copies is taken, never the user's own or the encrypted one. Read its bytes before you close it
- **A picture is a JPEG in memory**, on white, with no file: `pageAddress()` makes it an address for an `Image`. Ask for `sharpWidth(dp)`, twice the pixels it is shown with. Above 2,160 pixels of width, 8 million pixels (32 MB) or 16,384 on a side it is drawn smaller (`PageSize.kt`), so read the size from the result
- **One page at a time**, for all PDFs together. A close lets the page that is being drawn finish, and those that wait throw `CLOSED`
- **Everything or a `PdfError`**: `NEEDS_PASSWORD`, `DAMAGED`, `NO_SUCH_PAGE`, `CLOSED` or `READ_FAILED`. PDF readers rebuild a file that was cut short and may show what is left, so `hasItsEnd()` (`PdfEnd.kt`) looks for the end before Android gets it. A page that can't be read makes the whole file `DAMAGED`: Android 15 gives it as 0 by 0 and says nothing (`OpenPdfs.kt`). A file that is locked against changes only opens as any other. More than 2,000 pages is `READ_FAILED`
- **Unit tests in Kotlin** run with `./gradlew :rose-pdf:testDebugUnitTest` in `android/`, after a prebuild, and not on CI
- **On a device**: `rosewallet://dev/draw-pdf`, with the flows `draw-pdf` and `draw-pdf-copy-left`. The made-up PDFs are in `.maestro/files/receipts`, made by `pnpm receipt-pdfs`, and the pictures their marks stand for in `tools/receipt-pdfs/drawn`

### Scan reminders (#290 to #295)

A notification that it is time to scan the bank SMS. The decisions are on #296. **Rose plans while it is open, two weeks ahead, and nothing of Rose works in the background**: when a reminder's alarm comes, Android wakes one small receiver, which sets the alarm again closer to the moment or shows the prepared notification. No JavaScript starts and nothing is read.

- **What Android has** (#292) is `src/services/reminders/reminders.ts`, on the native module `modules/rose-reminders` (Kotlin, Android only): `notificationState()` (`allowed`, `ask` or `blocked`; a channel turned off is blocked), `askToNotify()`, `openNotificationSettings()`, `planReminders()` (replaces the whole plan), `plannedReminders()`, `clearReminders()` (also takes Rose's reminder out of the shade), `wasOpenedByReminder()` and `pickTime()`, Android's own time picker. The types are in `src/types/reminders.ts`; a spec mocks the module with `jest.mock('@/services/reminders/rose-reminders')`, which uses its `__mocks__` (`fakePhone`, `passTime()`). A build without the module is blocked, plans nothing and has nothing planned
- **One permission**, the notification permission, in every build, store builds too since #295. Rose asks for it only when the user turns the switch on, so a phone that updates sees no question and no notification until then. Settings › Scan reminders and its route are in every build (the switch of the build that #293 had is gone). No exact alarm: `setAndAllowWhileIdle`, which still comes while the phone rests, at the end of a window of 3/4 of the time ahead, at most an hour. `AlarmTime.kt` sets it early enough for that window to end at the reminder's moment, and the receiver sets it again when it comes more than 5 minutes early (a busy phone brings it with another app's alarm). So a reminder comes at most 5 minutes early, and on a resting phone at its time; Android limits how often an app's alarms fire while the phone rests, so a second setting there can come some minutes late. `plan()` leaves out the moment of the reminder shown last (`shownAt`), so a plan made just after it does not show it twice. The measurements are on #316. No "run at startup", no wake lock, no foreground service (the owner's decision on #296, 1 January 2027: Home's banner covers the time after a restart): after a restart of the phone nothing is planned until Rose is opened. The module's manifest says where a receiver of `BOOT_COMPLETED` would go. A phone that stops an app's alarms to save battery is left alone: Rose says nothing of it, and the banner still shows
- **One notification at a time**: a new one takes the place of the one in the shade. Its icon is a one-colour head of Rose (`rose_reminder.xml`), in Light's `brand` in every theme (`REMINDER_COLOR`): a planned reminder can't follow a later change of theme
- **The tap** opens a window of the module's own that no other app can open (`ReminderTapActivity`): it notes the tap and opens Rose as its icon does, also cold. `wasOpenedByReminder()` is then true once, in that process. Each reminder carries a random token that only the plan file knows (`no_backup/scan-reminders.json`), so neither a `rosewallet://` link nor another app's intent with the same extras makes it true. Rose scans on this word alone. Not Rose's main window: a new intent there can reach the app late or not at all
- **Which reminders** (#294) is one pure function, `remindersToPlan()` (`src/utils/reminder/reminders-to-plan.ts`): "After 3 days without a scan" is one reminder, at the first chosen time 72 hours or more after the last scan that read the inbox (`SMS.LAST_READ_AT`), so never before Home's banner, and nothing more once that moment has passed; "Every day" is the next 14 chosen times, none on the day of the last scan. Nothing while off, without SMS access, while Android does not let Rose notify, and before a first scan. The title names the day of the last scan as of the moment the reminder shows ("Last scan was on Fri, 14 Aug", with the year when that is another one); the text is "Tap to scan your bank SMS.", with no amount, shop or count
- **When Rose plans**: `planScanReminders()` (`src/services/reminders/plan-scan-reminders.ts`), one plan at a time, the last one asked for winning. It is called at each start and each return to the front (`useReminderStart()` in the root layout, main window only), after a scan that read the inbox (`scanMessages()`, with `clearShade`: the scan answers the reminder in the shade), and after each change in Settings › Scan reminders. It sends the same plan once per process (`tell()`), so two screens that see one change, or a return to the front that changed nothing, plan once; a new process always plans. Code that plans or clears by itself (the dev screen) calls `forgetLastPlan()`
- **The tap scans**: when `wasOpenedByReminder()` is true, `useReminderStart()` starts the scan and opens the review, as Scan SMS on Home does, also at a cold start once the screens can open, and never before onboarding is done. Only Rose's own reminder does: a link, another app's intent or the icon read nothing
- **The line on a late scan** (`ScanResultView`'s `remindersOffer`, `useRemindersOffer()`, `reminders-offer.ts`): on the result of a scan 72 hours or more after the one before it, while reminders are off and were never on (`REMINDERS.EVER_ON`), on three scans at most, each counted once by its start (`REMINDERS.OFFERED_FOR`). How late a scan was is `SMS.READ_BEFORE_SCAN_AT`, kept for the scan of the result as `SMS.LAST_ADDING_SCAN_READ_BEFORE`; a scan cut short keeps that of its first start. Its link opens Scan reminders and turns nothing on
- **On a device**: `rosewallet://dev/reminders?in=5` and the flows `reminders-*` and `reminder-tap-scans` (`notify` and `clock` of `# device:`), the checks `reminders-none`, `reminders-planned`, `reminder-shown`, `reminders-after-scan` and `reminders-every-day`, which read Android's own alarms and shade, and the phone's time zone (`dumps` of a check: `alarms`, `notifications`, `zone`). The flows `scan-result-reminders*` run on the seed `late-scan`; `remindersOffered=<n>` on the seed settings link makes up earlier scans whose result had the line. `restart-plans-reminders` and `restart-forgets-reminders` go around a restart of the phone (their header has the steps)

### Pattern Discovery System

Groups similar transaction SMS into message formats and makes a template for each (`draftFormats()` in `src/services/sms-parsing/draft-formats.ts`, called by Scan SMS and by `PatternDiscoveryService.scan()`; the helpers are in `src/utils/pattern/`):

- **Grouping**: `normalize-sms-template.ts` takes out amounts, dates and numbers. Messages with the same result are one group (`group-by-template.ts`), and groups that are nearly the same are merged (`merge-similar-groups.ts`). After a change to the rules, raise the normalizer version: see `docs/NORMALIZER_VERSIONING.md`
- **Extraction template**: a message with placeholders like `<AMT>` and `<MERCHANT>` (`propose-slots.ts`, `build-template-from-labels.ts`). `extract-with-template.ts` reads a message by aligning it with the template. It reads none that says more than its format, also next to a date that changed. The merchant may stand beside a date or a reference, or have one glued to it (`UPI/P2A/<number>/NAME/BANK`): each changing word pairs with one of the same shape, glued words stay, and what doesn't fit reads nothing. The amount stands alone
- **A place for the merchant where the messages differ** (#277): when a group's best template has no `<MERCHANT>`, `findMerchantPlace()` (`merchant-place.ts`) compares up to ten of its messages, each of another text, with the amount and the changing words left out. Exactly one run of words that differs, at one place, becomes `<MERCHANT>`; of a group with a second wording, the messages that share the rest decide. A run with a word of what happened to the money, a channel (UPI, NEFT, online…), a status (initiated, completed…), a weekday, an account or a bank's name is none, and so is one right after Ref or UTR, and `reconcileGroupSamples()` takes the new template only when it reads every message the draft read, with the same amount
- **A stored draft** that still needs review and has no `<MERCHANT>` is drafted again from its linked messages at each drafting (`redraftStoredDrafts()`): its row, links and status stay, the template and samples are replaced (samples first, so a scan cut short does it again), and the `FORMAT_LINK_RULES` mark is cleared so `format-links` checks the links again at the next start. It reads the status again after its last await (a review in between wins, with the user's samples), tries a draft again only when messages were linked to it since, or the drafting rules changed (`REDRAFT_TRIED`, kept with `DRAFT_RULES`, which a change that drafts better raises), and a draft that throws is left as it is. Nothing else changes a stored format: a format in use or ignored is never touched
- **Merchant names** are compared with `isSameName()` (`same-name.ts`): only runs of spaces and line breaks are forgiven (and capitals, and spaces at the ends)
- **A format that approves itself** (#282, `settleFormatsByAdds()` in `self-approval.ts`, the rules in `approves-itself.ts`): a format the user never decided about is approved by Rose once three expenses the user added in the review from its messages are read right by its template (the amount to the paisa, the merchant by one of its names), and none is read wrong; a template without `<MERCHANT>` never is. Not counted: what a scan added, a message that joined an expense that was there, a deleted expense, a message that is no completed spend. Adds from before #282 count. It is looked at after each Add in the review (before the offers), after its Undo, and in each scan before `addableSpends()`, whose checks all still apply. Rose's approval is worked out again each time, so Undo of the third Add, or an edit that shows a wrong reading, takes it back. "Ask me again" on its page sends it back to review as the user's decision: it never approves itself again
- **A format that stopped reading** (#283, `hasStoppedReading()` in `stopped-reading.ts`, `fetchStoppedFormats()`): an approved format whose three newest messages are completed spends that no format in use or in review reads. Worked out from the stored messages each time, never stored. Message formats puts it first among those in use, with "Can’t read its newest messages"; its page says so; the banner to Message formats at the end of the review and on the scan's result says "1 message format to teach again". Redo then shows its newest messages, not its kept examples (`getReviewSamples()`)
- **Storage**: the `patterns` table, with status `needs-review`, `approved` or `rejected`, who decided (`decided_by`; a format approved or ignored before #282 was the user's), and the direction of its messages (`type`): money out and money in are drafted apart. A format of money in is kept and not offered (`fetchMessageFormats()`, #270). An app migration gives a stored format the direction of its template (`formatDirection()`) whenever the rules say another one, also one the user approved. Another (`format-links`) moves a stored message's link to the format `findFormat()` picks when it says the other direction than its format, or its format can't read it and another one reads it; it runs once for each `FORMAT_LINK_RULES`, which a change to those rules raises, because it decrypts every linked message. A few sample messages for the review are kept encrypted in MMKV (`src/utils/mmkv/pattern-samples.ts`)

### State Management

The app uses Zustand where state outlives a screen (`src/hooks/use-statement-import-store.ts`), and TanStack Query for data from the database. A screen's own state stays in the screen or a hook (`src/hooks/use-example-tagging.ts` holds the taps of the tagging screen).

### Navigation (Expo Router)

File-based routing using Expo Router with the following structure:

- `src/app/_layout.tsx`: Root layout with SQLite provider; the migrations are in `src/app-start`. One stack, no tab bar. Its `unstable_settings.anchor` keeps Home under every screen, also one opened cold from a link, so Back always ends on Home.
- `src/app/index.tsx`: Home, the first screen (`/`). Before the first run is finished it redirects to onboarding.
- **Getting started** (`src/hooks/use-getting-started.ts`): a card on Home with two tasks counted in the database, until the user skips or closes it. Settings › Show the tour again brings it back, and it counts from then on. The tour's tip in view is in `src/hooks/use-tour-store.ts`: each screen draws its own with `CoachmarkLayer`.
- `src/app/(shared)/`: every screen opened from Home, at its own path: `settings`, `settings/about`, `history`, `categories`, `expenses`, `add-expense` and the rest. `rosewallet://<path>` opens each one.
- `src/app/analytics.tsx`: the old Analytics tab's path, redirects to History.
- `src/app/onboarding.tsx`: First-run onboarding flow
- `src/routes.spec.tsx` renders the real route files (outside `src/app`, because every file there is a route).

### UI & Styling

- **Styling**: React Native Unistyles (`src/unistyles.ts` registers the themes in `src/theme/`)
  - Unistyles runs through its Metro integration (`withUnistylesConfig` in `metro.config.js`), not a Babel plugin. It processes every file Metro bundles, so UI code may live anywhere. Use the styles `styles.useVariants()` returns, and never spread a Unistyles style into an object: pass an array, or use a dynamic style.
  - Each component has a `.styles.ts` file with Unistyles
  - Theme colors, spacing, and fonts defined centrally

- **Components** are in `src/ui/{atoms,molecules,organisms}`, built from the design handoff. Conventions, style rules and how to use `Text`, `Icon` and `Surface` are in `src/ui/README.md`. A screen is a view in `src/ui/organisms` that takes everything as props, and a thin component in `src/screens` that loads the data; the route file in `src/app` only exports it.

### Design system

- **Themes** are in `src/theme/`: `light.ts`, `dark.ts`, `extra-dark.ts`, registered in that order in `src/unistyles.ts` as `light`, `dark`, `extraDark`. The three share one shape (`themes.spec.ts` checks it). The user chooses System or one of them in Settings › Appearance (`useThemeSetting`). System is the default: the app follows the phone, live, in Light or in Dark (Unistyles' `adaptiveThemes`, which knows those two themes by their names). It is the absence of a choice, with nothing saved; a chosen theme is saved in MMKV (`src/theme/saved-theme.ts`). Both are read before the first frame. Read what is chosen with `chosenTheme()`, change the theme in use with `src/theme/active-theme.ts` (`setTheme` throws while the app follows the phone), and never save a theme the user did not choose. While the app follows the phone, `paintSystem` leaves Android's own mode alone: once forced, Android gives it as the phone's. What a stylesheet cannot reach (the window, the Stack's ground, both system bars, Android's own dialogs) gets the theme from `ThemeRoot` (`src/theme/theme-root`), and so does the splash screen of the next cold start (see "Splash screen").
- **One type scale and one spacing scale** for all three themes, in `src/theme/scales.ts`. Font sizes are whole numbers: round a size the markup draws to the nearest token. Only `Text` (`src/ui/atoms/text`) turns a type token into a font. The themes differ in colours, fonts, radii and shadows, not in sizes.
- **Product tokens** are in `src/theme/expense-tokens.ts` (categories, sources, pace colours, `slotColors`) and the pace model in `src/theme/pace.ts`. Neither holds a colour value.
- **Never hard-code** a colour, font, radius or shadow anywhere in `src`: only the three theme files hold values. If one is missing, add a token to all three. `src/ui/style-rules.spec.ts` enforces this in CI, and lists the few exceptions and the files allowed to call `useUnistyles()`, each with its reason.
- **Status colours**: positive = under pace; warning = ahead of pace, or over the daily amount; danger = over budget, errors and destructive actions. Category colours are decoration only. The solid destructive button (`actionDangerBg` / `actionDangerFg`) is only for confirm dialogs.
- **The review's Skip and Add are pinned** to the foot of the card view (`ReviewDeckActions`), and so are the two answers to an offer. A tap within 400 ms after they changed what they do is ignored (`useTapPause()`): it was meant for the buttons that were there before. The list and the sheet over the buttons do the same. With TalkBack on every tap counts
- **The review shows the spend first**: a card names its category above everything else, the list shows one line of each message (`ReviewMessage`), and the message formats that need review come only once nothing is left. Over the cards they took the room of the spend
- **What TalkBack hears after an Add, a Skip or an Undo in the review's cards** is one announcement (`useAnnounceTopCard()`): what the action did, where the next card does not show it, then the spend or offer now on top, with how many are left. A toast whose words are in it is shown with `isSpokenElsewhere`
- **One filled primary button per screen.** Text has at least 4.5:1 contrast (`src/ui/text-contrast` renders every story in each theme and checks it); `iconSubtle` is for icons only, and `amountPlaceholder` for the empty value of a large amount (44 dp and up). Touch targets are at least 44 dp.
- **The screens win.** Where a board (`design-handoff/design-system`), `design-handoff/unistyles/` or the handoff's per-theme sizes disagree with the screens (`design-handoff/html/screens`), build what the screens show and write the difference on the ticket. Take sizes from `design-handoff/html`, looks from the PNGs.
- **Home's banners** make one stack (`BannerStack`): a shared payment that wasn't saved (#246), SMS access is off, a scan that is due (#291), then over budget. The first shows in full, the others only as an edge under it; TalkBack hears how many more there are. Over budget comes last because it can't be closed (#159).
- **A scan that is due** (`useScanDue()`): "Last scan was 5 days ago", from 72 hours after the last scan that read the inbox (`SMS.LAST_READ_AT`, which only `scanMessages()` writes, after a good read; the scan on Message formats does not count). Never before a first scan, never with SMS access off (the SMS access banner applies then, also when it was put off), and not for a last scan in the future. Scan SMS on it does what the add sheet's row does; it goes once the inbox is read. Not now hides it for three days, and the third in a row until the next scan, which forgets the Not nows (`SMS.SCAN_DUE_DISMISSED_AT`, `SMS.SCAN_DUE_DISMISS_COUNT`). Home still does not say that spends wait: the add sheet's Scan SMS row does ("3 waiting for review").
- **Long amounts on Home**: the gauge's amount and the category cards show the whole amount when it fits, measured (`WidthRuler`), and else `formatShortCurrency()`: "₹1.11 Cr", two decimals, rounded down. Only when that is narrower (`needsShort`): "₹38.42 K" is wider than "₹38,420", so thousands stay whole and shrink a little. TalkBack always reads the whole amount, and no other figure is ever short (#159).
- **Navigation**: no tab bar; Home is the hub. Android Back does what the on-screen Back does, everywhere.
- **TalkBack**: `src/ui/talkback.spec.tsx` renders every story and fails on a button without a label or a role. `talkBackStops()` (`src/test-utils/talkback.ts`) lists what TalkBack reads, in order. An icon is hidden unless it has a label; an icon-only button labels the button.
- **Copy**: "Rose" (not Rosie); "message formats" (not patterns); statements are Excel or CSV (never PDF); message text is stored encrypted on the phone. `src/wording.spec.ts` checks this.
- **Design reference**: `design-handoff/` (`DESIGN_SPEC.md`, `WORDING_CHANGES.md`, `screens/<theme>/NN-*.png`, `design-system/<theme>/*.png`, and the markup in `html/`). The markup (`html/`) and the text files are committed; the screen and board images (`*.png`) are not (`.gitignore`), so they exist only on the development machine, and a ticket names the images it needs. `html/` has exact sizes and token names for every screen and board, under the same names as the images. Design questions and the design agent's answers are in `design-request/`, also local only.

### Component gallery (Storybook)

On-device Storybook, for looking at a component in every state and every theme. Dev builds only.

- **Open it**: run the app (`pnpm android`), then `pnpm gallery`. This deep-links to the dev-only route `/gallery`.
- **Stories**: a story sits next to its component, `component-name/component-name.stories.tsx`. Stories under `src/ui` are picked up (`stories` in `.rnstorybook/main.ts`). Story titles follow the design boards: `Atoms/Button`, `Molecules/ExpenseRow`, `Organisms/...`. Each variant and state gets a story.
- **Themes**: the bar above each story switches between the registered themes (`themeNames` in `src/unistyles.ts`).
- **Tests**: a spec can render a story with `composeStories` from `@storybook/react` (example: `src/ui/atoms/text/text.spec.tsx`).
- **Story layout**: `src/gallery/story-layout.tsx` has `StoryScroll`, `StorySection` and `StoryRow` for stories that show many variants at once.
- **Adding a stories folder**: after changing `stories` in `.rnstorybook/main.ts`, run `npx sb-rn-get-stories --config-path .rnstorybook` (or start Metro) to regenerate `storybook.requires.ts`, and commit it.
- **Files**: Storybook config is in `.rnstorybook/` (Metro generates `storybook.requires.ts`; do not edit it). Gallery UI is in `src/gallery/`.
- **Release builds**: Metro cannot see the gallery files in a release build (block list in `metro.config.js`), so the bundle has no `/gallery` route and no Storybook code. Never import `.rnstorybook`, `src/gallery` or a `*.stories.tsx` file from app code: a release build fails if you do.

#### Testing stories on a device

Use these instead of tapping through the story list. The dev build must already run on Metro: `npx expo start --dev-client --port <port>`, `adb reverse tcp:<port> tcp:<port>`, then launch the app and wait for the bundle. Start the emulator with 4 GB of memory: `emulator -avd Pixel_9 -memory 4096` (with `-no-window -gpu host` when nobody looks at it). The AVD's own 2 GB leaves some 100 MB free, and Android then ends apps while the flows run; the Maestro commands print a warning. Every command takes `-s <serial>` (default: `ANDROID_SERIAL`, else the only device online) and `--port <port>` (default 8081). It checks Metro and the app, and sets up `adb reverse` for the port.

- **Deep link**: `rosewallet://gallery?story=<storyId>&theme=<light|dark|extraDark>` opens a story in a theme, story list closed. Both params are optional. `&still=1` draws it without animations, for the pixel tests. A link sent while the gallery is open switches story and theme. An unknown story or theme shows a red notice (`gallery-link-problem`). `pnpm gallery:stories [prefix]` lists story IDs.
- **One story**: `pnpm gallery:open organisms-budgetinput--page dark`.
- **Screenshots**: `pnpm gallery:shots organisms-budgetinput [outDir]` takes `<storyId>-<theme>.png` for each matching story (comma-separated ID prefixes, or `all`) in each theme (`--themes light,dark` to choose). One Maestro run. `outDir` defaults to a new folder in the OS temp folder and may not be in the repository. The flow is `.maestro/open-story.yaml`. To run it alone: `MAESTRO_CLI_NO_ANALYTICS=1 maestro test -e STORY=<storyId> -e THEME=dark .maestro/open-story.yaml`. Always run Maestro with `MAESTRO_CLI_NO_ANALYTICS=1`; the scripts set it.
- **Test IDs**: `gallery-theme-<name>` (theme buttons), `gallery-canvas`, and `gallery-story:<storyId>:<theme>` on the story once it has rendered in that theme. Wait for that last one, not for `gallery-canvas`: right after a link, the canvas may still show the previous story.

### Splash screen

- **The image** is `src/assets/images/splash.png`, the waving Rose, the same for every theme. It has room around the figure: Android 12 and later show only the circle that fits the image, so all of her, the hand too, stays inside it.
- **The grounds** are each theme's `bgScreen`, written in `app.config.ts`; `app.config.spec.ts` fails when one differs from its theme.
- **Which one shows**: with System, the light or the dark one of `expo-splash-screen`, by the phone's dark mode, as the app itself. From Android 12 on a chosen theme has its own: `modules/rose-splash/app.plugin.js` makes a style for each theme, and the native module `RoseSplash` tells Android which one to use from the next cold start on, or to forget it (`rememberSplashTheme()` in `src/theme/splash-theme.ts`, called by `ThemeRoot` at each start and change). Android keeps it by the style's name, so never rename a theme without a thought for that. Clearing the app's data does not clear it: the app does when it starts. Below Android 12 it always follows the phone.
- A build without the native module goes on without it.
- Judge it on a release build only: `.maestro/release/splash.yaml`.

### Native Module (rose-sms-reader)

Custom Expo module in `modules/rose-sms-reader/`:

- Written in Kotlin for Android (`android/src/main/java/expo/modules/rosesmsreader/RoseSmsReaderModule.kt`)
- Exports: `readSMS()`, `requestSMSPermission()`, `checkSMSPermission()`, `isAvailable()`
- Web stub exists but returns empty data

## Code Style

### From Cursor Rules (.cursor/rules/general.mdc)

Key conventions to follow:

- **TypeScript**: Use interfaces over types; avoid enums (use literal types)
- **Functions**: Use `function` keyword for pure functions
- **Naming**:
  - camelCase for variables/functions (e.g., `isFetchingData`, `handleUserInput`)
  - PascalCase for components (e.g., `UserProfile`, `ChatScreen`)
  - lowercase-with-dashes for directories (e.g., `user-profile`, `chat-screen`)
- **Component structure**: Functional components with clear prop interfaces
- **Error handling**: Use early returns, guard clauses, prioritize edge cases at start of functions
- **State**: Minimize `useEffect` and `setState`; prefer Zustand and derived state
- **Test files**: Co-locate tests with components in same folder (`*.spec.tsx` or `*.spec.ts`)

### Prettier Config

- Single quotes (except JSX: `jsxSingleQuote: true`)
- No semicolons (`semi: false`)
- Print width: 120
- Arrow parens: always
- Trailing commas: ES5

## Path Aliases

TypeScript path alias configured in `tsconfig.json`:

- `@/*` maps to `./src/*`

Use absolute imports: `import { getDrizzleDb } from '@/services/database/db'`

## Testing

- Framework: Jest 30 with jest-expo preset
- Setup files: `react-native-unistyles/mocks`, `react-native-gesture-handler/jestSetup.js`, `src/unistyles.ts`, `jest-setup.js` (which also mocks Worklets). `jest-resolver.js` puts Reanimated's resolver on top of React Native's, so Reanimated runs its web implementation.
- A spec that renders a `GestureDetector` (the Slider, BudgetInput) renders it inside `GestureHandlerRootView`, as the root layout does: Gesture Handler 3 throws without it, in Jest too.
- Test pattern: `**/?(*.)+(spec|test).ts?(x)`
- Testing Library 14: `render`, `rerender`, `unmount`, `renderHook`, `fireEvent` and `act` return promises; await them. The tree has host elements only (View, Text, TextInput, Modal…), no composite components: query by role, text or testID. Where nothing else finds an element, `src/test-utils/host-queries.ts` finds a host type, or a Lucide icon by its drawing.
- Run single test file:
  ```bash
  pnpm test -- path/to/file.spec.ts
  ```

### Counting how Rose reads bank SMS

`tools/sms-corpus` counts what Rose's own functions make of 263 public bank messages (two MIT libraries), in every Jest run: shown as a spend, amount, merchant, reference, account, `isCompletedSpend()`, `saysMoneyLeft()`, after a scan for formats, and whether a format from one message reads the next. Each count has a limit in `limits.ts`. A change that makes a count better sets its limit in the same pull request (the spec says to what); one that makes it worse says why, and the owner decides. `personal-data.spec.ts` keeps mobile numbers and e-mail addresses out of every test message, `.maestro/sms` included. A labelled inbox of a real phone never enters the repository: `ROSE_LABELLED_INBOX` replays one from outside it, counts only (`tools/sms-corpus/README.md`).

### Three test jobs

| Job             | What it checks                                             | Command                     | Where it runs            |
| --------------- | ---------------------------------------------------------- | --------------------------- | ------------------------ |
| Jest            | Logic, components, stories (above)                         | `pnpm test`                 | Locally and on GitHub CI |
| Maestro screens | A screen or story on a device: elements by testID and text | `pnpm test:screens [flows]` | Locally only             |
| Maestro visual  | Screenshots against committed baselines                    | `pnpm test:visual [flows]`  | Locally only             |

- The Maestro flows are committed: screen flows in `.maestro/screens`, visual flows in `.maestro/visual`, baselines in `.maestro/visual/baselines/<storyId>-<theme>.png`. A flow per component or screen (`category-tile.yaml`); files starting with `_` are subflows. `.maestro/common/show-story.yaml` opens a story and waits for it.
- `[flows]` is a comma-separated list of flow name prefixes (`category-tile`); all flows when left out. A whole file name is that flow alone: `home` is also `home-seeded.yaml`, `home.yaml` is not. `-s <serial>` picks the device, `--port <port>` the Metro port (default 8081): flows that restart the app (`common/restart-app.yaml`) get it as `METRO_PORT`. The dev build must run on Metro first (see "Testing stories on a device"). A screen flow with a `# seed:` line loads that seed first, which replaces the app's data (see "Seed data"). The scripts set `MAESTRO_CLI_NO_ANALYTICS=1`.
- **Before opening a PR**, run the screen and visual flows the change touches: `pnpm test:screens --changed` and `pnpm test:visual --changed`.
- **Never run the flows one at a time in a loop**: give them to one command. Maestro then starts once, and the screen flows of one seed share its load. A full pass takes hours, and is for a release or a change that reaches everything. When flows fail, the command ends with a line that runs only those again.
- **`--changed`** (`tools/maestro/changed`) picks the flows by what differs from where the branch left `origin/main` (`--base <ref>` for another; local git, no fetch), committed or not. `--list` prints them with the reason and needs no device. With names as well, it runs only those of them that are touched.
  - Visual: the flows whose stories load a changed file, by the imports of the code. Screens: the flows on the screens that load it; a flow is on a screen when it opens its link, or looks for a testID or a text that the screen's code writes. Both: the flows whose own file, subflow, baseline, seed, messages or files changed.
  - Every flow is picked for the packages, the app's config, native modules, the themes, the layouts, the app's start and the runner; for the screens also the database and its migrations; for the visual flows the gallery. The output names the file that did it.
  - It names the changed files that no flow runs. **Look at that list**: it can't see a screen that a flow only passes through without naming anything on it. What only Home's add button (`home-add`) leads to doesn't count as Home. `select-changed.spec.ts` fails when a flow has a testID or a link that leads to no code.
- **In a flow, `when: visible` waits 7 s for what is not there, and `when: notVisible` 7 s for what is there to go away.** So ask for the usual case, keep the answer in `output`, and branch on that (`_pick-statement.yaml`, `_share-receipt.yaml`); or, when one of two texts always comes, read it with `copyTextFrom: 'Don.t allow|App info'` and branch on `maestro.copiedText` (`settings-sms-access.yaml`).
- Visual flows use Maestro's `assertScreenshot`, cropped to the story, at 99.99 % (a missing, moved or recoloured tile or icon fails; a small tint change may not, because Maestro allows some colour difference per pixel). A missing baseline fails the flow. After an intended change, record again with `pnpm test:visual:update [flows]` on the reference emulator (Pixel_9 AVD, 420 dpi, font scale 1.0: the baselines are its pixels), look at every new image, and commit them with the change.
- **A visual flow with many stories starts the app again on the way** (`common/restart-app.yaml` after every 15 pictures or so, as in `screenshot-sheet.yaml`). Each link to a story leaves some 15 MB behind in the gallery. Out of memory, the emulator ends the launcher, which draws the navigation bar, and what sits at the foot of the screen moves by 24 dp: a flow then fails at another story in each run (#232). A sheet with a dashed outline in it also needs `STILL: '1'`: Android draws the outline once while the sheet slides and moves that picture, so it comes out some pixels different each time. `adb -s <serial> shell dumpsys activity exit-info com.google.android.apps.nexuslauncher` shows `LOW_MEMORY` at that time
- **The status bar has to be 142 px high** for both visual commands: they read it first (`tools/maestro/status-bar.ts`) and stop when it isn't, before anything is compared or recorded. Recording reads it once more before it replaces a baseline. Some starts of the Pixel_9 leave it at 137 px, probably because Android's system UI measured it before it knew the camera cutout (not proven). On the emulator, `adb -s emulator-<port> shell am crash com.android.systemui` restarts the system UI, which puts it right; wait 10 seconds and run the command again. Never run it on a phone.
- Neither Maestro job runs on GitHub CI, and Jest ignores `.maestro`.

### Seed data

Prefilled, synthetic datasets for device tests, so a real-screen flow or a database check starts from known data instead of data made by hand on the emulator. The code is in `tools/device-data`.

- **Seeds** are TypeScript in `tools/device-data/seeds/`: categories, merchants, transactions, statement imports and templates, and the few saved settings (onboarding done, budget; the theme is always Light). `pnpm device:data seeds` lists them: `standard`, `six-months`, `no-budget`, `empty`, `pace-under`, `pace-on`, `pace-ahead`, `legacy-categories`, `message-formats`, `money-in-formats` (formats of money in stored as spends, as before #270, for the check `format-directions`), `many-categories`, `csv-export`, `fresh-install` (a new install, on onboarding), `getting-started` (just past onboarding, with Home's getting-started card), `statements` (statement templates and past imports), `sms-off` (`empty`, with SMS access off since the start), `sure-spends` (an approved format and past expenses, so a scan of `.maestro/sms/sure-spends.json` adds some by itself), `recent-category` (a merchant whose recent expenses are mostly food, for `.maestro/sms/recent-category.json`: a scan learns its category from them), `merchant-beside-date` (an approved format whose merchant stands beside the date, as in ICICI's UPI debit, for `.maestro/sms/merchant-beside-date.json`), `stopped-format` (a format in use whose bank changed its words, for `.maestro/sms/stopped-format.json`: it can't read the three newest, #283), `never-scanned` (`empty` before any scan, for the time of a first scan), `old-drafts` (three formats drafted before #277 with a shop's name as fixed text: one to review, one in use, one ignored, for `.maestro/sms/old-drafts.json` and the check `old-drafts`), `ignored-format` (an approved format of a UPI payment and an ignored one of a transfer to an own account, alike, for `.maestro/sms/ignored-format.json`, #279), `alike-formats` (two approved formats of a card spend, alike but for a word, for `.maestro/sms/alike-formats.json`), `merchants` (merchants to set, rename and combine, for `.maestro/sms/merchants.json`), `review` (a format in use, one to review, and expenses of today, some of them deleted, for the flows about the SMS review), `known-payment` (an expense from a screenshot, with its reference, for `.maestro/sms/known-payment.json`), `shared-payments` (what a shared payment screenshot can meet, for the flows `shared-*`), `screenshots` (expenses with the source `screenshot`, and a UPI and an NEFT reference), `receipts` (expenses of four months, one of two years ago and one of next year) and `many-receipts` (300 over 30 months), both for the list of receipts and without any, `scan-due` (`standard`, with the last scan five days before the load) `scan-due-sms-off` (the same with SMS access off) and `late-scan` (`sure-spends` with the last scan twelve days before the load, for the line on the result of a late scan). A seed sets the last scan to its load time unless it says otherwise (`lastScanDaysAgo`; `fresh-install` has none), so a scan of an earlier run never makes Home say that one is due. So every seed but `fresh-install` starts as just scanned: a first scan on it reads about three days back, and "never scanned" is covered by `fresh-install` and Jest. Seeds have no SMS rows and no message text.
- **Dates are relative to the load time**, in the device's time zone: `recent(n)` (today, newest first), `thisMonth(day)` (before today, never outside this month), `lastMonth(day)`, `monthsAgo(n, day)`. So a seed gives the same counts and totals on any day. The pace seeds work out this month's spending at load time with `src/theme/pace.ts`; the loader prints the pill to expect today, and they reach their state only from day 4 to the second-to-last day.
- **Pixel tests never use seeds.** Visual baselines come from gallery stories, whose data and date are fixed. On a seed, a screen flow matches anything that depends on the date with a pattern (`assertVisible: '₹[\d,]+ under pace'`). A state tied to one day (fresh month, last day) is a story or a Jest test with an injected date, not a seed.
- `pnpm device:data load <seed> [--at <tag>] [-s <serial>] [--port <port>]`: builds the database on the Mac (node:sqlite) by applying the app's migrations in `src/drizzle` and inserting the seed, stops the app, copies the database in with `run-as` (debug build only), allows SMS access (`pm grant`, so Home's "SMS access off" banner never shows on a seed; `sms-off` takes access away instead), starts the app on Metro, and waits until it has migrated and saved the settings: it sends the settings link as soon as the app's own log says that it runs, and again when that was too early. This replaces the app's data.
- **Settings** are saved by the dev-only link `rosewallet://dev/seed-settings?onboarding=1&gettingStarted=1&formatsScanned=0&shared=0&lastScan=0&smsBanner=0&reminders=0&budget=60000&theme=light` (`src/app/dev`, `src/dev`). `lastScan` is in whole days before now, or `none`; `smsBanner=0` forgets a Not now on the SMS access banner; `reminders=0` puts Scan reminders back as they start. The loader adds `&link=<n>`, which comes back in the log, so it knows that its last link was answered. Metro hides both folders from a release build, as it hides the gallery; never import them from app code.
- **`--at <tag>`** (`0006` or `0006_stiff_rafael_vega`) builds the database only up to that migration, with the `__drizzle_migrations` rows the app's migrator writes, so the app runs the later migrations at start, as on an upgrade. A migration test is a seed at the old schema plus a check.
- `pnpm device:data check <check> [-s <serial>]`: copies the app's database out (and, for a check that names folders in `files`, such as `cache/exports`, all files in them; for one that names `dumps`, what `dumpsys` says of Android's alarms and of the shade) and runs a named check from `tools/device-data/checks/`. It prints PASS/FAIL lines, a short diff for each failure, and exits non-zero on a failure. Example: `load legacy-categories` (at 0006), then `check category-looks`.
- **Screen flows on a seed**: a flow with a `# seed: <name>` line in its header (`.maestro/screens/home-seeded.yaml`) gets that seed loaded by `pnpm test:screens` before it runs (pass `--port`). A pace flow is skipped on a day its seed cannot reach its state. Flows on one seed share one load; a flow that changes the data is marked `# seed: <name> changes-data` and gets a fresh load of its own, after the others.
- **Files a flow picks**: a screen flow with a `# files: <folder>` line gets the files of `.maestro/files/<folder>` copied to the device's Downloads first, where the system file picker finds them (`.maestro/screens/_pick-statement.yaml` picks one). The files hold made-up data only; `.maestro/files/statements/README.md` lists the statements.
- **Messages a flow reads**: a screen flow with a `# sms: <name>` line gets the messages of `.maestro/sms/<name>.json` sent to the emulator (`adb emu sms send`) while the app is closed, before its seed is loaded; it needs a `# seed:` line, which starts the app again. With `# sms: <name> while-open` the flow has them sent itself while the app is open (`.maestro/common/sms.js`; `.maestro/screens/sms-late-messages.yaml`); it needs `# seed: <name> changes-data`. They arrive through Android, so the app reads them as it reads a bank's (`.maestro/screens/sms-review-messages.yaml`). Made-up data only, in the banks' wording; the app reads only business senders: two letters, a code of 3 to 9 letters and digits, and `-S` or `-T` (`AD-HDFCBK-S`), or no suffix when the code has a letter (`VM-HDFC`). `<ACCOUNT>` in a message becomes other digits each time it is sent, and `<RUN>` other letters: a merchant with it in its name is new in each run, so a flow can count its spends. Seeds don't empty the inbox, and each read goes back three days before the last one, so older messages show on a new seed too: a flow counts on the order (newest first), not on a number.
- **Images a flow shares**: a screen flow with a `# share: <file>` line can share that image of `.maestro/files/screenshots` with Rose while it runs, by the intent another app sends, with `runScript: ../common/share.js` (`DO: share`; `DO: tap` taps a place of the screen and leaves the sheet in the same moment; `COLD: 'true'` closes Rose first, `UPDATED_FROM: '0006'` also gives it an older database, and `share-server.ts` has the rest). Each answer is in `output.share`: the app in front, the copies of shared images in Rose's files, how often Recents shows Rose. `DO: place` with `FILES` (comma-separated) puts several where Android's Files app shows them and opens it there, for `_share-from-files.yaml` to share them at once (`am` can't send a list of addresses). It needs `# seed: <name> changes-data`. For a receipt with today's date, `rosewallet://dev/receipt?app=gpay&to=Book%20Nook&amount=480&daysAgo=0` (or `app=bhim`; `amount=smudged` or `daysAgo=smudged` for one nobody can read; `src/dev/receipt.ts` has the values) draws a made-up one; `DO: picture` takes a picture of it without the status bar (the image a payment app shares has no clock), and `FILE: screen` shares that (`.maestro/screens/share-receipt.yaml`). Made-up data only.
- **What a flow saves** (`takeScreenshot`, `startRecording`) goes to a temp folder, one per run; `pnpm test:screens` prints its path.
- **Settings of the phone a flow needs**: a screen flow with a `# device: night=yes nav=threebutton` line gets those settings of the emulator before its seed is loaded (`night`: yes or no; `font`: a font scale; `density`: 480 makes the Pixel 9 360 dp wide; `nav`: threebutton or gestural; `flight`: on or off, flight mode; `sms`: allow or ignore, whether Android lets the app read messages with the permission granted, so `ignore` makes a read fail; `database`: open or locked, whether the app can open its database, made after the seed is loaded; `screenshots`: open or locked, whether a screenshot can be stored; `camera`: on or off, whether the emulator's camera app answers; `windows`: kept or dropped, "Don't keep activities" (Android 15 only); `notify`: allowed, ask or blocked, whether Rose may notify (Android 13 and later); `clock`: 12 or 24 hours; `tools/device-data/device-settings.ts`). A `# then: font=1.3 _second.yaml` line changes more after the flow has passed, with the app as the flow left it, and then runs the second flow; `app=ended` there has Android end the app's process behind another app, as when the phone is short of memory. The runner puts back what was there, also after a failure or Ctrl-C. Never change these by hand. It needs `# seed: <name> changes-data`.
- **What the keyboard app holds at the end**: a screen flow with a `# keyboard: free` line fails when the keyboard app still holds a text field once the flow has passed, on a screen that has none (`tools/maestro/keyboard-session.ts`). Whether Android Back is then lost depends on the Gboard version, so a press of Back alone proves nothing. It needs `# seed: <name> changes-data`.
- **To add a seed**: write it in `tools/device-data/seeds/` (`seed-types.ts` has the shape) and list it in `seeds/index.ts`. **To add a check**: write it in `tools/device-data/checks/` (SQL plus `expectEqual` / `expectNone`) and list it in `checks/index.ts`. Seeds and checks have specs in Jest, which build the database in memory and read it with the app's own queries.

## Key Implementation Notes

1. **Database migrations**: Run `pnpm db:generate` after schema changes in `src/db/schema.ts`. Migrations are in `src/drizzle/`. Never change or remove one: a phone that updates runs those it has not had.
   - **At start-up** `AppStart` (`src/app-start`) opens the database, runs these, then the app migrations (`src/services/migrations`). A step that fails shows `StartScreen` with its reason (`startErrorReason()`: no personal data) and "Try again", which starts over; the share sheet shows the reason with only Close. Never open the database when a file loads: nothing could show an error there
   - **An app migration must be able to run again** after it stopped halfway: `shouldRun` asks the data what is left to do, and nothing is marked as done. Expo's transaction does not undo an async callback, so keep what the next run needs before the first change (`tools/device-data/half-run-migrations.spec.ts`)

2. **Teaching a message format** (`src/screens/format-tagging-screen`, route `(shared)/pattern-review`):
   - The user taps the amount and the merchant's words in up to three messages of the format; what the app read is tagged already
   - Approve passes the tapped values to `PatternApprovalService.approve()`, which builds the extraction template and saves it
   - `approve()` refuses a template that reads a tagged example wrong (another amount or merchant), or reads fewer than half of them right: it first looks for another candidate that reads none wrong (#278). The refusal is a `FormatApprovalError`, with nothing written; the banner names the example and the screen opens it. Its log line has the kind and the example's number, never a value (`approvalLogLine()`). Formats approved before stay in use
   - A failed approval stays on the screen with an error; the taps are kept

3. **MMKV storage**: Used for fast key-value storage (pattern samples, user preferences)
   - Access via `src/utils/mmkv/storage.ts`
   - Pattern samples: `src/utils/mmkv/pattern-samples.ts`

4. **Transaction hashing**: Uses MurmurHash3 (`src/utils/hash/murmur32.ts`) for deduplication

5. **Native module development**: If modifying `rose-sms-reader`, rebuild with:
   ```bash
   cd modules/rose-sms-reader/android && ./gradlew build
   ```

## Release Configuration (EAS)

Profiles in `eas.json`:

- `development`: Dev client (APK, local testing)
- `preview`: Internal preview (APK)
- `beta`: Play Store Beta track (AAB, auto-submit)
- `production`: Play Store Production (AAB, auto-increment versionCode)

Permissions:

- `beta` and `production` builds declare `READ_SMS`, `POST_NOTIFICATIONS` (scan reminders, since #295, asked for only when the user turns them on) and AndroidX's own `<package>.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`, and nothing else: no internet. `android.blockedPermissions` in `app.config.ts` removes the network, storage, overlay and vibrate permissions that Expo and the libraries add, when `EAS_BUILD_PROFILE` is one of them. Other builds keep them, because a development build loads its code from Metro. `app.config.spec.ts` lists what a store build declares; check a build with `aapt2 dump permissions <apk>`. A change to that list changes what the Play listing and its data-safety form have to say.
- `.maestro/release/splash.yaml` records the splash screen in each theme, on a release build made without a store profile (its header has the steps).
- `.maestro/release/receipts.yaml` keeps, opens and removes receipts on a release build made with a store profile, as `smoke.yaml` says. It also saves a new expense with one, and opens the list by a link that starts Rose (its header has the steps).
- `.maestro/release/share.yaml` shares a receipt that starts a release build: it is read, added and taken back (its header has the steps). Run it after a change to a native module or to R8's rules: the reader once failed in a release build only.
- `.maestro/release/smoke.yaml` smoke-tests an installed release build (onboarding, SMS reading, statement import, a payment screenshot shared from Android's Files app through the share drawer). Its header says how to build one locally, what to put on the device first, and to prebuild again without the profile afterwards. Never run `eas build` for this: a store profile raises the version and submits it.

Version management:

- `versionName` synced with `package.json` version via `app.config.ts`
- Android `versionCode` auto-increments in production builds
