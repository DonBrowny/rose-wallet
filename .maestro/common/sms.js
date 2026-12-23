// For a flow with a `# sms: <name> while-open` line: METHOD POST starts sending its messages, and GET asks how many
// have not arrived yet. Both put that number in output.smsLeft. The runner (tools/maestro/sms-server.ts) answers.
/* global http, json, output, METHOD, SMS_URL */
const answer = http.request(SMS_URL, { method: METHOD, body: METHOD === 'POST' ? '' : undefined })
if (!answer.ok) throw new Error(answer.body)
output.smsLeft = json(answer.body).left
