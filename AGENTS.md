# AGENTS.md

For an agent that picks up a ticket in this repository. `CLAUDE.md` holds the project facts: commands, architecture, the design system, the three test jobs and the device setup. This file holds how a ticket gets worked. Where the two overlap, `CLAUDE.md` is the source for facts and this file for process.

## Working a ticket

1. **Read** the issue, its decisions and its "Depends on" tickets. The decisions of the redesign, which still hold, are on #100. A decision already written there is settled: build it.
2. **Settle the design first.** List every place where the screens, the boards and the ticket disagree, or a value is missing. Decide the cases the rules below cover; send the rest as one written question (see "Design questions"). Then start building, with every design question answered.
3. **Branch in a worktree** from `origin/main`: `git worktree add ../rose-wallet-<ticket> -b <feature|fix|chore>/<slug> origin/main`, then `pnpm install` there. Other agents may be using the main checkout and other worktrees at the same time, so work only in your own.
4. **Build** the screen as a view that takes everything as props (data, `now`, callbacks) plus a thin screen that loads the data and passes it in. The view gets a story for every state the ticket names. Take sizes and token names from `design-handoff/html`, and looks from the PNGs.
5. **Test** in the three layers below until every check is green and every acceptance criterion has a test that covers it.
6. **Report** the results (see "Reporting"). Push and open a pull request only when the user asks for it.

## Testing layers

| Layer                             | Covers                                                                          | Date                         |
| --------------------------------- | ------------------------------------------------------------------------------- | ---------------------------- |
| Jest                              | Logic, queries, migrations, the view in each state                              | Injected (`now`, `day`)      |
| Stories + Maestro visual          | Every visual state, including day-specific ones (fresh month, last day)         | Fixed in the story           |
| Real screen + Maestro screen test | Wiring: the database reaches the screen; taps open the right sheets and screens | Today, matched with patterns |

- **Pixel comparison runs on stories only.** A real screen gets a Maestro screen test, with anything date-dependent matched by a pattern (`assertVisible: '.*(under|ahead of) pace|On pace.*'`).
- **Device work goes through Jest and Maestro only.** Write each flow from the testIDs in the code. When a check cannot be expressed in Jest or Maestro, say so in the report.
- **Start real-screen flows and database checks from a seed** (`# seed: <name>` in the flow's header, `pnpm device:data check <check>` for data; see "Seed data" in `CLAUDE.md`). A ticket that changes the schema or adds a screen state adds the seed or check it needs.
- **One emulator per agent.** An AVD can't run twice. If the Pixel_9 is taken, use the Pixel_4a with Metro on your own port (`--port`). Set the 4a to font scale 1.0 first (`adb -s <serial> shell settings put system font_scale 1.0`), because flows are written for the reference emulator. Leave other agents' emulators and Metro running.
- **Baselines change on purpose.** After an intended visual change, record again (`pnpm test:visual:update <flow>`), commit the new baselines with the change, and list them in the report: the user reviews them in the pull request.
- Before reporting, run `pnpm type-check`, `pnpm lint`, `pnpm format:check`, the full `pnpm test`, and the Maestro screen and visual flows of everything the change touches.
- **Which Maestro flows, and how** (a full pass takes hours; "Three test jobs" in `CLAUDE.md` has the details):
  1. `pnpm test:screens --changed --list` and `pnpm test:visual --changed --list` say which flows the change touches, and why. They need no device.
  2. Run them with the same commands without `--list`: **one command for all flows of a job, never a loop over single flows**. Each command starts Maestro again, and each screen flow alone loads its seed again. For flows you choose yourself, give one list: `pnpm test:visual home-view,toast`.
  3. After a failure, fix it and run only what failed: the runner ends with the command for that. Then run step 2 again only if the fix touches more flows.
  4. A full pass (no names, no `--changed`) is for a release. `--changed` picks every flow by itself when a change reaches all of them.

## Design questions

- **The screens win** over the boards, `design-handoff/unistyles/` and the ticket's wording. Build what the screens draw, and note the difference in the pull request.
- **A missing colour, token or size is the design agent's call.** Write the question to `design-request/REQUEST-<topic>.md`: what the screens draw, what you measured (contrast ratios, sizes), and the options. Add it to `design-request/DESIGN-TODO.md`. Build with existing tokens and leave the value to the answer.
- **When an answer arrives** (`design-request/RESPONSE-<topic>.md`), apply it exactly and mark its DESIGN-TODO items as built in the app.

## Fixing and reporting

- **Fix what you find** in the ticket's own branch: bugs, contrast, TalkBack, layout at 360 dp. Only token values and unsettled design choices go back as questions.
- **Close loose ends before reporting.** Sort each leftover:
  - **Do it now:** a skipped check or an untested path.
  - **Route it:** a design question goes to `DESIGN-TODO.md`.
  - **Ask the user:** a product or scope decision, or an outward-facing step.

  Only the last group reaches the user, as one question. Choices you made yourself (a token where no screen draws one, a story tweak) go in the pull request's notes.

- **The report:**
  - the commits and what each does;
  - the check results, as counts and PASS/FAIL;
  - the decisions you applied;
  - the user decisions still needed.

## Pull requests

- Title: what changes for the user, in one line. Body starting `Closes #<n>.`
- Body sections:
  - **What this changes:** a table of part, change and commits.
  - **Decisions:** who decided each one, and when.
  - **Screenshots:** each reference image beside the result.
  - **Checks**
  - **Not done here:** only what belongs to another ticket.
- **Screenshots:** make each composite with a script, the design crop on the left and the story on the right at the same dp, one per theme. Save them to `design-request/pr-<ticket>/`. GitHub hosts no images from the command line, so put them in a secret gist and link them:
  1. `gh gist create` with a README;
  2. clone it over HTTPS with `git -c credential.helper='!gh auth git-credential'`;
  3. add the PNGs and push;
  4. link them as `https://gist.githubusercontent.com/<user>/<gist>/raw/<commit>/<file>.png`.
- The design PNGs stay out of the repository. The composites reach GitHub only through the gist.
