# src/ui — the components

Every component of the app, built from the design handoff for the Light, Dark and Extra dark themes.

## Folders and files

```
src/ui/
  atoms/        Button, Chip, TextField, Text, Icon, Surface, Divider, Scrim…
  molecules/    built from atoms (ExpenseRow, AppBar, Toast…)
  organisms/    larger pieces built from molecules and atoms: sheets, dialogs, and the view of
                each screen (`home-view`), which takes everything as props
  style-rules.spec.ts
  talkback.spec.tsx
```

One folder per component, named in lowercase with dashes. Four files, all with the folder's name:

| File               | Holds                                                                                            |
| ------------------ | ------------------------------------------------------------------------------------------------ |
| `name.tsx`         | The component. A `function` component with an exported `NameProps` interface.                    |
| `name.styles.ts`   | `StyleSheet.create((theme) => …)` and the component's literal types (`TextTone`, `SurfaceTone`). |
| `name.spec.tsx`    | Tests. Render the stories with `composeStories` and test the props.                              |
| `name.stories.tsx` | Stories for the gallery, one for every variant and state.                                        |

Import a component by its full path: `import { Text } from '@/ui/atoms/text/text'`. There is no barrel file.

## Stories

- Title: the board and the component, `Atoms/Text`, `Molecules/ExpenseRow`.
- A `Playground` story with `args` and `argTypes`, so every prop can be changed in the controls panel.
- One story per variant or state (`Tones`, `Sizes`, `Disabled`, `Pressed`…). A story that shows many
  variants at once uses `StoryScroll`, `StorySection` and `StoryRow` from `@/gallery/story-layout`.
- Show states that need a touch (pressed, focused) side by side in a story, so they can be compared
  with the board without pressing.
- The theme bar above each story switches themes. Check every story in all three.
- `talkback.spec.tsx` renders every story and checks what TalkBack reads: everything it stops on has a label,
  what can be tapped has a role, and a radio, checkbox or switch says whether it is on.
- `text-contrast/` renders every story in each theme and checks the contrast of its text. Text under 4.5:1 fails, and
  the few exceptions are listed in `check-stories.tsx`, each with its reason.
- A theme change in the app does not mount the screens again, as the gallery does. Styles, `Icon` and `withUnistyles`
  follow it. A value computed from the theme anywhere else (a constant, a `useMemo`) does not.
- A story's own layout styles go in a `storyStyles` stylesheet at the bottom of the story file. The
  style rules apply to it too.
- Specs render every story at least once: `const { Playground, Tones } = composeStories(stories)`.

## Style rules

`style-rules.spec.ts` checks these on every file in `src` except specs and the three theme files, which hold the
values. It runs in CI with the other tests, and it tests its own rules against planted lines. Comment lines are not
checked. The few exceptions are in the spec, each with its reason; the colour rules have none.

1. **Styles read the theme inside `StyleSheet.create`.** Never `useUnistyles()` to build a style.
   Icon is the one component that reads the theme in render, because a Lucide icon takes its colour as a prop.
   A file may import `useUnistyles` only when it is listed in `USE_UNISTYLES_ALLOWED` in the spec, with
   the reason; a value that a prop takes usually belongs in `withUnistyles` instead (see Text inputs).
2. **No colour, font family, font weight, radius or shadow value.** No hex, `rgb()` or named colour, and no
   string that names a font (`'Inter_500Medium'`, `'Space Grotesk'`, `'monospace'`). Colours come from `theme.colors`
   (and `theme.categories`), fonts from `Text`, radii from `theme.radius`. If a value is missing, add a
   token to all three theme files (`src/theme/light.ts`, `dark.ts`, `extra-dark.ts`).
3. **Layout numbers are allowed**: padding, gap, height, width from the markup in `design-handoff/html`.
   Use `theme.spacing` when a number is on the spacing scale (4, 8, 12, 16, 20, 24, 32).
4. **States are arguments of a style function**, typed with literal unions:

   ```ts
   export type ButtonKind = 'primary' | 'secondary' | 'ghost'

   export const styles = StyleSheet.create((theme) => ({
     container: (kind: ButtonKind, pressed: boolean, disabled: boolean) => ({ … }),
   }))
   ```

   Not Unistyles `variants`: the Jest mock of Unistyles drops them, so a spec could not see the result.

5. **Only Text sets `fontFamily`, `fontSize`, `lineHeight` or `fontWeight`.** Every string is drawn with
   `Text`. A label inside a button is `<Text variant='body' weight='medium' style={styles.label(kind)}>`,
   where `styles.label` sets only the colour (see Text below).
6. **Font sizes are tokens of the type scale.** Round the size the markup draws to the nearest token. Do
   not add half sizes.
7. **Where the board and the screens disagree, build what the screens show** (`design-handoff/html/screens`)
   and write the difference on the ticket.

A spec reads expected values from the theme, not from literals: `expect(style.color).toBe(light.colors.textPrimary)`.
The Jest setup registers the themes, and the first (light) is active.

## Text

```tsx
<Text variant='headingMd'>What can you spend this month?</Text>
<Text variant='caption' tone='muted' paragraph>Messages are read on this phone…</Text>
<Text variant='amountXl'>₹38,420</Text>
<Text variant='body' weight='medium' tabular>₹480</Text>
```

- `variant`: a token of the type scale in `src/theme/scales.ts` (`amountXl`, `amountLg`, `headingXl`,
  `headingLg`, `headingMd`, `letter`, `headingSm`, `titleLg`, `title`, `body`, `caption`, `meta`, `label`, `mono`, `keypad`). Default `body`.
- `weight`: `regular` (the theme's body weight: 300 in Dark, 400 elsewhere), `medium` (500), `semibold` (600).
  Defaults to the token's own weight. The display fonts have no regular, so display text is at least 500.
- `tone`: `primary` (default), `secondary`, `muted`, `subtle`, `brand` (`brandLink`), `positive`,
  `warning`, `danger` (the `*Text` status colours). Tones are for text on a screen or a card. A component
  that draws text in a colour of its own (a button label in `actionPrimaryFg`, a chip in
  `brandOnSelected`) passes `style` from its own stylesheet with only `color` in it: the caller's style
  comes last and wins.
- `tabular`: same-width digits. On by default for `amountXl` and `amountLg`; pass it for any other amount.
  Fraunces (Light display) has no tabular digits; this is accepted (#88).
- `paragraph`: for text over several lines. The line height becomes `paragraphLineHeight` (1.55, in
  `scales.ts`) times the font size. The scale's own line heights are for single lines.
- `align`: `left`, `center`, `right`.
- Other props go to React Native's `Text` (`numberOfLines`, `onPress`, `accessibilityRole`…).

**Display text and clipping.** Android cuts text at the edge of its line box, and the display tokens
draw commas, descenders and Å outside it. Text gives display text `paddingVertical: 8` and
`marginVertical: -8`, so nothing clips and nothing moves. Do not add this anywhere else, and do not
make line heights taller. Android ignores `pointerEvents` on a `Text`, so display text that is not
pressable sits in a frame `View` with `pointerEvents='none'`: its padding does not take a neighbour's
taps. Because of that frame, `flex` and `alignSelf` in a display Text's `style` do not reach its parent:
lay it out from a wrapping `View`. Margins work.

**Text that may not fit.** To show something else when a text is too long, put a copy of it in a `WidthRuler`, which
measures how wide it wants to be before the first frame is drawn, and compare that with the measured room (`fitsIn`, `needsShort`).
Neither width may depend on what is then shown, or the two take turns for ever: in `CategoryCard` the whole amount keeps
its place, unseen, while the short one shows.

**Nesting.** A `Text` inside a `Text` is a span: it takes its own variant, weight and tone, with no
padding or frame. Nest only `Text` from `src/ui`, not React Native's.

**Text inputs.** A `TextInput` is not a `Text`. It takes its font from Text's own stylesheet,
`styles.text(variant, weight, tone, paragraph, tabular)` in `text.styles.ts`, followed by its own style
(see TextField). Colours a component takes as props (placeholder, cursor) come from
`withUnistyles(Component, (theme) => props)`, with the mapping in the styles file.
Use `TextField`, `ChipInput`, or `ThemedTextInput` / `ThemedSheetTextInput` from TextField, not React Native's
`TextInput`: they close the keyboard and end its session when the input is removed, and when another screen opens over
it (the field then loses the focus, and keeps its text). Without that, Android's Back can be lost on the screen the user
sees (`KeyboardSessionEnd` in `atoms/text-field/keyboard-session.tsx`, mounted at the app root), and the keyboard can stay
open with no field to type into (`blur-now.ts`). `style-rules.spec.ts` checks that no other input is used, and
`keyboard-closes.spec.tsx` has the places that take a field away while the user can be typing in it: add a new one there.
Two limits:

- Do not remove a field from its own `onBlur`. When the user taps another field, the view that ends the session could
  take the focus from it.
- A field in a BottomSheet is drawn at the app root, so it does not know that a screen opened. Close the sheet before
  you open a screen, as Home does: that removes the field.

## Icon

```tsx
import { Plus } from 'lucide-react-native'

<Icon icon={Plus} />                                   // textPrimary, 20 dp
<Icon icon={ChevronRight} color='iconSubtle' size={16} />
<Icon icon={Utensils} color={(theme) => categoryColors(theme, 'food').icon} />
<Icon icon={Plus} accessibilityLabel='Add expense' />  // only when no text says it
```

- `icon`: a Lucide component. The designs draw Phosphor icons; use the closest Lucide icon.
- `color`: a key of `theme.colors`, or a function of the theme for other colours. Default `textPrimary`.
- `size`: dp, default 20. `strokeWidth`: default 1.5, the weight of the drawn icons.
- An icon is hidden from TalkBack unless it has a label. An icon-only button labels the button, not the icon.

Never call `useUnistyles()` in a component only to colour an icon: use `Icon`.

## Surface

```tsx
<Surface style={styles.card}>…</Surface>
<Surface tone='selected'>…</Surface>
<Surface tone='inset' dashed>…</Surface>
```

A card: `surface1`, a 1 px `lineDefault` border, `radius.md`, children clipped to the corners.

- `tone`: `default`, `inset` (`surfaceInset`), `selected` (`surfaceSelected`, `brandEdge` border),
  `warning` (`warningFill`, `warningEdge`), `danger` (`dangerFill`, `dangerEdge`).
- `dashed`: a dashed `lineStrong` edge, in any tone: a place to add or drop something.
- `radius`: `md` (default) or `lg`.
- Padding and gap come from `style`. Other props go to `View`.

The screens draw a card's edge as a border. The theme's `elevation.card` draws a 1 px ring as well, so a
Surface uses the border only. A pressable card puts a `Pressable` around the Surface, or inside it.

## Category colours

A category's colours come from its slot in `theme.categories`: `slotColors(theme, slot)` in
`@/theme/expense-tokens` (`categoryColors(theme, key)` for a default category). Components that draw a
category take its slot (or its look), not its key, so a category the user made works too:

```tsx
<CategoryTile look={categoryLook(category)} />              // a categories row: icon, letter or neutral
<CategoryTile look={expenseCategoryLook(expense)} />        // an expense's category; Uncategorized when none
<CategoryTile look={tokenLook(CATEGORIES.food)} />          // one of the design's ten
<ProgressBar value={0.49} height={2} slot={CATEGORIES.food.slot} />
<ShareBar parts={[{ slot: 7, value: 9000 }, { slot: 1, value: 6340 }]} />
```

`size` is 36 (the default, 17 dp icon) everywhere a category shows in a list, picker, sheet or row, Home's Recent
list included. 46 (22 dp icon) is the large tile: the one tile at the top of a detail screen (10, 58, 60, 61,
69-71, 73) and the SMS review card (13). Both take the `radius.tile` corner. Where a screen draws 34 or 38 dp in a
row, list or sheet, draw 36; where it draws 42 or 46 at the top of a screen, draw 46; where it draws `r-md`, draw
`radius.tile` (design-request DESIGN-TODO item 13).

A `CategoryLook` (`@/utils/category/category-look`) is one of three kinds:

- `icon`: an icon on its slot. `categories.icon` stores a key of `CATEGORY_ICONS`
  (`@/utils/category/category-icons`), never a Lucide name: add keys there, never rename one.
- `letter`: a category with no icon (or a key the app does not know) shows its first letter, in capitals, in
  the display font at 600 (`letter`, 16, in the 36 dp tile; `headingSm`, 20, in the 46).
- `neutral`: Other (`OTHER_LOOK`, `Shapes`) and an expense with no category (`UNCATEGORIZED_LOOK`,
  `CircleDashed`): an outline tile, no fill, a 1 dp `categoryNeutral.border` and a `categoryNeutral.icon` icon.
  Never a slot, never a letter. A filled neutral tile would look like Rent & home, which is grey.

A new category gets its icon and slot from `lookForNewCategory` (`@/utils/category/next-color-slot`): a known
name (the design's ten, and the names onboarding used to suggest) takes its icon and its own slot if free;
otherwise the slot fewest categories use, lowest first. The repositories do this when they insert; insert a
category only through them.

In a `ShareBar` part or a `ProgressBar`, `slot: null` is the neutral look (`lookSlot(look)` gives it): drawn in
`categoryNeutral.border`, because `categoryNeutral.icon` is almost the grey of Rent & home.

A bar, tile or mark that only repeats what text beside it says is hidden from TalkBack. Give it an
`accessibilityLabel` when nothing else says it.

## Divider and Scrim

- `<Divider />`: a 1 px `lineSubtle` rule that stretches across its parent. `orientation='vertical'`
  between the cells of a strip. Hidden from TalkBack.
- `<Scrim onPress={close} />`: `overlay.scrim` over its whole parent, behind a sheet or dialog. It takes
  every touch. With `onPress` it is a button labelled "Close" (change it with `accessibilityLabel`).
  `hiddenFromTalkBack` keeps the tap but hides it from TalkBack, for a layer with its own way out
  (ModalLayer: a dialog has Cancel and Back).
- `<Spinner size='m' | 'l' />`: a ring that turns while something runs, still with Reduce Motion. TalkBack skips it: say in
  words what runs. For a save that takes a while, `<SavingOverlay title='Saving your expense…' />` (a molecule) lies over the
  form with one: render it last in a view that fills the screen, and hide the form from TalkBack meanwhile.

## Drawings (SVG)

A drawing made with `react-native-svg` takes its colours as props (`stroke`, `fill`, `stopColor`). Put the
drawing in a component that takes the colours as one prop, and wrap it once with
`withUnistyles(Drawing, colorProps)`, where `colorProps(theme)` sits in the styles file. The colours then
follow the theme, and the Jest mock passes the Light values, so a spec can check them. Do not wrap a `Stop`:
a gradient reads its stops' props without rendering them. Strings over a drawing are `Text` in a `View`
placed on top, not SVG `text`. See `organisms/budget-gauge`.

## Sheets, dialogs and screen bars

- **BottomSheet** is built on `@gorhom/bottom-sheet` (`BottomSheetModal`). It slides up, closes on a
  swipe down, a scrim tap and the Android back button, and stays above the keyboard. A `TextField`
  inside it types into the sheet's own input (`BottomSheetTextInput`), which is what moves the sheet.
  `scrollable` lets a tall body scroll, and `pinActions` then keeps the buttons at the foot, above the keyboard too
  (ScreenshotSheet). `titleIcon` draws the title as a line of text after an icon. A title that changes while the sheet is
  open takes TalkBack's focus, so what the sheet says now is heard first. It needs `SheetHost` (the library's `BottomSheetModalProvider`
  with a `BehindSheets` inside) at the app root, or Storybook's provider in the gallery. A sheet is
  drawn in the provider, not in a window of its own, so while one is open `BehindSheets` hides the
  screens from TalkBack; the BottomSheet stories wrap themselves in one. When the sheet is up,
  TalkBack's focus moves to its label (or its title without one), because nothing else moves it off
  the hidden button that opened the sheet. The sheet's scrim is hidden from TalkBack, as a dialog's
  is (`hiddenFromTalkBack`): it still closes the sheet on a tap, and a TalkBack user closes it with
  Back or Cancel. Shown to TalkBack, the full-screen scrim came before the label and sometimes took
  the focus when the sheet opened, and got it back after a dialog over the sheet closed. Mount `ToastHost` outside
  `SheetHost`, or TalkBack cannot reach a toast shown over an open sheet. Specs use the library's Jest
  mock, extended in `jest-setup.js`.
- **Dialogs** (`ConfirmDialog`) sit on `ModalLayer`: a `Modal` over the whole screen with the `Scrim`. A scrim tap and
  the Android back button both call `onClose`; neither confirms anything. A text that does not fit scrolls, and the
  buttons stay on the screen. Stories draw `ConfirmCard`, the dialog without its layer. The caller owns `visible`. The layer's
  scrim is hidden from TalkBack (`hiddenFromTalkBack`), so TalkBack starts on the dialog's title, not on the scrim;
  a TalkBack user closes the dialog with Cancel or Back.
- **Toasts**: `showToast({ message, action })` with one `ToastHost` mounted over the screen. One at a
  time, 4 s (8 s with an action), inverted. `useToastInset()` is how far the FAB moves up meanwhile.
  TalkBack reads it, unless the screen says its words together with something else (`isSpokenElsewhere`).
  A toast sits 16 above the footer of the screen or sheet the user sees, also when that screen opened after the toast.
  FooterActionBar and BottomSheet (its buttons, or the whole of a sheet of options) see to that. A footer drawn another
  way passes `useToastFooter()` to its `onLayout`, as New expense and OnboardingPage do. While the keyboard is up it
  covers the toast. Buttons at the end of scrolling content are not a footer: put a `ToastRoom` after them, last in the
  content, so they can be scrolled clear of a toast.
- **Safe areas.** Sheets and modals draw edge to edge, so a part at the foot of the screen pads itself
  by the bottom inset in its stylesheet: `StyleSheet.create((theme, rt) => ({ … rt.insets.bottom … }))`.
  BottomSheet and FooterActionBar do (BottomSheet drops it while the keyboard is up); AppBar pads
  `rt.insets.top` with `safeTop`.
- **Buttons at the foot** of a sheet, a dialog or a screen are an `ActionPair`: Cancel (secondary) on
  the left, the action on the right. Each button starts at its label's width and the two share the
  rest of the row equally (user decision, 2026-12-18), so a long label on either side ("Choose another
  file", "See December 2026") gets the room it needs. Labels stay on one line: when the two together
  are wider than the row, both end in "…". At 360 dp and font scale 1.0 a sheet or footer row has
  242 dp for both labels together (a dialog row 194 dp), after the buttons' padding and the gap.
- **AppBar as a header**: `<Stack screenOptions={{ header: (props) => <AppBarHeader {...props} /> }} />`.
- **ConfirmDialog** asks before an action that cannot be taken back. Pass `destructive` when the action
  destroys something: the confirm button becomes the solid `destructive` Button. Label the confirm
  button with a verb ("Skip tour", not "OK"). Only the confirm button calls `onConfirm`.
- **Tour tips**: `CoachmarkLayer` dims a screen round one element, rings it and points a `Coachmark` at it (63, 64).
  It lies in the screen, not in a Modal: render it last in a view that fills the screen, give it a ref to the element
  (`Fab` and `MessageFormatCard` take one), and hide what is before it from TalkBack
  (`importantForAccessibility='no-hide-descendants'`). The tip goes under the element when it fits there, or else on the
  side with more room, and is never higher than that room, so it cannot cover the element. A list places its rows after the view has rendered: call the layer's
  `measure()` from `onCommitLayoutEffect`.
- **Loading.** `SkeletonBlock`s go in a `SkeletonGroup` with a label ("Loading your month"): TalkBack
  skips the blocks and announces the label once.
