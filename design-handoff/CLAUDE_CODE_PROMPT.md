# Prompt for Claude Code — design round 2

Read `design-handoff/README.md`, then `design-handoff/DESIGN_SPEC.md` (§1, §2, §4.2/4.4/4.6, §5 rows 22–73, §6) and
`design-handoff/WORDING_CHANGES.md`. Reference images are in `design-handoff/screens/<light|dark|extraDark>/`.
This answers `design-request/PROMPT.md`.

Do it in this order, and keep `pnpm type-check`, `pnpm lint` and `pnpm test` green after each step:

1. **Theme rename.** In the theme files use the identifiers `light` (default), `dark`, `extraDark` and the names
   Light / Dark / Extra dark (see `design-handoff/unistyles/theme.ts`). Add `actionDangerBg` / `actionDangerFg` to all
   three themes and the `destructive` button variant (`unistyles/styles.ts`). Persist the user's theme choice and
   apply it with `UnistylesRuntime.setTheme` from Settings › Appearance.
2. **Copy.** Apply every row of `WORDING_CHANGES.md`, including “Rosie” → “Rose” and “patterns” → “message formats”.
3. **New atoms and molecules** (§4.2, §4.4): SkeletonBlock, ThemeOption/ThemePicker, SettingsGroup, StatePanel,
   ConfirmDialog, Coachmark, ColumnCard, RoleOption, DuplicateCard, MerchantCard with AddCategoryField, LetterAvatar,
   NewChip/NewTile, SearchOrCreate. Use lucide icons for the Phosphor names in the images.
4. **Settings** (12, 22) with the groups in §6.1, then About (55), Reset (56), Home strip categories (57).
5. **Home states** (23–28): no expenses, no budget (featured Set a budget), over budget, loading, SMS off, error.
6. **Import flow** (19, 20, 29–39) and **template builder** (40–48) as one screen whose body changes by step.
   Implement Back exactly as the table in §6.2, and make the Android back button do the same (BackHandler).
7. **Statement templates** (49–51) and **Past imports** (52–54).
8. **Expense edit / delete / recategorise** (58–61). Edit has Save only; delete is the bin on Expense detail.
9. **Getting started card and tour** (62–65). No tab bar anywhere.
10. **Custom categories** (66–73) and the Recategorise switch (60) are **new app behaviour** (§6.5). Ask me before
    changing the database schema for them.

Rules: no hex literals outside the theme file; one filled primary per screen; text ≥ 4.5:1; touch targets ≥ 44 dp;
status colours keep their meaning (§2). Compare each screen with its image in all three themes before moving on.
