import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { build } from 'vite'
import { BRAND } from '../src/brand.ts'

const skip = !existsSync('docs/sw.js') && 'run the build first'
const files = (folder: string) => readdirSync(folder, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => join(f.parentPath, f.name).replaceAll('\\', '/').slice(folder.length + 1)).sort()
const sent = (name: string) => readFileSync(join('docs', name === './' ? 'index.html' : name))

test('docs/ is what the present source builds to, without a connection', { skip }, async () => {
  const folder = mkdtempSync(join(tmpdir(), 'site-')), real = globalThis.fetch
  globalThis.fetch = () => assert.fail('the build went to the network')
  try {
    await build({ logLevel: 'silent', base: './', build: { outDir: folder } })
    assert.deepEqual(files('docs'), files(folder.replaceAll('\\', '/')), 'run the build again')
    for (const name of files('docs')) assert.ok(readFileSync(join(folder, name)).equals(sent(name)), `${name}: run the build again`)
  } finally {
    globalThis.fetch = real
    rmSync(folder, { recursive: true })
  }
})

test('the site holds no address of another place, and its rules forbid one', { skip }, () => {
  const page = sent('./').toString()
  assert.equal(/Content-Security-Policy" content="([^"]*)"/.exec(page)?.[1], "default-src 'none'; script-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self'; worker-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'")
  assert.equal(BRAND, 'きょうりゅう クエスト')
  assert.ok(readFileSync('README.md', 'utf8').startsWith(`# ${BRAND}\n`))
  assert.ok(page.includes(`<title>${BRAND}</title>`) && !page.includes('{{'))
  assert.doesNotMatch(page + sent(files('docs').find(f => f.endsWith('.css'))!), /https?:|\/\/[a-z]/)
  assert.doesNotMatch(readdirSync('src', { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.ts')).map(f => readFileSync(join('src', f), 'utf8')).join(''), /https?:|['"`]\/\/|<a |h\('a'|href(?!="poster:)|location\.(assign|replace)|window\.open|sendBeacon|WebSocket/)
  // The one address in the program is the name of XHTML, which three.js needs to make elements.
  const program = files('docs').filter(f => f.endsWith('.js') && f !== 'sw.js').map(f => sent(f).toString()).join('')
  assert.deepEqual([...new Set(program.match(/https?:\/\/[^"'`)\s]+/g))], ['http://www.w3.org/1999/xhtml'])
  const { icons, name } = JSON.parse(sent('app.webmanifest').toString())
  assert.equal(name, BRAND)
  for (const { src } of icons) assert.ok(sent(src).length > 1000)
})

test('the offline copy knows every file and answers without a connection', { skip }, async () => {
  const worker = sent('sw.js').toString(), list: Record<string, string> = JSON.parse(/Object\.entries\((\{.*?\})\)/.exec(worker)![1])
  assert.deepEqual(Object.keys(list).sort(), ['./', ...files('docs').filter(f => f !== 'sw.js' && f !== '.nojekyll')].sort())
  for (const [name, sum] of Object.entries(list)) assert.equal(createHash('sha256').update(sent(name)).digest('base64'), sum, name)
  assert.match(worker, new RegExp(`const NAME = 'dino-math ${createHash('sha256').update(JSON.stringify(list)).digest('base64').replace(/[+/=]/g, '\\$&')} '`), 'every version has its own copy')
  const scope = 'https://a.test/dino/', kept = new Map<string, Response>(), on: Record<string, (e: object) => void> = {}, gone: string[] = []
  let broken = false, claimed = false
  runInNewContext(worker, {
    registration: { scope }, URL, Request,
    caches: {
      open: async () => {
        if (broken) throw new Error('lost')
        return { addAll: async (all: Request[]) => all.forEach(r => (assert.deepEqual([r.integrity, r.cache], [`sha256-${list[r.url.slice(scope.length) || './']}`, 'no-cache']), kept.set(r.url, new Response(new Uint8Array(sent(r.url.slice(scope.length) || './')))))), match: async (url: string) => kept.get(url)?.clone() }
      },
      keys: async () => ['dino-math old ' + scope, 'dino-math old https://a.test/other/', 'page x ' + scope], delete: async (n: string) => gone.push(n),
    },
    clients: { claim: async () => void (claimed = true) }, fetch: async () => new Response('net'), addEventListener: (type: string, listen: (e: object) => void) => (on[type] = listen),
  })
  const work: Promise<unknown>[] = [], waitUntil = (p: Promise<unknown>) => work.push(p)
  on.install({ waitUntil })
  on.activate({ waitUntil })
  await Promise.all(work)
  assert.deepEqual([gone, claimed], [['dino-math old ' + scope], true], 'only its own old copies')
  const ask = async (name: string) => {
    let answer: Promise<Response> | undefined
    on.fetch({ request: { url: scope + name }, respondWith: (r: Promise<Response>) => (answer = r) })
    return answer && Buffer.from(await (await answer).arrayBuffer())
  }
  assert.ok((await ask('?x=1'))!.equals(sent('./')))
  for (const name of files('docs').filter(f => f.endsWith('.bin'))) assert.ok((await ask(name))!.equals(sent(name)))
  assert.equal(await ask('elsewhere.html'), undefined)
  broken = true
  assert.equal(String(await ask('index.html')), 'net')
})

test('line ends stay LF, and .gitattributes has no byte order mark', () => {
  assert.equal(readFileSync('.gitattributes', 'utf8'), '* text=auto eol=lf\n')
  for (const f of ['index.html', 'src/main.ts', 'src/style.css', '.gitignore']) assert.ok(!readFileSync(f).includes('\r') && readFileSync(f)[0] !== 0xef, f)
})
