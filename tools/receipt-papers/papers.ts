// The made-up papers of the receipt stories (#251), as pages Chrome takes a picture of: a shop's bill and its back, a
// warranty card, an invoice, and one paper that is very long and one that is very wide. The shop, its people and its
// numbers are invented, and there is no logo. No file or browser access here.

export interface Paper {
  name: string
  /** In CSS pixels. */
  width: number
  height: number
  /** How many pixels the picture has for each of those. Defaults to 3. */
  scale?: number
  html: string
}

/** Each font as a data: URL, so that the page needs no other file. */
export interface PaperFonts {
  regular: string
  medium: string
  semibold: string
  mono: string
}

const SERIAL = 'KM75-2612-00418'

const PHOTO = { width: 396, height: 528 }
const PAGE = { width: 396, height: 560 }

const row = (left: string, right: string) => `<span class="lr"><i>${left}</i><i>${right}</i></span>`
const strong = (left: string, right: string) =>
  `<span class="lr"><b class="big">${left}</b><b class="big">${right}</b></span>`

const front = `<div class="ph"><div class="paper">
<b class="c big">KAVERI ELECTRONICS</b>
<span class="c">14, Market Road, Indiranagar</span>
<span class="c">Bengaluru 560038</span>
<span class="c">GSTIN 29AAAAA0000A1Z5</span>
<hr>${row('<b>TAX INVOICE</b>', 'No. KE/26/04182')}${row('12-12-2026', '18:42')}
<hr>${row('Mixer grinder 750 W', '1')}${row('&nbsp;&nbsp;HSN 8509', '4,990.00')}${row('Extra jar 0.4 L', '1')}${row('&nbsp;&nbsp;HSN 8509', '549.00')}
<hr>${row('Subtotal', '5,539.00')}${row('GST 18% included', '844.93')}${strong('TOTAL', '₹5,539.00')}${row('Paid by UPI', '634812907755')}
<hr>
<span>Warranty: 2 years on the motor.</span>
<span>Serial no. ${SERIAL}</span>
<span>Keep this bill for service.</span>
<span class="c" style="margin-top:8px">Thank you. Visit again.</span>
</div></div>`

const back = `<div class="ph"><div class="paper back">
<b class="c">SERVICE AND RETURNS</b>
<hr>
<span>Returns within 7 days, unused,</span>
<span>in the box, with this bill.</span>
<span>&nbsp;</span>
<span>Warranty service needs the bill</span>
<span>and the serial number.</span>
<hr>
<b>SERVICE CENTRES</b>
<span>Indiranagar · 14, Market Road</span>
<span>Jayanagar · 9, 4th Block</span>
<span>Whitefield · 22, Lake View Road</span>
<hr>
<span>Service desk hours</span>
<span>Mon to Sat, 10:00 to 19:00</span>
<span>&nbsp;</span>
<span class="c">KE/26/04182</span>
</div></div>`

const warranty = `<div class="ph"><div class="wcard">
<div class="wh"><b>WARRANTY CARD</b><span>Customer copy</span></div>
<dl>
<dt>Product</dt><dd>Mixer grinder 750 W</dd>
<dt>Serial no.</dt><dd>${SERIAL}</dd>
<dt>Date of purchase</dt><dd>12-12-2026</dd>
<dt>Dealer</dt><dd>Kaveri Electronics, Bengaluru</dd>
</dl>
<p>2 years on the motor · 1 year on other parts</p>
<span class="stamp">KAVERI<br>ELECTRONICS<br>BENGALURU</span>
</div></div>`

const invoice = `<div class="pg">
<div class="pgh"><b>Tax invoice</b><span>Kaveri Electronics Pvt Ltd<br>14, Market Road, Indiranagar, Bengaluru 560038<br>GSTIN 29AAAAA0000A1Z5</span></div>
<div class="pgm">
<div><i>Invoice no.</i>KE/26/04182</div><div><i>Date</i>12 Dec 2026</div>
<div><i>Billed to</i>Cash customer</div><div><i>Payment</i>UPI · 634812907755</div>
</div>
<table>
<tr><th>Item</th><th>HSN</th><th>Qty</th><th>Rate</th><th>Amount</th></tr>
<tr><td>Mixer grinder 750 W<br><small>Serial no. ${SERIAL}</small></td><td>8509</td><td>1</td><td>4,228.81</td><td>4,228.81</td></tr>
<tr><td>Extra jar 0.4 L</td><td>8509</td><td>1</td><td>465.25</td><td>465.25</td></tr>
</table>
<div class="pgt">
<div><i>Taxable value</i>4,694.06</div><div><i>CGST 9%</i>422.47</div><div><i>SGST 9%</i>422.46</div><div><i>Round off</i>0.01</div>
<div class="sum"><i>Total</i>₹5,539.00</div>
</div>
<p class="pgf">Warranty: 2 years on the motor, 1 year on other parts, from the date of this invoice.<br>This is a computer-generated invoice and needs no signature.</p>
<span class="pgn">1 / 2</span>
</div>`

const terms = `<div class="pg">
<div class="pgh"><b>Warranty terms</b><span>Invoice KE/26/04182 · 12 Dec 2026</span></div>
<p class="pgp">1. The warranty covers defects in material and workmanship in normal household use.</p>
<p class="pgp">2. Keep this invoice. Service under warranty needs it, together with the serial number of the product.</p>
<p class="pgp">3. Jars, blades and other parts that wear are covered for 1 year.</p>
<span class="pgn">2 / 2</span>
</div>`

const manual = `<div class="pg">
<div class="pgh"><b>User manual</b><span>Mixer grinder 750 W</span></div>
<p class="pgp">Place the jar on the base and turn it until it clicks. The motor does not start before that.</p>
<p class="pgp">Fill the jar to two thirds at most. Hold the lid while the motor runs.</p>
<p class="pgp">Let the motor rest for two minutes after each minute at the highest speed.</p>
<p class="pgp">Wash the jars by hand. Wipe the base with a dry cloth, never with water.</p>
</div>`

const GOODS = [
  'Rice 5 kg',
  'Toor dal 1 kg',
  'Sugar 1 kg',
  'Tea 250 g',
  'Salt 1 kg',
  'Milk 1 L',
  'Soap, pack of 4',
  'Oats 500 g',
]

const long = `<div class="ph" style="height:2376px"><div class="paper" style="transform:none;height:2280px">
<b class="c big">SRI NIDHI PROVISIONS</b>
<span class="c">3, Temple Street, Mysuru</span>
<hr>${row('Bill 7731', '05-12-2026')}
<hr>${Array.from({ length: 128 }, (_, at) => row(`${at + 1}. ${GOODS[at % GOODS.length]}`, `${40 + ((at * 37) % 260)}.00`)).join('')}
<hr>${strong('TOTAL', '₹21,340.00')}
<span class="c" style="margin-top:8px">Thank you.</span>
</div></div>`

const wide = `<div class="ticket">
<div><b>PARKING AND ENTRY</b><span>Lotus Lake Garden, Mysuru</span><span>12 Dec 2026 · 10:20 AM</span></div>
<div><span>Two adults, one car</span><b>₹180.00</b><span>Ticket LL-220418</span></div>
</div>`

export const PAPERS: Paper[] = [
  { name: 'bill-front', ...PHOTO, html: front },
  { name: 'bill-back', ...PHOTO, html: back },
  { name: 'warranty-card', ...PHOTO, html: warranty },
  { name: 'invoice-1', ...PAGE, html: invoice },
  { name: 'invoice-2', ...PAGE, html: terms },
  { name: 'manual', ...PAGE, html: manual },
  // Six times as high as it is wide, and three times as wide as it is high.
  // Android draws no image that is higher than what the graphics chip takes, often 4096.
  { name: 'long-bill', width: 396, height: 2376, scale: 1.5, html: long },
  { name: 'wide-ticket', width: 396, height: 132, html: wide },
]

const CSS = `
html, body { margin: 0; overflow: hidden }
.ph { position: relative; width: 396px; height: 528px; overflow: hidden; background: #6b645a }
.paper { position: absolute; left: 60px; top: 30px; width: 244px; padding: 18px 16px 20px; display: flex; flex-direction: column; background: #fdfcf7; color: #262626; font: 500 10.5px/15.5px PaperMono; transform: rotate(-1.4deg); box-shadow: 0 12px 26px rgba(0,0,0,.38) }
.paper.back { top: 52px; transform: rotate(1.1deg) }
.paper i { font-style: normal } .paper .c { text-align: center } .paper .big { font-size: 12.5px }
.paper hr { width: 100%; margin: 6px 0; border: 0; border-top: 1px dashed #8d8d8d }
.paper .lr { display: flex; justify-content: space-between; gap: 8px }
.wcard { position: absolute; left: 28px; top: 132px; width: 340px; box-sizing: border-box; padding-bottom: 18px; overflow: hidden; border-radius: 6px; background: #f7f3e8; color: #23262b; font: 400 11px/16px Paper; transform: rotate(2deg); box-shadow: 0 12px 26px rgba(0,0,0,.38) }
.wh { display: flex; justify-content: space-between; align-items: baseline; padding: 12px 16px; background: #23395d; color: #fff }
.wh b { font-size: 13px; font-weight: 600; letter-spacing: 1.4px } .wh span { font-size: 10px; opacity: .85 }
.wcard dl { display: grid; grid-template-columns: 104px 1fr; gap: 9px 10px; margin: 16px 16px 0 }
.wcard dt { color: #5d6470 } .wcard dd { margin: 0; border-bottom: 1px dotted #8a8f98; font-weight: 500 }
.wcard p { margin: 14px 16px 0; font-size: 10px; color: #5d6470 }
.stamp { position: absolute; right: 16px; bottom: 12px; display: grid; place-items: center; width: 74px; height: 74px; border: 1.5px solid #a2413a; border-radius: 50%; color: #a2413a; font-size: 7px; line-height: 9px; font-weight: 600; letter-spacing: .6px; text-align: center; transform: rotate(-14deg); opacity: .78 }
.pg { position: relative; width: 396px; height: 560px; box-sizing: border-box; padding: 30px 28px; background: #fff; color: #1f2328; font: 400 8.5px/13px Paper }
.pgh { display: flex; justify-content: space-between; gap: 16px; padding-bottom: 12px; border-bottom: 1.5px solid #1f2328 }
.pgh b { font-size: 17px; line-height: 20px; font-weight: 600; letter-spacing: -.2px; white-space: nowrap } .pgh span { text-align: right; color: #4b5057 }
.pgm { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 20px; margin: 14px 0 16px } .pgm i { display: block; font-style: normal; color: #6a7078 }
.pg table { width: 100%; border-collapse: collapse }
.pg th { padding: 5px 6px; background: #eceef1; text-align: right; font-weight: 600 } .pg td { padding: 6px; border-bottom: 1px solid #d9dce1; text-align: right; vertical-align: top }
.pg th:first-child, .pg td:first-child { text-align: left } .pg small { font-size: 7.5px; color: #6a7078 }
.pgt { width: 160px; margin: 12px 0 0 auto; display: grid; gap: 4px } .pgt div { display: flex; justify-content: space-between } .pgt i { font-style: normal; color: #6a7078 }
.pgt .sum { padding-top: 6px; border-top: 1.5px solid #1f2328; font-size: 10.5px; font-weight: 600 } .pgt .sum i { color: inherit }
.pgf { position: absolute; left: 28px; right: 28px; bottom: 36px; margin: 0; color: #4b5057 }
.pgp { margin: 14px 0 0; font-size: 9px; line-height: 14px }
.pgn { position: absolute; right: 28px; bottom: 16px; color: #6a7078 }
.ticket { width: 396px; height: 132px; box-sizing: border-box; padding: 22px 24px; display: flex; justify-content: space-between; background: #efe3c8; color: #2b2a26; font: 400 11px/17px Paper }
.ticket div { display: flex; flex-direction: column; justify-content: space-between } .ticket div + div { text-align: right; padding-left: 24px; border-left: 1px dashed #8d8469 }
.ticket b { font-size: 16px; line-height: 20px; font-weight: 600 }
`

export function paperPage({ html }: Paper, fonts: PaperFonts): string {
  return `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Paper; font-weight: 400; src: url(${fonts.regular}) }
@font-face { font-family: Paper; font-weight: 500; src: url(${fonts.medium}) }
@font-face { font-family: Paper; font-weight: 600; src: url(${fonts.semibold}) }
@font-face { font-family: PaperMono; src: url(${fonts.mono}) }
${CSS}</style>${html}`
}
