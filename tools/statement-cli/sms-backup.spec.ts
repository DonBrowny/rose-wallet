import { decodeEntities, readSmsBackup } from './sms-backup'

// Synthetic backup in the shape "SMS Backup & Restore" writes
const BACKUP = `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?>
<!--File Created By SMS Backup & Restore-->
<smses count="4" backup_set="x" backup_date="1772400000000" type="full">
  <sms protocol="0" address="AD-EXMPBK-S" date="1772430000000" type="1" subject="null" body="Rs.120 debited &amp; sent to A &lt;B&gt; &quot;C&quot; &apos;D&apos;&#10;next line" toa="null" read="1" status="-1" locked="0" date_sent="0" readable_date="2 Mar 2026" contact_name="(Unknown)" />
  <sms protocol="0" address="+910000000000" date="1772430001000" type="2" body="Sent one &#55357;&#56842;" read="1" />
  <mms date="1772430002000" msg_box="1"><parts><part text="not an sms" /></parts></mms>
  <sms protocol="0" address="AD-EXMPBK" date="1772430003000" type="1" body="a > b" read="1" />
  <sms protocol="0" address="AD-EXMPBK" date="1772430004000" type="1" body='He said "hi" > bye' read="1" />
  <sms protocol="0" address="AD-EXMPBK" date="not a date" type="1" body="skipped" read="1" />
</smses>`

describe('readSmsBackup', () => {
  it('reads each sms element with its address, text, time and box', () => {
    expect(readSmsBackup(BACKUP)).toEqual([
      {
        address: 'AD-EXMPBK-S',
        body: 'Rs.120 debited & sent to A <B> "C" \'D\'\nnext line',
        date: 1772430000000,
        box: 1,
      },
      { address: '+910000000000', body: 'Sent one 😊', date: 1772430001000, box: 2 },
      { address: 'AD-EXMPBK', body: 'a > b', date: 1772430003000, box: 1 },
      { address: 'AD-EXMPBK', body: 'He said "hi" > bye', date: 1772430004000, box: 1 },
    ])
  })

  it('reads nothing from a file without sms elements', () => {
    expect(readSmsBackup('<smses count="0"></smses>')).toEqual([])
  })
})

describe('decodeEntities', () => {
  it('decodes named, decimal and hex references', () => {
    expect(decodeEntities('&amp;&lt;&gt;&quot;&apos;&#8377;&#x20B9;')).toBe('&<>"\'₹₹')
  })

  it('joins the two halves of a character outside the BMP', () => {
    expect(decodeEntities('&#55357;&#56842;')).toBe('😊')
    expect(decodeEntities('&#128522;')).toBe('😊')
  })

  it('leaves unknown or out-of-range references alone', () => {
    expect(decodeEntities('&nbsp; &#99999999;')).toBe('&nbsp; &#99999999;')
  })
})
