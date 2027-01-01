# How well Rose reads bank SMS

A count of what Rose's own functions make of 263 public bank messages of 24 banks, cards and wallets, in every test run (`pnpm test`). A change to the reading proves itself with these counts. Where the messages come from, and what was changed in them, is in `SOURCES.md`.

| File                     | What                                                                                                              |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `public-messages.json`   | The messages, each with its class and the values its library expects (`labelled-message.ts` has the shape)        |
| `count-reading.ts`       | Reads each message as the app does, and every count with its rule (`COUNT_RULES`)                                 |
| `limits.ts`              | The limit of each count: one list of constants                                                                    |
| `next-message.ts`        | The next message of a wording, with fixed values, for "reads the next of its wording"                             |
| `public-count.spec.ts`   | Prints the table, and fails when a count is worse than its limit, naming the messages by their ids                |
| `neighbours.spec.ts`     | A template on the other messages of its group (`neighbours.ts`): never a wrong amount, never another bank or kind |
| `personal-data.spec.ts`  | Fails when a test message holds a mobile number or an e-mail address                                              |
| `private-replay.spec.ts` | The same count over a labelled inbox outside the repository                                                       |

## What is read, and how

As the app calls them: `triageSms()` with no message format known, then `spendsIn()` (the review); `isTransactionCandidate()` and `SMSDataExtractor` (the first reading); `isCompletedSpend()` and `saysMoneyLeft()`; `referenceFromRow()` and `extractAccountHint()`. "After a scan for message formats" gives every draft of `draftPatterns()` to `triageSms()` as a format in use. "Reads that same message" builds a template with `buildTemplateFromLabels()` from the message tagged right, and reads that message back with it. "Drafted formats" are those of `draftPatterns()`, counted once each: how many with several messages read all of them right (the amount, and the merchant or none), and how many whose messages name two or more merchants have a place for one; "reads another amount" counts each message its format reads. "Reads the next of its wording" builds a template with `buildTemplateFromLabels()` from the message tagged right, and reads with it the message `nextMessage()` makes: other dates, references, balances, amount and merchant, in the same shape.

"After Scan SMS drafts formats" (#281) is the review with those drafts in use: how many merchants are right then, against the first reading, and whether an amount that was right changes. "Approve themselves" (#282) gives each drafted format of spends the Adds of its messages as they are labelled, to `approvesItself()`, and reads with each that approves itself the next message of its wordings. "Would say they can't read" (#283) gives `hasStoppedReading()` the next message of a drafted format's wording three times, with every draft in use: a false alarm.

"With a format from each other message in use" makes a format of every other message, rightly tagged, and gives the message to `findFormat()` as triage does (#276): whether an alike format reads it right, whether the one it picks does, and whether the most alike one alone did.
"With a format from each other message in use" makes a format of every other message, rightly tagged, and gives the message to `findFormat()` as triage does (#276): whether an alike format reads it right, whether the one it picks does, and whether the most alike one alone did. "With a format from each other message ignored" gives the same formats to `findFormat()` as ignored ones (#279), and counts the messages held back by one that is not the same and does not read them.

These are rates over wordings, not over a user's messages: each wording counts once, however common it is.

## When a count changes

The spec prints one table: each count, its total, its limit and the count for each bank.

- **Better**: the spec fails with `set LIMITS.<key> to <count>`. Change that number in `limits.ts` in the same pull request, and say in it which count moved and by how much.
- **Worse**: the spec fails and names the messages on the wrong side. The pull request says why, and the owner decides. Lowering a limit needs the owner's yes.
- **A new count**: add its rule to `COUNT_RULES` and its limit to `LIMITS` (the type makes both needed).
- **A new message**: public test messages of an MIT or similar library only, never of GPL or AGPL projects, and never one of a real inbox. Read it first, as `SOURCES.md` says, and set the limits it moves.

## No personal data

`personal-data.spec.ts` reads the public messages, Rose's own corpus (`src/services/sms-parsing/sms-extraction-corpus.spec.ts`) and every file in `.maestro/sms`. It fails on a mobile number (ten digits, the first 6 to 9, with or without +91, 91 or 0), also inside a UPI ID, and on an e-mail address. `example.com` is allowed, a UPI ID is no e-mail address, and there is no other exception. Use the short code `5676700` for a bank's line, and `@example.com` for an address. A bare `91` before ten digits counts as a prefix, so an invented 12-digit reference must not start with 916, 917, 918 or 919.

## The private replay

`private-replay.spec.ts` runs the same count over a labelled inbox. It is skipped unless the environment variable `ROSE_LABELLED_INBOX` names a folder that is there, as on CI.

```bash
ROSE_LABELLED_INBOX=/path/outside/the/repository pnpm test -- tools/sms-corpus/private-replay.spec.ts
```

- **A labelled inbox never enters the repository**, nor does anything made from it. The spec refuses a folder inside the repository, also through a link, a path typed in another case or a `messages.json` or `limits.json` that links into it, and a folder in any other git checkout (`.git` in it or above it).
- It prints counts only: no text, no sender, no merchant, no bank, no id, also when it fails.
- The folder holds `messages.json`: an array of labelled messages, the shape of `LabelledMessage` (`bank` may be left out, and is never printed). For example (made up):

  ```json
  [
    {
      "id": "1",
      "body": "Rs.432.10 spent on Quokka Bank Card XX4821 at ZORBLAX NOODLE HUT on 12-03-26.",
      "class": "out",
      "amount": 432.1,
      "merchant": "ZORBLAX NOODLE HUT",
      "reference": null,
      "account": "XX4821"
    }
  ]
  ```

  `class` is `out` (a finished payment), `in` (money in, a card bill paid included), `second` (a second report of money already told) or `none` (no money moved). A value left out is not stated, and `null` says the message has none. `currency` is `INR` when left out.

- An optional `limits.json` beside it sets limits for some counts, by their keys in `COUNT_RULES`, for example `{ "paymentsShown": 120 }`. A count worse than one fails the run.

Whoever builds this tool uses made-up messages and never opens a real inbox. The owner labels and runs their own.
