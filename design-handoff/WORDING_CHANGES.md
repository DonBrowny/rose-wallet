# Wording changes

## Asked for in PROMPT.md §4.1 — statements are Excel or CSV
| Screen | Before | After |
|---|---|---|
| 19 Import | Choose a PDF or CSV | Choose an Excel or CSV file |
| 20 Import result | HDFC-Aug-2026.pdf | HDFC-savings-Dec-2026.xlsx (screen redesigned as “Before importing”) |
| 12 Settings | Backfill from a PDF or CSV | Add expenses from an Excel or CSV statement |

## Asked for in PROMPT.md §4.2 — privacy
| Screen | Before | After |
|---|---|---|
| 01 Onboarding | Messages are parsed on-device and the parsed text is discarded. | Messages are read on this phone. Their text is stored encrypted and never leaves it. |
| 01 Onboarding | Your ledger lives in one encrypted file you can export or delete at any moment. | Everything is stored on this phone. Export it as a CSV file or delete it at any moment. |
| 01 Onboarding (list) | One local file — yours to export or wipe | Stored only on this phone — yours to export or wipe |
| 15 SMS queue clear | Message copies discarded. | Nothing left to review. |
| 10 Expense detail | Kept on-device only until you confirm · Delete message copy | Kept encrypted on this phone (the delete action is removed) |
| 09 History | Six months of history, held in one file on this phone. Export as CSV | Six months of history, held on this phone. Export as CSV |
| 01, 12 | “no network permission” / “No internet permission requested” | kept |

## Found on the way (same problems, other places)
| Where | Before | After |
|---|---|---|
| 05 Add expense sheet, Import row | PDF or CSV, parsed on this device | Excel or CSV, read on this phone |
| 18 Format detail — derived | Message text is discarded once the format is confirmed. | Message text stays encrypted on this phone. |
| 12 Settings privacy note | Rose Wallet has no account, no server and no network permission. Nothing you see here can leave the phone. | …no internet permission. Message text is stored encrypted, and nothing you see here can leave the phone. |
| Molecules board (all themes) | Delete message copy | Kept encrypted on this phone |
| Atoms board, text button example | Delete message copy | Delete expense |

## To change in the app's own strings (seen in the screenshots)
| Where | Now in the app | Use |
|---|---|---|
| Settings row, tour card | Teach **Rosie** how to … | Teach **Rose** how to … |
| Settings, tour card, reset dialog | patterns, SMS Patterns, Settings > Patterns | message formats, Message formats, Settings › Message formats |
| Reset dialog | This will delete all your data including transactions, patterns, categories, and settings. This action cannot be undone. | This deletes all your data on this phone: transactions, message formats, categories and settings. It can’t be undone. |
| Getting started | Review 2 patterns | Review 2 message formats |
| Delete expense | Are you sure you want to delete this expense of ₹560 from SUNRISE DAIRY? | Delete this expense of ₹560 from SUNRISE DAIRY? It comes off your totals straight away. |
| Theme names | the earlier working names | Light · Dark · Extra dark (identifiers `light`, `dark`, `extraDark`) |
