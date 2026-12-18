# Rose Wallet — design handoff

Generated from the *Rose Wallet — expense tracker* design canvas. Round 2: answers `design-request/PROMPT.md`.

| Path | What |
|---|---|
| `DESIGN_SPEC.md` | rules, pace model, components (new ones in §4.2, 4.4, 4.6), all 73 screens with what they are built from and where each button goes, flows and Back behaviour (§6) |
| `WORDING_CHANGES.md` | every copy change from PROMPT.md §4 and the extra ones found on the way |
| `CLAUDE_CODE_PROMPT.md` | the prompt to paste into Claude Code for this round |
| `unistyles/` | Unistyles v3 files: `light`, `dark`, `extraDark` with one shape (now 60 colour tokens), product tokens, style recipes |
| `tokens/tokens.json` | the same tokens as data |
| `design-system/<light|dark|extraDark>/` | Theme, Atoms, Molecules, Organisms boards · `Token-map.png` compares all three |
| `screens/<light|dark|extraDark>/` | 73 screens at 412×892 dp (2×). 01–21 earlier screens (some updated), 22–73 new |
| `CLAUDE.md.snippet` | short rules for the repo's CLAUDE.md |

Target repo: Expo 54 · React Native 0.81 (New Architecture) · Unistyles 3.2.5 · lucide-react-native.
`theme.ts` and `expense-tokens.ts` type-check under `tsc --strict`. Elevation uses RN `boxShadow` strings.
