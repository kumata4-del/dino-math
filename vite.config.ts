import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import { ABOUT, BRAND } from './src/brand.ts'

/** The page may load its own files and nothing else, so nothing can leave the device. */
const POLICY = ["default-src 'none'", "script-src 'self'", "connect-src 'self'", "img-src 'self' data:", "style-src 'self' 'unsafe-inline'", "font-src 'self'", "worker-src 'self'", "manifest-src 'self'", "base-uri 'none'", "form-action 'none'"].join('; ')

const digest = (data: string | Buffer) => createHash('sha256').update(data).digest('base64')

/** One worker belongs to one version of the site: it keeps every file, whole and checked, and answers from there. A new version takes over when the old one is closed. */
const worker = (list: Record<string, string>) => `const { scope } = registration
const files = new Map(Object.entries(${JSON.stringify(list)}).map(([path, sum]) => [new URL(path, scope).href, sum]))
// Other sites may share this address and its caches, so the name ends with the folder.
const NAME = 'dino-math ${digest(JSON.stringify(list))} ' + scope

addEventListener('install', e => e.waitUntil(
  caches.open(NAME).then(cache => cache.addAll([...files].map(([url, sum]) => new Request(url, { integrity: 'sha256-' + sum, cache: 'no-cache' }))))))

addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(names => Promise.all(names.filter(n => n.startsWith('dino-math ') && n.endsWith(' ' + scope) && n !== NAME).map(n => caches.delete(n))))
  .then(() => clients.claim())))

addEventListener('fetch', e => {
  const url = e.request.url.split(/[?#]/)[0]
  if (files.has(url)) e.respondWith(caches.open(NAME).then(cache => cache.match(url, { ignoreVary: true })).catch(() => {}).then(found => found ?? fetch(e.request)))
})
`

const site: Plugin = {
  name: 'site',
  transformIndexHtml: { order: 'pre', handler: html => html.replaceAll('{{brand}}', BRAND) },
}
const offline: Plugin = {
  name: 'offline',
  apply: 'build',
  transformIndexHtml: html => html.replace('<head>', `<head>\n<meta http-equiv="Content-Security-Policy" content="${POLICY}">`),
  writeBundle({ dir }) {
    const icon = (size: number, purpose: string) => ({ src: `icon-${size}.png`, sizes: `${size}x${size}`, type: 'image/png', purpose })
    writeFileSync(join(dir!, 'app.webmanifest'), JSON.stringify({
      name: BRAND, short_name: BRAND, description: ABOUT, lang: 'ja', start_url: './', scope: './', display: 'fullscreen', background_color: '#1d3324', theme_color: '#1d3324', icons: [icon(192, 'any'), icon(512, 'any'), icon(512, 'maskable')],
    }))
    const list: Record<string, string> = {}
    for (const name of readdirSync(dir!, { recursive: true, encoding: 'utf8' }).map(n => n.replaceAll('\\', '/')).sort()) {
      const file = join(dir!, name)
      if (!name.startsWith('.') && name !== 'sw.js' && !statSync(file).isDirectory()) list[name] = digest(readFileSync(file))
    }
    writeFileSync(join(dir!, 'sw.js'), worker({ './': list['index.html'], ...list }))
  },
}

export default defineConfig({
  base: './',
  server: { hmr: false },
  build: { assetsInlineLimit: 0, modulePreload: { polyfill: false }, chunkSizeWarningLimit: 900 },
  plugins: [site, offline],
})
