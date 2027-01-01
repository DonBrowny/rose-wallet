// For a flow with a `# share: <file>` line. DO is `share` (shares FILE with Rose, as another app would), `picture` (takes
// a picture of the screen, which FILE: screen shares later), `tap` (taps AT, `75%,90%`, and leaves the sheet at once for
// LEAVE_FOR: `home`, or `share`, which shares FILE) or `look`. All of them put what the phone is like afterwards
// in output.share (ShareState in tools/maestro/share-server.ts). The runner answers. `place` puts FILES (comma-separated)
// where Android's Files app shows them, for _share-from-files.yaml to share them at once; IS_UNTYPED drops their extension.
/* global http, json, output, DO, SHARE_URL, FILE, FILES, COLD, UPDATED_FROM, EXTRA_MEGABYTES, IS_DAMAGED, IS_UNTYPED, TEXT, AS_FILE, OWN_FILE, IN_MESSAGE, BACK_AT_ONCE, AT, LEAVE_FOR */
const answer = http.post(SHARE_URL, {
  body: JSON.stringify({
    do: DO,
    at: typeof AT === 'undefined' ? undefined : AT,
    leaveFor: typeof LEAVE_FOR === 'undefined' ? undefined : LEAVE_FOR,
    file: typeof FILE === 'undefined' ? undefined : FILE,
    files: typeof FILES === 'undefined' ? undefined : FILES.split(','),
    cold: typeof COLD !== 'undefined' && COLD === 'true',
    updatedFrom: typeof UPDATED_FROM === 'undefined' ? undefined : UPDATED_FROM,
    extraMegabytes: typeof EXTRA_MEGABYTES === 'undefined' ? undefined : Number(EXTRA_MEGABYTES),
    isDamaged: typeof IS_DAMAGED !== 'undefined' && IS_DAMAGED === 'true',
    isUntyped: typeof IS_UNTYPED !== 'undefined' && IS_UNTYPED === 'true',
    text: typeof TEXT === 'undefined' ? undefined : TEXT,
    asFile: typeof AS_FILE !== 'undefined' && AS_FILE === 'true',
    ownFile: typeof OWN_FILE === 'undefined' ? undefined : OWN_FILE,
    inMessage: typeof IN_MESSAGE !== 'undefined' && IN_MESSAGE === 'true',
    backAtOnce: typeof BACK_AT_ONCE !== 'undefined' && BACK_AT_ONCE === 'true',
  }),
})
if (!answer.ok) throw new Error(answer.body)
output.share = json(answer.body)
