# Messages for screen flows

Sets of bank messages that `pnpm test:screens` sends to the emulator as real SMS before a flow with a `# sms: <set>`
line in its header (see "Messages a flow reads" in `CLAUDE.md`). `<set>.json` is a list of `{ "sender", "body" }`, sent
in that order. With `# sms: <set> while-open` they are sent while the flow runs, once it asks for them
(`.maestro/common/sms.js`), so they arrive with the app open.

**Made-up data only**: invented names, zeroed account, reference and phone numbers. The app reads only senders like
`AD-HDFCBK-S` (`src/utils/sms/is-transactional-sender.ts`). The messages stay in the emulator's inbox, and a later run
adds them again: a flow must work with more messages, and more formats, than its set has.

| Set                     | Messages                                                                                                                                                                                                                                                                     |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bank-messages.json`    | The layouts of HDFC, SBI and ICICI: four spends and one credit, and four the app must leave out (a friend, a declined payment, a bill due, an OTP)                                                                                                                           |
| `two-formats.json`      | Two payments and two card spends of a made-up bank, in layouts no bank uses, so a flow finds their two formats by "Rose Test" in the text                                                                                                                                    |
| `same-amount.json`      | Two card spends of the same amount, with no reference, so Rose asks whether the second is the first: "Already recorded?"                                                                                                                                                     |
| `same-merchant.json`    | Five card spends: two at a shop whose name looks like Swiggy, two at one like BigBasket, and one of the ₹312 that the `standard` seed has as typed                                                                                                                           |
| `sure-spends.json`      | Four payments of a made-up bank, for the `sure-spends` seed: a scan adds the wallet's ₹799 and the ₹140 at a merchant it knows, and asks about the other two. `<ACCOUNT>` becomes other digits each time, so an earlier run's messages are not possible duplicates           |
| `merchants.json`        | Four payments of the same made-up bank, for the `merchants` seed: what a scan does with them depends on what Settings › Merchants was told                                                                                                                                   |
| `more-spends.json`      | For the `review` seed: a wallet's five ₹799 from five accounts and its ₹512, and seven at a food place, of which one was reversed and two may be one payment. `<RUN>` becomes other letters each run, so a merchant is new in each                                           |
| `recorded-already.json` | Five payments, each of the amount of an expense in the `review` seed, two of them deleted and one deleted and typed again, and one payment told of in two messages with one reference number                                                                                 |
| `skipped-spends.json`   | Five payments at one merchant that is new in each run, two of them of one amount, and one at another                                                                                                                                                                         |
| `long-messages.json`    | Two payments whose text is longer than the screen at a large text size                                                                                                                                                                                                       |
| `review-list.json`      | Three payments in HDFC's layout of seven lines: at a new merchant, at a shop whose name looks like Swiggy, and at another new one                                                                                                                                            |
| `known-payment.json`    | For the `known-payment` seed, two payments with one reference: the ₹345 that is an expense already, which a scan links, and ₹346, which waits; and one that says that the ₹212 of another expense came back, which waits too. Earlier runs' messages are of the same payment |
