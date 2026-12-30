// Makes the pictures of src/gallery/papers: the made-up papers that the receipt stories show, each one large and one as
// small as a preview. Development only, on a Mac (`sips` makes the JPEGs).
//
//   CHROME_BIN=<path of chrome-headless-shell> pnpm receipt-papers
//
// See tools/receipt-images/main.ts for how to get Chrome's headless shell.
import { execFileSync } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { paperPage, PAPERS, type PaperFonts } from './papers'

const REPO_ROOT = path.resolve(__dirname, '../..')
const OUT_DIR = path.join(REPO_ROOT, 'src/gallery/papers')
const FONTS_DIR = path.join(REPO_ROOT, 'node_modules/@expo-google-fonts')
/** A preview is 61 by 82 dp at most, at some three pixels for each. */
const SMALL = { width: 198, height: 264 }

const CHROME = process.env.CHROME_BIN
if (!CHROME) throw new Error('Set CHROME_BIN to the path of chrome-headless-shell (see the top of this file).')

const font = (file: string) => `data:font/ttf;base64,${fs.readFileSync(path.join(FONTS_DIR, file)).toString('base64')}`
const fonts: PaperFonts = {
  regular: font('inter/400Regular/Inter_400Regular.ttf'),
  medium: font('inter/500Medium/Inter_500Medium.ttf'),
  semibold: font('inter/600SemiBold/Inter_600SemiBold.ttf'),
  mono: font('ibm-plex-mono/500Medium/IBMPlexMono_500Medium.ttf'),
}

const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rose-wallet-papers-'))
const jpeg = (from: string, to: string, ...size: string[]) =>
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '80', ...size, from, '--out', to], {
    stdio: 'ignore',
  })

try {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  for (const paper of PAPERS) {
    const page = path.join(workDir, `${paper.name}.html`)
    const png = path.join(workDir, `${paper.name}.png`)
    fs.writeFileSync(page, paperPage(paper, fonts))
    const shown = ['--disable-gpu', '--hide-scrollbars', `--force-device-scale-factor=${paper.scale ?? 3}`]
    const size = `--window-size=${paper.width},${paper.height}`
    const profile = `--user-data-dir=${path.join(workDir, 'profile')}`
    execFileSync(CHROME, [...shown, size, profile, `--screenshot=${png}`, `file://${page}`], { stdio: 'ignore' })
    jpeg(png, path.join(OUT_DIR, `${paper.name}.jpg`))
    // It fills the preview, so a wide paper is wider than that.
    const smallWidth = Math.max(SMALL.width, Math.round((SMALL.height * paper.width) / paper.height))
    jpeg(png, path.join(OUT_DIR, `${paper.name}-small.jpg`), '--resampleWidth', String(smallWidth))
    console.log(paper.name)
  }
} finally {
  fs.rmSync(workDir, { recursive: true, force: true })
}
