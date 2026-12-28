// The made-up receipts of .maestro/files/screenshots: what each one says, and where. They follow the images that Google
// Pay and BHIM share, in the apps' dark theme: the same labels, order, columns, sizes, colours and line breaks. Every
// name, number and ID is invented. A logo is plain text.

export interface ReceiptText {
  text: string
  /** Pixels of the image: the left edge or, for a centred text, the middle. */
  x: number
  /** The middle of the line. */
  y: number
  size: number
  color?: string
  weight?: 400 | 500
  centred?: boolean
  /** Drawn as Google Pay draws its large amount, with digits as wide. */
  isGooglePayAmount?: boolean
}

export interface Receipt {
  name: string
  width: number
  height: number
  ground: string
  /** Everything that is no text, as SVG. */
  shapes: string
  texts: ReceiptText[]
}

const WIDTH = 1080
const CENTRE = WIDTH / 2
const WHITE = '#e3e3e3'
const GREY = '#c4c7c5'

const tick = (x: number, y: number, r: number, disc: string, mark: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${disc}"/>` +
  `<path d="M${x - r * 0.4} ${y} l${r * 0.3} ${r * 0.3} l${r * 0.55} ${-r * 0.6}" fill="none" stroke="${mark}" stroke-width="${r * 0.2}"/>`

const line = (x1: number, y1: number, x2: number, y2: number, color: string) =>
  `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${color}" stroke-width="3"/>`

interface GooglePayReceipt {
  name: string
  payee: string
  disc: string
  phone?: string
  amount: string
  button: 'Pay again' | 'Pay'
  date: string
  bank: string
  /** The sentence under "Payment of ₹45 completed", in lines. */
  confirmed?: string[]
  reference: string
  to: string
  toId: string
  from: string
  fromId: string
  transactionId: string
}

export function googlePay(receipt: GooglePayReceipt): Receipt {
  const { payee, phone, amount, button, confirmed } = receipt
  const texts: ReceiptText[] = []
  let shapes = `<circle cx="540" cy="325" r="72" fill="${receipt.disc}" stroke="#444746" stroke-width="3"/>`
  const centred = (text: string, y: number, size: number, more: Partial<ReceiptText> = {}) =>
    texts.push({ text, x: CENTRE, y, size, color: WHITE, centred: true, ...more })

  centred(payee.replace('To ', '')[0], 325, 82, { color: '#ffffff' })
  centred(payee, 450, 44, { weight: 500 })
  if (phone) centred(phone, 510, 38, { color: GREY })
  // A business has no phone number, so the rest moves up.
  const top = phone ? 657 : 607
  centred(amount, top, 150, { isGooglePayAmount: true })

  const buttonY = phone ? 871 : 782
  if (button === 'Pay again') shapes += '<rect x="392" y="819" width="296" height="104" rx="52" fill="#a8c7fa"/>'
  else shapes += '<rect x="453" y="735" width="174" height="94" rx="28" fill="#1e1f20"/>'
  centred(button, buttonY, 38, button === 'Pay again' ? { color: '#062e6f', weight: 500 } : { color: GREY })

  const statusY = phone ? 1024 : 898
  shapes += tick(432, statusY, 18, '#1e8e3e', '#131314') + line(231, statusY + 48, 849, statusY + 48, '#444746')
  centred('Completed', statusY, 38, { x: 569 })
  centred(receipt.date, statusY + 118, 38)

  const card = statusY + 229
  const divider = card + 168
  const details = divider + (confirmed ? 349 : 0)
  const bottom = details + 672
  if (confirmed) {
    shapes +=
      `<rect x="65" y="${divider}" width="950" height="349" fill="#1e1f20"/>` +
      `<path d="M118 ${divider + 88} v-22 a18 18 0 0 1 36 0 v22 z" fill="none" stroke="#a8c7fa" stroke-width="5"/>`
  }
  shapes +=
    `<rect x="64" y="${card}" width="952" height="${bottom - card}" rx="42" fill="none" stroke="#444746" stroke-width="3"/>` +
    line(64, divider, 1016, divider, '#444746') +
    `<rect x="106" y="${card + 45}" width="124" height="76" rx="14" fill="#ffffff"/>` +
    `<path d="M930 ${card + 76} l14 14 l14 -14" fill="none" stroke="${GREY}" stroke-width="5"/>`
  texts.push({ text: receipt.bank, x: 274, y: card + 81, size: 44, color: WHITE, weight: 500 })
  if (confirmed) {
    const sum = `Payment of ${amount} completed`
    texts.push({ text: sum, x: 210, y: divider + 73, size: 44, color: WHITE, weight: 500 })
    confirmed.forEach((text, i) => texts.push({ text, x: 210, y: divider + 155 + i * 52, size: 38, color: GREY }))
  }
  const facts = [
    ['UPI reference number', receipt.reference],
    [`To: ${receipt.to}`, receipt.toId],
    [`From: ${receipt.from}`, receipt.fromId],
    ['Google transaction ID', receipt.transactionId],
  ]
  facts.forEach(([label, value], i) => {
    const y = details + 70 + i * 157.5
    texts.push({ text: label, x: 106, y, size: 38, color: WHITE, weight: 500 })
    texts.push({ text: value, x: 106, y: y + 63, size: 38, color: GREY })
  })

  centred('POWERED BY', bottom + 71, 19, { color: '#ffffff' })
  centred('UPI', bottom + 102, 44, { color: '#ffffff', weight: 500 })
  centred('Google Pay', bottom + 364, 44, { color: '#ffffff', weight: 500 })
  return { name: receipt.name, width: WIDTH, height: bottom + 436, ground: '#131314', shapes, texts }
}

interface BhimReceipt {
  name: string
  payee: string
  amount: string
  transactionId: string
  /** Each in the lines BHIM breaks it into. */
  date: string[]
  upiId: string[]
  bank: string
  account: string
  steps: [string[], string[], string[]]
}

export function bhim(receipt: BhimReceipt): Receipt {
  const texts: ReceiptText[] = []
  const LEFT = 116
  const RIGHT = 575
  const LABEL = { size: 32, color: '#8e8e93' }
  const VALUE = { size: 37, color: '#ffffff' }
  const centred = (text: string, y: number, size: number, x = CENTRE) =>
    texts.push({ text, x, y, size, color: '#ffffff', centred: true })
  const fact = (label: string, values: string[], x: number, y: number) => {
    texts.push({ text: label, x, y, ...LABEL })
    values.forEach((text, i) => texts.push({ text, x, y: y + 62 + i * 53, ...VALUE }))
  }

  centred("BHIM - Bharat's Own Payments App", 202, 42)
  centred('Paid', 477, 42, 565)
  centred(receipt.amount, 602, 124)
  fact('Banking Name', [receipt.payee], LEFT, 816)
  fact('Transaction ID', [receipt.transactionId], LEFT, 981)
  fact('Date & Time', receipt.date, RIGHT, 981)
  fact('To UPI ID', receipt.upiId, LEFT, 1198)
  fact('Remarks', ['NO REMARK'], RIGHT, 1198)
  fact('Debited account', [], LEFT, 1415)
  texts.push({ text: receipt.bank, x: 200, y: 1477, ...VALUE })
  texts.push({ text: receipt.account, x: 200, y: 1520, ...VALUE })
  texts.push({ text: 'Process details', x: 114, y: 1628, size: 37, color: '#d1d1d6' })

  let shapes = ''
  let y = 1724
  receipt.steps.forEach((step, i) => {
    step.forEach((text, row) => texts.push({ text, x: 239, y: y + row * 53, ...VALUE }))
    shapes += tick(157, y - 12, 26, '#0a8f45', '#ffffff')
    if (i < 2) shapes += line(157, y + 32, 157, y + 106, '#0a8f45')
    y += 132 + (step.length - 1) * 53
  })
  const divider = y - 27
  const actions = divider + 342
  centred('Hide details', divider + 108, 37, 480)
  centred('Split this', actions + 154, 37, 238)
  centred('expense', actions + 207, 37, 238)
  centred('Share', actions + 154, 37)
  centred('screenshot', actions + 207, 37)
  centred('UPI Help', actions + 154, 37, 842)
  centred('BHIM', divider + 755, 50, 450)
  centred('POWERED BY', divider + 742, 18, 657)
  centred('UPI', divider + 775, 50, 657)

  const card = `<rect x="53" y="600" width="975" height="${divider + 206 - 600}" rx="26" fill="#1c1c1e"/>`
  const header =
    '<path d="M0 0 H1080 V637 H940 C880 637 860 680 810 712 Q795 722 770 722 H310 Q285 722 270 712 C220 680 200 637 140 637 H0 Z" fill="#0a8a43"/>'
  const icons =
    tick(CENTRE, 339, 62, '#ffffff', '#0a8a43') +
    '<path d="M480 463 h28 l3 10 h-34 z M482 476 h24 v14 h-24 z" fill="#ffffff"/>' +
    `<path d="M397 1030 h26 v26 h-26 z M408 1019 h27 v27" fill="none" stroke="#d1d1d6" stroke-width="3"/>` +
    '<circle cx="147" cy="1499" r="32" fill="#5aa9e6"/>' +
    line(53, divider, 1028, divider, '#2c2c2e') +
    `<circle cx="645" cy="${divider + 107}" r="26" fill="#0b0b0c"/>` +
    [238, CENTRE, 842].map((x) => `<circle cx="${x}" cy="${actions}" r="84" fill="#1c1c1e"/>`).join('')
  return {
    name: receipt.name,
    width: WIDTH,
    height: divider + 1018,
    ground: '#0b0b0c',
    shapes: card + header + icons + shapes,
    texts,
  }
}

export const RECEIPTS: Receipt[] = [
  googlePay({
    name: 'rose-test-gpay-person',
    payee: 'To Meenakshi Sundaram',
    disc: '#00897b',
    phone: '+91 ••••• •1234',
    amount: '₹1,375',
    button: 'Pay again',
    date: '17 Nov 2026, 11:52 am',
    bank: 'Axis Bank 4321',
    reference: '609218852764',
    to: 'MEENAKSHI SUNDARAM  R',
    toId: '••••kshi@okaxis on Google Pay',
    from: 'ASHA VERMA (Axis Bank)',
    fromId: '••••.demo@okaxis on Google Pay',
    transactionId: 'MADEupQrVxZb_ghn',
  }),
  googlePay({
    name: 'rose-test-gpay-business',
    payee: 'To SUNRISE PAPER BOOK HOUSE',
    disc: '#689f38',
    amount: '₹45',
    button: 'Pay',
    date: '18 Nov 2026, 4:27 pm',
    bank: 'Axis Bank 4321',
    confirmed: ["Receiver's bank has confirmed deposit of", "money to SUNRISE PAPER BOOK HOUSE's", 'bank account'],
    reference: '609226619285',
    to: 'SUNRISE PAPER BOOK HOUSE',
    toId: '••••pens@axisbank',
    from: 'ASHA VERMA (Axis Bank)',
    fromId: '••••.demo@okaxis on Google Pay',
    transactionId: 'MADEupWnYhBv5RD',
  }),
  bhim({
    name: 'rose-test-bhim-person',
    payee: 'Raghunathan',
    amount: '₹315.00',
    transactionId: '063517240988',
    date: ['17th Nov 26,', '06:35 pm'],
    upiId: ['paytmqr64v85w@p', 'taxis'],
    bank: 'Bank Of Baroda',
    account: 'XXXX4321',
    steps: [
      ['Payment initiated by A Asha Verma'],
      ['Payment transferred from A Asha', "Verma's account"],
      ['Payment received by Raghunathan'],
    ],
  }),
  bhim({
    name: 'rose-test-bhim-shop',
    payee: 'MURUGAN HARDWARE ELECTRICALS STORE',
    amount: '₹1,248.50',
    transactionId: '052630918427',
    date: ['18th Nov 26, 05:26', 'pm'],
    upiId: ['gpay-7486615098', '4@okbizaxis'],
    bank: 'Bank Of Baroda',
    account: 'XXXX4321',
    steps: [
      ['Payment initiated by A Asha Verma'],
      ['Payment transferred from A Asha', "Verma's account"],
      ['Payment received by MURUGAN', 'HARDWARE ELECTRICALS STORE'],
    ],
  }),
]
