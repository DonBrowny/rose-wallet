import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'

// The app's folder of a phone in a temp folder of this computer, for specs of code that keeps files. Specs only:
//
//   jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)
//
// It has only what the app uses, with what is easy to get wrong on a phone: write() is not done until its promise is, a
// delete of what is not there throws, and outside the app's files and cache nothing new can be made by its address, only
// from the folder it goes into (FilePermissionService.kt of expo-modules-core).

// Kept outside this module: a spec that loads the app's modules again, as a new start of the app does, has the same phone.
const kept = globalThis as { rosePhone?: string }
if (!kept.rosePhone) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'rose-wallet-phone-'))
  process.on('exit', () => fs.rmSync(folder, { recursive: true, force: true }))
  kept.rosePhone = folder
}
const root = kept.rosePhone

const FOLDERS = ['files', 'cache', 'no_backup']

/** The path on this computer of a place in the app's folder: `no_backup/screenshots`. */
export function phonePath(...parts: string[]): string {
  return path.join(root, ...parts)
}

/** An empty phone. */
export function resetPhone(): void {
  for (const name of FOLDERS) {
    fs.rmSync(phonePath(name), { recursive: true, force: true })
    fs.mkdirSync(phonePath(name))
  }
}
if (!fs.existsSync(phonePath('files'))) resetPhone()

/** Every file in the app's folder, with its place in it. */
export function phoneFiles(): string[] {
  return fs
    .readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)))
    .sort()
}

type Part = string | { uri: string }

class PhonePath {
  uri: string

  constructor(...parts: Part[]) {
    const [first, ...rest] = parts.map((part) => (typeof part === 'string' ? part : part.uri))
    this.uri = [first.replace(/\/$/, ''), ...rest].join('/')
  }

  protected get path(): string {
    return this.uri.replace('file://', '')
  }

  protected requireWritable(): void {
    const isOwn = ['files', 'cache'].some((name) => this.path.startsWith(phonePath(name) + path.sep))
    if (!isOwn && !fs.existsSync(this.path)) throw new Error(`Missing 'WRITE' permission for ${this.path}`)
  }

  delete(): void {
    this.requireWritable()
    if (!fs.existsSync(this.path)) throw new Error(`${this.path} does not exist`)
    fs.rmSync(this.path, { recursive: true })
  }
}

class PhoneFile extends PhonePath {
  get exists(): boolean {
    return fs.existsSync(this.path)
  }

  get size(): number {
    return fs.statSync(this.path).size
  }

  create({ overwrite = false } = {}): void {
    this.requireWritable()
    fs.writeFileSync(this.path, '', { flag: overwrite ? 'w' : 'wx' })
  }

  async write(content: string | Uint8Array): Promise<void> {
    this.requireWritable()
    await new Promise(setImmediate)
    fs.writeFileSync(this.path, content)
  }

  rename(name: string): void {
    this.requireWritable()
    const to = path.join(path.dirname(this.path), name)
    if (fs.existsSync(to)) throw new Error(`${to} is there already`)
    fs.renameSync(this.path, to)
    this.uri = `file://${to}`
  }

  async bytes(): Promise<Uint8Array> {
    await new Promise(setImmediate)
    return new Uint8Array(fs.readFileSync(this.path))
  }
}

class PhoneDirectory extends PhonePath {
  get exists(): boolean {
    return fs.existsSync(this.path)
  }

  create(): void {
    this.requireWritable()
    fs.mkdirSync(this.path)
  }

  createDirectory(name: string): PhoneDirectory {
    this.requireWritable()
    fs.mkdirSync(path.join(this.path, name), { recursive: true })
    return new PhoneDirectory(this, name)
  }

  createFile(name: string): PhoneFile {
    this.requireWritable()
    fs.writeFileSync(path.join(this.path, name), '', { flag: 'a' })
    return new PhoneFile(this, name)
  }

  list(): (PhoneFile | PhoneDirectory)[] {
    return fs
      .readdirSync(this.path, { withFileTypes: true })
      .map((entry) => (entry.isDirectory() ? new PhoneDirectory(this, entry.name) : new PhoneFile(this, entry.name)))
  }
}

export const expoFileSystem = {
  File: PhoneFile,
  Directory: PhoneDirectory,
  Paths: {
    document: { uri: `file://${phonePath('files')}/` },
    cache: { uri: `file://${phonePath('cache')}/` },
  },
}

/** For jest.mock('@/services/image-reader/image-reader'): a copy of `jpeg`, in the folder where the module puts it. */
export function shrinkTo(jpeg: Uint8Array, size: { width: number; height: number }) {
  let copies = 0
  return async () => {
    const folder = phonePath('no_backup', 'image-copies')
    fs.mkdirSync(folder, { recursive: true })
    copies += 1
    const copy = path.join(folder, `copy-${copies}.jpg`)
    fs.writeFileSync(copy, jpeg)
    return { path: copy, ...size }
  }
}
