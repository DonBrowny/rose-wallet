# Rose Wallet — design spec for implementation

Offline, privacy-first Android expense tracker. React Native + Unistyles v3.
Source of truth: the design canvas *Rose Wallet — expense tracker* (claude.ai). Everything here was generated from it.
This version adds the screens from `design-request/PROMPT.md` (screens 22–73), the theme rename and the wording fixes.

---

## 1. Themes

Three themes, **one token shape** (`unistyles/theme.ts`). Screens read only token names, never hex values, so
`UnistylesRuntime.setTheme('light' | 'dark' | 'extraDark')` restyles the whole app.

| Theme | Identifier | Mode | Feel | Display font | Primary button |
|---|---|---|---|---|---|
| **Light** (default) | `light` | light | ivory ground, deep teal `#234e4b`, coral `#ec6745` for “pay attention” | Fraunces 500/600 | filled teal, ivory label |
| Dark | `dark` | dark | deep navy, bright blue `#1c6cff`, candy category tags, inset depth | Space Grotesk 500/600 | filled blue, white label |
| Extra dark | `extraDark` | dark | true black, near-black surfaces, brand blue `#494fdf`, flat | Inter Tight 500/600 | white pill, black label |

Renamed from the earlier working names. No other company’s name appears in theme names, comments, tokens or UI text.
The Settings › Appearance picker shows Light, Dark, Extra dark (screen 12).

Body text is Inter in every theme (Dark uses Inter 300 for body). Load fonts with `@expo-google-fonts/*`
(names are in `theme.fonts`). Amounts always use `fontVariant: ['tabular-nums']`.

Full values: `tokens/tokens.json`, `design-system/Token-map.png`, `design-system/<light|dark|extraDark>/Theme.png`.

**New tokens in this round** (all three themes): `actionDangerBg`, `actionDangerFg` — the solid destructive button.
White text on it: Light `#b42318` 6.6:1, Dark `#d92d20` 4.8:1, Extra dark `#d0303f` 5.0:1.
Use it only for the confirm action of a destructive dialog (Delete expense, Reset app, Undo import, Delete template).
The tinted `danger` button (danger fill + danger text) stays for in-page status actions.

**Contrast round (after device testing):** `lineSubtle`, `lineDefault`, `actionDisabledBg` changed in all themes and `lineStrong`
in Dark and Extra dark; new `sliderTrack`, `statePressedBg`, `skeleton`. Values, ratios and which part uses which token:
`design-request/RESPONSE-contrast.md`. Dividers = `lineSubtle`; card edges = `lineDefault`; slider track = `sliderTrack` (≥ 3:1);
icon button pressed = `statePressedBg`, selected = `actionPrimaryBg` + `actionPrimaryFg`; skeleton = `skeleton`.

## 2. Non-negotiable rules

1. **No hard-coded colours, fonts, radii or shadows** in components. If a value is missing, add a token to all three themes.
2. **Status colours mean one thing each:**
   - `positive` → under pace, done
   - `warning` → over pace, also “over daily”, and “pay attention” (wrong password state uses danger, see 31)
   - `danger` → over budget (budget is gone), errors, destructive actions
   - Category colours are decoration only and never use the warning/danger hues.
3. **One filled primary button per screen** (`action.primary`). Secondary = `action.secondary`. Ghost = text link in `brand.link`.
   The featured button (`action.featured`) is for one highlighted action per flow (Set a budget). In a destructive
   dialog the filled button is `action.danger` instead of `action.primary`.
4. **Contrast (WCAG AA):** all text ≥ 4.5:1 on its background in all three themes. `icon.subtle` is ≥ 3:1 and for icons only.
   Disabled controls are exempt.
5. Touch targets ≥ 44 dp.
6. Every expense row shows its **source** (SMS / typed / statement).
7. Sheets and dialogs sit on `overlay.scrim`. Design width 412 dp. Frames 412 × 892 dp.
8. **No tab bar.** Home is the hub: History and Settings in the Home header, everything else from there.
9. Android only. **The Android back button does exactly what the on-screen Back does** on every screen (see §6 for the import flow).

## 3. Pace model (home meter)

`unistyles/expense-tokens.ts` → `budget.paceState(spent, budget, day, daysInMonth)` returns one of:

| State | When | Pill | Arc end colour |
|---|---|---|---|
| `fresh` | day ≤ 3 | neutral, “Fresh month · N days to go” | `gaugeEnd` |
| `under` | below pace by > 2 % of budget | positive | `gaugeEnd` |
| `on` | within ±2 % | neutral, check icon | `gaugeEnd` |
| `ahead` | above pace by > 2 % | **warning** | `warning` |
| `over` | spent > budget | **danger**, amount text `danger.text`, red dot at arc end | `danger` (whole arc) |

Arc: radius 126, stroke 13, half circle, gradient `gaugeStart → gaugeMid → gaugeEnd(state)`, track `gaugeTrack`.
A hairline tick (`textPrimary`, 75 % opacity) marks the pace position (not shown in `fresh`). See 21 and 25.

## 4. Component inventory

Icon names are Phosphor (as drawn on the canvas); in this repo use the closest `lucide-react-native` icon.
Reference images: `design-system/<theme>/Atoms.png`, `Molecules.png`, `Organisms.png`. Everything added in this
round is in the section **“New for the added screens”** at the bottom of each board.

### 4.1 Atoms (existing)
Button (primary · secondary · ghost · featured · warning · danger · **destructive**) · IconButton · FAB · TextButton ·
Chip · ChipInput · CategoryTag · PacePill / StatusPill / Badge · TextField · Slider · Toggle · Segmented · CategoryTile ·
HeroTile · ProgressBar · ShareBar · SourceMark · StepDots · SectionLabel · MessageToken · KeypadKey · SwipeStamp · ChartBar · Scrim · Divider.
The old “Delete message copy” text button is gone (there is no per-message delete); the destructive TextButton example is now “Delete expense”.

### 4.2 Atoms (new)
| Atom | Notes |
|---|---|
| **Button `destructive`** | `actionDangerBg` / `actionDangerFg`; confirm action in destructive dialogs only |
| **SkeletonBlock** | `skeleton` rounded blocks; static (no shimmer), so nothing to stop for Reduce Motion |
| **IconButton states** | default · pressed `statePressedBg` · selected `actionPrimaryBg` + `actionPrimaryFg` · disabled · disabled+selected `actionDisabledBg` |
| **Slider** | 4 dp track `sliderTrack`, fill + thumb `brand`; disabled: track `lineDefault`, fill + thumb `actionDisabledFg` |
| **ThemeOption** | swatch (that theme’s screen, surface and accent) + name; selected = `surface.selected` + `brand.edge` + `elevation.selected` |
| **DangerRow** | settings row in `danger.text` / `danger.icon` (Reset app) |
| **StepIndicator** | 3 bars + “Step N of 3 · Name”; template builder only |
| **TwoWayChoice** | 2-option segmented radio (Same transaction / Different), 44 dp, selected = `surface.selected` + check |
| **ChecklistItem** | done = filled `positive` check; to do = dashed ring |
| **LetterAvatar** | first letter of a custom category, `font.display` 600, colour `cat-N` on `cat-N-tint`; sizes 20 / 26 / 30 / 34 / 46 |
| **NewChip / NewTile** | dashed `line.strong` border, `brand.link` “+ New”; always last in a category picker |
| **AddCategoryField** | “Another category” field + 44 dp **+** button; empty = secondary +, typing = primary + |

### 4.3 Molecules (existing)
ExpenseRow · CategoryTile card · Banner · BudgetGauge · DailyAllowanceStrip · SettingsRow · AppBar · BottomSheet · Toast ·
EmptyState · KeyValueList · MessageFormatCard · FeatureList · BudgetInput · ToggleRow · CategoryBreakdownRow · GroupHeader ·
MonthRow · InfoNote · SourceMessageCard (now ends “Kept encrypted on this phone”) · NeedsCategoryCard · ReviewListCard ·
FieldMappingRow · WordTokenPicker · SampleMessageCard · FileDropZone · FooterActionBar · StatSummary · ScanSummaryCard.
**ImportSummaryCard is replaced** by the Before-importing summary organism (§4.6).

### 4.4 Molecules (new)
| Molecule | Used on |
|---|---|
| **ThemePicker** (card: title + three ThemeOptions, `role=group`) | 12 |
| **SettingsGroup** (SectionLabel + SettingsRows in one card with hairlines) | 12, 22 |
| **StatePanel** (icon tile, title, text, one action) — error / empty | 28, 54 |
| **PermissionBanner** (SMS off: text + Allow SMS access + Not now) | 27 |
| **OverBudgetBanner** (danger fill, one action “Adjust”) | 25 |
| **EmptyMonthCard** (three ways to add) | 23 |
| **ConfirmDialog** (icon tile, title, text, Cancel + one destructive button) | 51, 53, 56, 61 |
| **Coachmark** (inverted tooltip: arrow, title, text, “1/2”, Skip, Next) | 63, 64 |
| **ChecklistTask** (ring / done check, title, progress, Start / Done) | 62 |
| **FileChip** (file icon, name, type · rows) | 29, 32, 33, 39 |
| **ProgressSteps** (done / now / to do; `role=status`, polite) | 29 |
| **ColumnCard** (name, samples, Detected tag, role button) — marked = solid `brand.edge` + filled role; not used = dashed + muted | 42–46 |
| **RoleOption** (icon, role, “Now on <column> · choosing it moves it here”, current check) | 43 |
| **QuestionCard** (date format; `warning.edge` because it blocks Next) | 45 |
| **RadioList** | 33, 45 |
| **DuplicateCard** (Statement ‖ In Rose with source mark + TwoWayChoice) | 35, 36 |
| **MerchantCard** (name + rename, merge suggestion, 4 quick categories, AddCategoryField) | 37 |
| **TemplateCard** / **BuiltInTemplateRow** | 49 |
| **PastImportCard** (template ·••• last4, file, period, result, Undo import) | 52 |
| **CategoryPicker** (grid of tiles, max-4 mode dims the rest) | 57, 60 |
| **SwitchRow** | 60 |
| **ChipInput with close match** (name, count/20, ✓; “Groceries already exists · Use Groceries”) | 67, 70 |
| **SearchOrCreate** (field + “Create ‘X’” first, then close matches) | 71 |
| **IconPicker / ColourPicker** | 73 |

### 4.5 Organisms (existing)
BudgetHero · ExpenseList · SwipeReviewStack · AmountEntry · MonthlyHistory · OnboardingStep · FormatMapper · CategoryBreakdown.
ImportPanel is replaced by the import flow screens (§6).

### 4.6 Organisms (new)
| Organism | Used on |
|---|---|
| **BudgetPromptHero** (spent this month + “Set a monthly budget” card with the featured button) | 24 |
| **OverBudgetHero** (gauge in `over` + strip “₹0 budget used up / today over budget”) | 25 |
| **HomeSkeleton** | 26 |
| **BeforeImportingSummary** (KeyValueList: File, Template, Account ••••, Period + counts New / Already in Rose / Possible duplicates) — replaces ImportSummaryCard; its counts block is reused on 38 | 20, 34 |
| **HeaderRowGrid** (fixed 40 dp row-number column, cells 92–150 dp, scrolls sideways, fade on the right; header-like rows dashed outline; chosen row solid outline + check) | 40, 41 |
| **ParsedPreview** (description, date, signed amount; money in `positive.text` with +) | 47, 48 |
| **GettingStartedCard** | 62, 64 |
| **RecategoriseSheet** (CategoryPicker + SwitchRow + Cancel / Move to X) | 60, 69–71 |
| **EditExpenseForm** (Merchant, Category select, Amount, SMS block: sender, time, text) | 59 |

## 5. Screens

Images: `screens/<light|dark|extraDark>/NN-<Screen>.png` (412×892 dp, 2×; 21 is 1220×1193).
01–21 are the earlier screens (some changed, marked ✎). 22–73 are new.

| # | Screen | Built from | Buttons and where they go |
|---|---|---|---|
| 01 ✎ | Onboarding — privacy | OnboardingStep, HeroTile, FeatureList | Set up → 02. Copy changed (§7) |
| 02 | Onboarding — budget | OnboardingStep, BudgetInput | Back → 01, Continue → 03 |
| 03 | Onboarding — categories | OnboardingStep, Chip (max 4), ChipInput | Back → 02, Start tracking → 04 |
| 04 | Home | AppBar(home), BudgetHero, Banner, CategoryTile strip, ExpenseList, FAB | History → 09, Settings → 12, budget → 06, All → 07, See all → 08, row → 10, FAB → 05 |
| 05 ✎ | Add expense sheet | BottomSheet | Type it in → 11, Scan messages → 13, Import a statement → 19 |
| 06 | Edit budget sheet | BottomSheet, BudgetInput, ToggleRow | Cancel / Save → back |
| 07 | Categories (spending) | CategoryBreakdown | Back → 04 |
| 08 | All expenses | ExpenseList | row → 10, FAB → 05 |
| 09 ✎ | History | MonthlyHistory, InfoNote | “held on this phone · Export as CSV” |
| 10 ✎ | Expense detail | AppBar, amount, KeyValueList, SourceMessageCard | bin → 61, Recategorise → 60, Edit → 59. “Kept encrypted on this phone”; no per-message delete |
| 11 | Add manually | AmountEntry | Save → 04 |
| 12 ✎ | Settings — SMS access on | AppBar, ThemePicker, SettingsGroups, InfoNote, DangerRow | see §6.1 |
| 13 | SMS review — cards | SwipeReviewStack | categories now end with + New (66) |
| 14 | SMS review — list | ReviewListCard | |
| 15 ✎ | SMS review — queue clear | EmptyState | “Nothing left to review.” Back to home → 04 |
| 16 | Message formats | ScanSummaryCard, MessageFormatCard | |
| 17 | Format detail — tag example | FormatMapper | |
| 18 ✎ | Format detail — derived | MessageToken, SampleMessageCard | “Message text stays encrypted on this phone.” |
| 19 ✎ | Import — start | FileDropZone (Choose file), TextButtons | see §6.2 |
| 20 ✎ | Import — before importing (to review) | BeforeImportingSummary | Cancel → 19, Review 2 → 35 |
| 21 | Hero states (reference) | BudgetHero ×4 | — |
| 22 | Settings — SMS access off | as 12 | SMS access row reads “Off” |
| 23 | Home — budget set, no expenses | BudgetHero (`fresh`, ₹0), EmptyMonthCard, FAB | Wait for SMS → 13, Type one in → 11, Import → 19 |
| 24 | Home — no budget | BudgetPromptHero, strip, ExpenseList | **Set a budget** (featured) → 06 |
| 25 | Home — over budget | OverBudgetHero, OverBudgetBanner, strip (Groceries tile danger edge) | Adjust → 06 |
| 26 | Home — loading | HomeSkeleton (`aria-busy`) | no FAB while loading |
| 27 | Home — SMS access off | PermissionBanner above the list; rows are typed/statement only | Allow SMS access → Android permission prompt (or app settings if “don’t ask again”), Not now → hides the banner |
| 28 | Home — something went wrong | StatePanel + error code | Try again → reload Home |
| 29–48 | Import flow and template builder | see §6.2 | |
| 49 | Statement templates | InfoNote, New template, TemplateCard ×n, BuiltInTemplateRow ×n | New / Edit / Edit a copy → 50, Delete → 51 |
| 50 | Statement templates — pick a statement | Choose file, Browse all files | Choose file → builder 40 (title “New template”; final button **Save** instead of Save and import) |
| 51 | Delete template | ConfirmDialog over 49 | Cancel / Delete → 49 |
| 52 | Past imports | PastImportCard ×n | Undo import → 53 |
| 53 | Undo import | ConfirmDialog over 52 | Cancel / Undo import → 52 |
| 54 | Past imports — none yet | StatePanel | Import a statement → 19 |
| 55 | About | brand tile, version, FeatureList card, privacy InfoNote | Back → 12 |
| 56 | Reset app | ConfirmDialog over 12 | Cancel → 12, Reset → wipes data → 01 |
| 57 | Home strip categories | CategoryPicker (exactly 4; others dimmed until one is removed), AddCategoryField | Cancel / Save → 72 |
| 58 | Expense detail — from SMS | as 10 (SUNRISE DAIRY ₹560) | bin → 61, Recategorise → 60, Edit → 59 |
| 59 | Edit expense | EditExpenseForm | **Save** only → 58. Category select → 60. No delete here (use the bin) |
| 60 | Recategorise | RecategoriseSheet | Cancel → 58, Move to Groceries → 58 |
| 61 | Delete expense | ConfirmDialog over 58: “Delete this expense of ₹560 from SUNRISE DAIRY?” | Cancel → 58, Delete → 04 |
| 62 | Home — getting started | GettingStartedCard under the strip | Start → 63, Skip tour → hides card for good |
| 63 | Tour 1/2 — message formats | Coachmark anchored to the first format card; scrim; anchor ringed | Next → 64, Skip → ends tour |
| 64 | Tour 2/2 — add an expense | Coachmark anchored to the FAB | Got it → 65, Skip → ends tour |
| 65 | Home — getting started done | GettingStartedCard “All done!” | Close → removes the card |
| 66–73 | Custom categories | see §6.4 | |

## 6. Flows

### 6.1 Settings (12, 22)
Groups, top to bottom: **Appearance** (Theme: Light / Dark / Extra dark) · **Spending** (Monthly budget → 06, Categories → 72) ·
**Messages** (Message formats → 16; SMS access) · **Statements** (Import a statement → 19, Statement templates → 49, Past imports → 52) ·
**Help** (Show onboarding again → 01, Show the tour again → 62, About → 55) · **Privacy** note · **Danger zone** (Reset app → 56).

SMS access row: **On** — “tap to manage in Android settings”; tap opens the app’s Android permission settings.
**Off** — “tap to allow. Typed expenses and imports still work”; tap shows the system SMS permission prompt, or the
app’s permission settings if the user chose “Don’t ask again”.

### 6.2 Statement import (19, 29–48, 20, 34–39)
One screen whose body changes by step. App bar “Import a statement” (from Statement templates: “New template”).

| Step | Screen | Primary | Back (and Android back) |
|---|---|---|---|
| Start | 19 | Choose file → Working. Links: Browse all files, Past imports → 52, Statement templates → 49 | where the user came from (Settings, Add-expense sheet, empty Home) |
| Working | 29 (Reading statement → Checking for duplicates → Importing) | Cancel | Reading / Checking: stops, back to Start, nothing added. Importing: ignored until done (seconds) |
| Password needed | 30, 31 (“That password is not correct.”) | Open (disabled until typed) | Cancel → Start |
| Can’t open this file | 32 | Choose another file | Start |
| Which statement is this? | 33 | Next → Before importing | Start |
| Builder 1 — header row | 40, 41 | Next (disabled until a row is chosen) | Start (same as Choose another file) |
| Builder 2 — columns | 42–46 | Next (disabled until the checklist is done) | Builder 1, marks kept |
| Role picker sheet | 43 | Done | closes the sheet, no change |
| Builder 3 — preview and name | 47, 48 | Save and import (Save when editing a template); disabled on 48 | Builder 2, marks kept |
| Before importing | 20 (Review N) / 34 (Import N) | Review → 35, or Import → merchants/done | Cancel → Start, nothing added |
| Already in Rose? | 35, 36 | “Confirm all and import” / “Import, adding N as new” | Before importing, choices kept |
| New merchants | 37 (after the import) | Done → 38 | same as Done; untouched merchants stay Uncategorised |
| Statement imported | 38 | See December 2026 → that month in 08; Done | Done: back to where the flow started |
| Import failed | 39 | Choose another file; Edit the template → 44 | Start |

**Template builder rules**
- Header row: rows that look like a header get a dashed outline; the chosen row a solid outline and a check. 44 dp rows.
  The row-number column stays fixed while the grid scrolls sideways.
- Columns: one card per column, role pre-filled from detection (tag “Detected”). Each role belongs to one column only;
  the role sheet shows which column has it and choosing it moves it. **Not used** is a choice. A marked card has a solid
  `brand.edge` border and a filled role button; a Not used card is dashed and muted.
- Checklist (sticky): **Date**, **Description**, **Money in and out** (done with Debit + Credit, or with one Amount column).
  Reference is optional and not in the checklist. The missing item is repeated above the buttons.
- “How are the dates written?” appears only when the samples fit more than one format (2–3 options with an example each).
- With one Amount column: “Credits end with” (e.g. `Cr.`) and “Debits end with (optional)” appear in that column’s card.
- Step 3 lists the first parsed rows; if the template can’t read the file it says why and Save is disabled (48).

### 6.3 Getting started and tour (62–65)
The checklist lives in a card on Home, under the daily strip, until both tasks are done or the user taps Skip tour.
Tasks: “Review 2 message formats” (progress “1/2 reviewed”, Start → 63) and “Add 2 expenses” (Start → 64).
Settings › Show the tour again brings the card back. The tour card is the Coachmark molecule; the anchor gets a 2 dp
`brand` ring over the scrim.

### 6.4 Custom categories (66–73) — new
- **+ New** is the last item in every category picker: SMS review chips (66), Recategorise grid (69), and on New merchants
  the **+** beside “Another category” (37).
- Naming: inline field, name only, max 20 characters, ✓ creates it. A case-insensitive close match is offered first
  (“Groceries already exists · Use Groceries”, 67).
- A new category gets a **letter avatar** (first letter) and the next free colour slot (cycles through the 10 slots; the
  letter tells repeats apart). It is picked for the current item straight away (68) and is **not** added to the Home strip.
- More than 12 categories: grids become **search-or-create** (71): “Create ‘X’” first, then close matches; before typing, recent ones.
- Settings › Categories (72): Home strip link (→ 57), “Yours” and “Built in” lists, + New (→ 73 empty).
- Edit category (73): name, icon (first option keeps the letter), colour (10 slots). Delete moves its expenses to Other;
  built-in categories can’t be deleted.

### 6.5 New app behaviour (not in the app today)
- **Recategorise — “Also use for all expenses from SUNRISE DAIRY”** (60), off by default: moves that merchant’s past
  expenses and files new ones under the chosen category.
- **Custom categories** with letter avatars, icon and colour choice, and Settings › Categories (66–73).
- **Delete template** confirmation (51) and **Past imports empty** state (54) — likely small additions.

## 7. Wording
All copy changes are listed in `WORDING_CHANGES.md`. Use “Rose” (never “Rosie”) and “message formats” (never “patterns”).

## 8. Definition of done
- Every screen matches its reference image in all three themes (switch theme in Settings › Appearance and compare).
- No hex/rgba literals outside `unistyles/theme.ts`.
- Pace states follow §3; over budget is always danger, over pace always warning.
- Android back matches on-screen Back everywhere (§6.2 for the import flow).
- TalkBack labels on all icon-only buttons (Back, History, Settings, Add expense, Delete expense, Rename, Add category, Create category).
