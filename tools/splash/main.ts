// Makes the splash screen's images from rose.svg. Run it after a change of the drawing: pnpm splash:images
//
// It needs the network once: npx fetches the SVG renderer, which is not a dependency of the app.
import { execFileSync } from 'child_process'
import * as fs from 'fs'
import * as path from 'path'

// Both with their exact version: the command line takes any 2.x of the engine, and the engine draws the image.
const RENDERER = ['--package', '@resvg/resvg-js-cli@2.6.2-beta.1', '--package', '@resvg/resvg-js@2.6.2', 'resvg-js']
const IMAGES = path.resolve(__dirname, '../../src/assets/images')
/** 192 dp, the circle Android shows, at the highest density (4 px per dp). */
const SIZE = 768

const EDGE = /<g id="edge"[\s\S]*?<\/g>/

function render(svg: string, name: string): void {
  const file = path.join(IMAGES, name)
  execFileSync('npx', ['--yes', ...RENDERER, '--fit-width', String(SIZE), '-', file], { input: svg })
  console.log(`Wrote ${file}`)
}

const rose = fs.readFileSync(path.join(__dirname, 'rose.svg'), 'utf8')
if (!EDGE.test(rose)) throw new Error('rose.svg has no group "edge"')

render(rose.replace(EDGE, ''), 'splash-light.png')
render(rose, 'splash-dark.png')
