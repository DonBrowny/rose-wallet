// For a flow with a `# share: <file>` line. DO is `share` (shares FILE with Rose, as another app would), `picture` (takes
// a picture of the screen, which FILE: screen shares later) or `look`. All three put what the phone is like afterwards
// in output.share (ShareState in tools/maestro/share-server.ts). The runner answers.
/* global http, json, output, DO, SHARE_URL, FILE, COLD, UPDATED_FROM, EXTRA_MEGABYTES, IS_DAMAGED, IS_UNTYPED, TEXT, AS_FILE, OWN_FILE, IN_MESSAGE, BACK_AT_ONCE */
const answer = http.post(SHARE_URL, {
  body: JSON.stringify({
    do: DO,
    file: typeof FILE === 'undefined' ? undefined : FILE,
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
